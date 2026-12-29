use axum::{
    Json, Router,
    body::Body,
    extract::{Path, Query, State},
    http::{HeaderMap, Response, StatusCode},
    response::sse::{Event, Sse},
    routing::{get, post},
};
use bytes::Bytes;
use reqwest::Client;
use serde::Deserialize;
use serde_json::{Value, json};
use std::convert::Infallible;
use std::pin::Pin;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::task::{Context, Poll};
use tokio::sync::{RwLock, watch};
use tokio_stream::{Stream, StreamExt, wrappers::WatchStream};
use tracing::{info, warn};

use crate::{
    alertas::{AcaoAlerta, GerenciadorAlertas},
    banco,
    modelos::{
        AlertaResposta, AlertsResponse, AmostraHistoricoResponse, AppState, HealthResponse,
        HistoryResponse, Metricas, NineLoginResponse,
    },
};

/// Hosts permitidos (segurança: só aceita requisições do próprio localhost)
const HOST_PERMITIDO_1: &str = "127.0.0.1:7878";
const HOST_PERMITIDO_2: &str = "localhost:7878";

/// Valida o cabeçalho `Host` da requisição.
fn host_valido(headers: &HeaderMap) -> bool {
    if let Some(host) = headers.get("host").and_then(|h| h.to_str().ok()) {
        return host == HOST_PERMITIDO_1 || host == HOST_PERMITIDO_2;
    }
    false
}

/// Limite de minutos para /api/history (conforme especificado: 1 a 10080).
const MINUTOS_MIN: i64 = 1;
const MINUTOS_MAX: i64 = 10080;
const MINUTOS_PADRAO: i64 = 60;

/// Parametros de consulta para /api/history.
#[derive(Deserialize)]
pub struct HistoryParams {
    pub minutos: Option<String>,
}

/// Estado compartilhado do roteador.
pub struct ApiState {
    pub app: Arc<RwLock<AppState>>,
    pub metrica_rx: watch::Receiver<Metricas>,
    pub banco: Arc<tokio::sync::Mutex<rusqlite::Connection>>,
    pub gerenciador_alertas: Arc<tokio::sync::Mutex<GerenciadorAlertas>>,
    /// Numero de clientes conectados ao SSE. Usado para decidir se coleta processos.
    pub clientes_conectados: Arc<AtomicUsize>,
    /// Cliente HTTP usado para fazer proxy das requisicoes ao 9Router.
    pub nine_client: Client,
}

impl ApiState {
    pub fn new(
        app: Arc<RwLock<AppState>>,
        metrica_rx: watch::Receiver<Metricas>,
        banco: rusqlite::Connection,
        gerenciador_alertas: GerenciadorAlertas,
        nine_client: Client,
    ) -> Self {
        Self {
            app,
            metrica_rx,
            banco: Arc::new(tokio::sync::Mutex::new(banco)),
            gerenciador_alertas: Arc::new(tokio::sync::Mutex::new(gerenciador_alertas)),
            clientes_conectados: Arc::new(AtomicUsize::new(0)),
            nine_client,
        }
    }
}

/// Wrapper ao stream de SSE que decrementa o contador de clientes conectados
/// quando o stream e droppado (cliente desconectou).
struct ClienteContadorSse<S> {
    inner: S,
    contador: Arc<AtomicUsize>,
}

impl<S: Stream> Stream for ClienteContadorSse<S> {
    type Item = S::Item;

    fn poll_next(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Option<Self::Item>> {
        let this = unsafe { self.get_unchecked_mut() };
        unsafe { Pin::new_unchecked(&mut this.inner).poll_next(cx) }
    }
}

impl<S> Drop for ClienteContadorSse<S> {
    fn drop(&mut self) {
        self.contador.fetch_sub(1, Ordering::SeqCst);
    }
}

/// Endereço base do 9Router (somente localhost, porta 49374).
const NINE_ROUTER_BASE: &str = "http://127.0.0.1:49374";

/// Monta o roteador da API com todas as rotas definidas.
pub fn router(state: Arc<ApiState>) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .route("/api/metrics", get(metrics))
        .route("/api/processes", get(processes))
        .route("/api/history", get(history))
        .route("/api/alerts", get(alerts))
        .route("/api/stream", get(stream))
        // --- Proxy para o 9Router (só o Rust fala com o 9Router) ---
        .route("/api/nine/auth/login/password", post(nine_login))
        .route("/api/nine/auth/logout", post(nine_logout))
        .route("/api/nine/providers", get(nine_providers))
        .route(
            "/api/nine/providers/:provider_id/usage",
            get(nine_provider_usage),
        )
        .route(
            "/api/nine/providers/:provider_id/models",
            get(nine_provider_models),
        )
        .route("/api/nine/usage/summary", get(nine_usage_summary))
        .route("/api/nine/usage/daily", get(nine_usage_daily))
        .route("/api/nine/usage/models", get(nine_usage_models))
        .route("/api/nine/sessions", get(nine_sessions))
        .route(
            "/api/nine/sessions/:session_id/terminate",
            post(nine_terminate_session),
        )
        .with_state(state)
}

/// Rota GET /api/health
async fn health(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<HealthResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "erro": "Host inválido" })),
        ));
    }

    let s = state.app.read().await;
    Ok(Json(HealthResponse {
        versao: s.versao.clone(),
        tempo_ligado_segundos: s.inicio.elapsed().as_secs(),
        ultima_coleta: s.ultima_coleta,
    }))
}

/// Rota GET /api/metrics
async fn metrics(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<Metricas>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "erro": "Host inválido" })),
        ));
    }
    Ok(Json(state.metrica_rx.borrow().clone()))
}

/// Rota GET /api/processes
async fn processes(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<crate::modelos::MetricaProcesso>>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "erro": "Host inválido" })),
        ));
    }
    Ok(Json(state.metrica_rx.borrow().clone().processos))
}

/// Valida o parametro `minutos` de /api/history.
fn validar_minutos(
    parametro: &Option<String>,
) -> Result<i64, (StatusCode, Json<serde_json::Value>)> {
    let minutos = match parametro {
        Some(s) => match s.parse::<i64>() {
            Ok(m) => m,
            Err(_) => {
                return Err((
                    StatusCode::BAD_REQUEST,
                    Json(json!({ "erro": "minutos deve ser um número inteiro entre 1 e 10080" })),
                ));
            }
        },
        None => MINUTOS_PADRAO,
    };

    if !(MINUTOS_MIN..=MINUTOS_MAX).contains(&minutos) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "erro": "minutos deve estar entre 1 e 10080" })),
        ));
    }

    Ok(minutos)
}

/// Rota GET /api/history?minutos=N
async fn history(
    Query(params): Query<HistoryParams>,
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<HistoryResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "erro": "Host inválido" })),
        ));
    }

    let minutos = match validar_minutos(&params.minutos) {
        Ok(m) => m,
        Err(e) => return Err(e),
    };

    let banco = state.banco.lock().await;
    let agora = chrono::Utc::now().timestamp();
    let amostras = banco::buscar_historico(&banco, minutos, agora).map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "erro": format!("erro ao buscar histórico: {}", e) })),
        )
    })?;
    drop(banco);

    Ok(Json(HistoryResponse {
        minutos,
        agora,
        amostras: amostras
            .into_iter()
            .map(|a| AmostraHistoricoResponse {
                minuto: a.minuto,
                cpu: a.cpu,
                ram_usada: a.ram_usada,
                swap_usada: a.swap_usada,
                temp_max: a.temp_max,
            })
            .collect(),
    }))
}

/// Rota GET /api/alerts
async fn alerts(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<AlertsResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "erro": "Host inválido" })),
        ));
    }

    let banco = state.banco.lock().await;
    let todos = banco::buscar_alertas(&banco).map_err(|e| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "erro": format!("erro ao buscar alertas: {}", e) })),
        )
    })?;
    drop(banco);

    let ativos: Vec<AlertaResposta> = todos
        .iter()
        .filter(|a| a.fim.is_none())
        .map(|a| AlertaResposta {
            id: a.id,
            tipo: a.tipo.clone(),
            alvo: a.alvo.clone(),
            valor: a.valor,
            inicio: a.inicio,
            fim: a.fim,
        })
        .collect();

    let ultimos: Vec<AlertaResposta> = todos
        .iter()
        .take(50)
        .map(|a| AlertaResposta {
            id: a.id,
            tipo: a.tipo.clone(),
            alvo: a.alvo.clone(),
            valor: a.valor,
            inicio: a.inicio,
            fim: a.fim,
        })
        .collect();

    Ok(Json(AlertsResponse { ativos, ultimos }))
}

/// Rota GET /api/stream
async fn stream(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Sse<impl Stream<Item = Result<Event, Infallible>>>, (StatusCode, Json<serde_json::Value>)>
{
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "erro": "Host inválido" })),
        ));
    }

    info!("Cliente conectou ao SSE /api/stream");

    // Incrementa o contador de clientes conectados.
    state.clientes_conectados.fetch_add(1, Ordering::SeqCst);

    let stream_metricas = WatchStream::new(state.metrica_rx.clone()).map(|metrica| {
        let json = serde_json::to_string(&metrica).unwrap_or_else(|_| "{}".to_string());
        Ok::<_, Infallible>(Event::default().event("metrics").data(json))
    });

    // Wrappa o stream para decrementar o contador quando o cliente desconectar.
    let stream_com_contador = ClienteContadorSse {
        inner: stream_metricas,
        contador: Arc::clone(&state.clientes_conectados),
    };

    Ok(Sse::new(stream_com_contador).keep_alive(
        axum::response::sse::KeepAlive::new()
            .interval(std::time::Duration::from_secs(15))
            .text("keep-alive"),
    ))
}

/// Processa uma amostra de metricas: avalia alertas e persiste ações no banco.
pub async fn processar_alertas(
    state: Arc<ApiState>,
    metricas: &Metricas,
    agora: i64,
) -> Vec<AcaoAlerta> {
    let mut gerenciador = state.gerenciador_alertas.lock().await;
    let acoes = gerenciador.avaliar(metricas, agora);
    drop(gerenciador);

    let banco = state.banco.lock().await;
    for acao in &acoes {
        match acao {
            AcaoAlerta::Iniciar {
                tipo,
                alvo,
                valor,
                inicio,
            } => {
                if let Err(e) = banco::inserir_alerta(&banco, tipo, alvo, *valor, *inicio) {
                    warn!("Falha ao inserir alerta no banco: {}", e);
                }
            }
            AcaoAlerta::Encerrar { tipo, alvo, fim } => {
                if let Err(e) = banco::encerrar_alerta(&banco, tipo, alvo, *fim) {
                    warn!("Falha ao encerrar alerta no banco: {}", e);
                }
            }
        }
    }
    drop(banco);
    acoes
}

// ============================================================
// Proxy para o 9Router (só o Rust fala com o 9Router).
// ============================================================

/// Encaminha uma requisicao GET para o 9Router e repassa a resposta bruta.
async fn proxy_get(
    client: &Client,
    caminho: &str,
    headers: &HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    let url = format!("{}{}", NINE_ROUTER_BASE, caminho);
    let req = if let Some(auth) = headers.get("authorization") {
        client.get(url).header("authorization", auth.clone())
    } else {
        client.get(url)
    };
    let resp = req.send().await.map_err(|e| {
        (
            StatusCode::BAD_GATEWAY,
            Json(json!({ "erro": format!("9Router indisponível: {}", e) })),
        )
    })?;
    let status = resp.status();
    let content_type = resp
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/json")
        .to_string();
    let body = resp.bytes().await.map_err(|e| {
        (
            StatusCode::BAD_GATEWAY,
            Json(json!({ "erro": format!("erro ao ler resposta do 9Router: {}", e) })),
        )
    })?;
    Response::builder()
        .status(status)
        .header("content-type", content_type)
        .body(Body::from(body))
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "erro": e.to_string() })),
            )
        })
}

/// Encaminha uma requisicao POST para o 9Router e repassa a resposta bruta.
async fn proxy_post(
    client: &Client,
    caminho: &str,
    headers: &HeaderMap,
    corpo: Bytes,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    let url = format!("{}{}", NINE_ROUTER_BASE, caminho);
    let req = if let Some(auth) = headers.get("authorization") {
        client.post(url).body(corpo.clone()).header("authorization", auth.clone())
    } else {
        client.post(url).body(corpo.clone())
    };
    let resp = req.send().await.map_err(|e| {
        (
            StatusCode::BAD_GATEWAY,
            Json(json!({ "erro": format!("9Router indisponível: {}", e) })),
        )
    })?;
    let status = resp.status();
    let content_type = resp
        .headers()
        .get("content-type")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/json")
        .to_string();
    let body = resp.bytes().await.map_err(|e| {
        (
            StatusCode::BAD_GATEWAY,
            Json(json!({ "erro": format!("erro ao ler resposta do 9Router: {}", e) })),
        )
    })?;
    Response::builder()
        .status(status)
        .header("content-type", content_type)
        .body(Body::from(body))
        .map_err(|e| {
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "erro": e.to_string() })),
            )
        })
}

/// POST /api/nine/auth/login/password
async fn nine_login(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
    corpo: Bytes,
) -> Result<Json<NineLoginResponse>, (StatusCode, Json<Value>)> {
    let url = format!("{}/api/auth/login/password", NINE_ROUTER_BASE);
    let req = if let Some(auth) = headers.get("authorization") {
        state.nine_client.post(url).body(corpo.clone()).header("authorization", auth.clone())
    } else {
        state.nine_client.post(url).body(corpo)
    };
    let resp = req.send().await.map_err(|e| {
        (
            StatusCode::BAD_GATEWAY,
            Json(json!({ "erro": format!("9Router indisponível: {}", e) })),
        )
    })?;
    if !resp.status().is_success() {
        return Err((
            resp.status(),
            Json(json!({ "erro": "Login falhou no 9Router" })),
        ));
    }
    let value: Value = resp.json().await.map_err(|e| {
        (
            StatusCode::BAD_GATEWAY,
            Json(json!({ "erro": format!("erro ao ler resposta do 9Router: {}", e) })),
        )
    })?;
    let token = value.get("token").and_then(|v| v.as_str()).ok_or_else(|| {
        (
            StatusCode::BAD_GATEWAY,
            Json(json!({ "erro": "9Router nao retornou token" })),
        )
    })?;
    Ok(Json(NineLoginResponse {
        token: token.to_string(),
    }))
}

/// POST /api/nine/auth/logout
async fn nine_logout(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    proxy_post(
        &state.nine_client,
        "/api/auth/logout",
        &headers,
        Bytes::new(),
    )
    .await
}

/// GET /api/nine/providers
async fn nine_providers(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    proxy_get(&state.nine_client, "/api/providers", &headers).await
}

/// GET /api/nine/providers/:provider_id/usage
async fn nine_provider_usage(
    Path(provider_id): Path<String>,
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    proxy_get(
        &state.nine_client,
        &format!("/api/providers/{}/usage", provider_id),
        &headers,
    )
    .await
}

/// GET /api/nine/providers/:provider_id/models
async fn nine_provider_models(
    Path(provider_id): Path<String>,
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    proxy_get(
        &state.nine_client,
        &format!("/api/providers/{}/models", provider_id),
        &headers,
    )
    .await
}

/// GET /api/nine/usage/summary
async fn nine_usage_summary(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    proxy_get(&state.nine_client, "/api/usage/summary", &headers).await
}

/// GET /api/nine/usage/daily
async fn nine_usage_daily(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    proxy_get(&state.nine_client, "/api/usage/daily", &headers).await
}

/// GET /api/nine/usage/models
async fn nine_usage_models(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    proxy_get(&state.nine_client, "/api/usage/models", &headers).await
}

/// GET /api/nine/sessions
async fn nine_sessions(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    proxy_get(&state.nine_client, "/api/sessions", &headers).await
}

/// POST /api/nine/sessions/:session_id/terminate
async fn nine_terminate_session(
    Path(session_id): Path<String>,
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Response<Body>, (StatusCode, Json<Value>)> {
    proxy_post(
        &state.nine_client,
        &format!("/api/sessions/{}/terminate", session_id),
        &headers,
        Bytes::new(),
    )
    .await
}
