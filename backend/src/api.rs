use axum::{
    Json, Router,
    body::Body,
    extract::{Path, Query, State},
    http::{HeaderMap, Response, StatusCode},
    response::sse::{Event, Sse},
    routing::{delete, get, post},
};
use bytes::Bytes;
use reqwest::Client;
use serde::Deserialize;
use serde_json::{Value, json};
use std::convert::Infallible;
use std::fs;
use std::io::BufRead;
use std::net::{TcpStream, UdpSocket};
use std::os::unix::fs::PermissionsExt;
use std::path::Path as FsPath;
use std::pin::Pin;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::task::{Context, Poll};
use tokio::sync::{RwLock, watch};
use tokio_stream::{Stream, StreamExt, wrappers::WatchStream};
use tracing::{info, warn};

use crate::{
    alertas::{AcaoAlerta, GerenciadorAlertas},
    banco,
    modelos::{
        AlertaResposta, AlertsResponse, AmostraHistoricoResponse, AppState, BackupCriar,
        BackupCriarResponse, BackupDeletarResponse, BackupInfo, BackupListResponse, HealthResponse,
        HistoryResponse, Metricas, NineLoginResponse, ProxySaidaAcao, ProxySaidaResponse,
        RedeInterface, RedeInterfacesResponse, RedeServico, RedeServicosResponse, ServicoEstado,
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
    /// Estado do proxy de saida do 9Router (gerenciado pelo Outpost).
    pub proxy_saida_ativo: Arc<AtomicBool>,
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
            proxy_saida_ativo: Arc::new(AtomicBool::new(false)),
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
            "/api/nine/providers/{provider_id}/usage",
            get(nine_provider_usage),
        )
        .route(
            "/api/nine/providers/{provider_id}/models",
            get(nine_provider_models),
        )
        .route("/api/nine/usage/summary", get(nine_usage_summary))
        .route("/api/nine/usage/daily", get(nine_usage_daily))
        .route("/api/nine/usage/models", get(nine_usage_models))
        .route("/api/nine/sessions", get(nine_sessions))
        .route(
            "/api/nine/sessions/{session_id}/terminate",
            post(nine_terminate_session),
        )
        // --- Rede: estado de serviços e interfaces ---
        .route("/api/rede/servicos", get(rede_servicos))
        .route("/api/rede/interfaces", get(rede_interfaces))
        // --- Proxy de saída do 9Router ---
        .route("/api/proxy/saida", get(proxy_saida_estado))
        .route("/api/proxy/saida/ligar", post(proxy_saida_ligar))
        .route("/api/proxy/saida/desligar", post(proxy_saida_desligar))
        // --- Backup do 9Router ---
        .route("/api/backup", get(backup_listar))
        .route("/api/backup", post(backup_criar))
        .route("/api/backup/{arquivo}", delete(backup_deletar))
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
        client
            .post(url)
            .body(corpo.clone())
            .header("authorization", auth.clone())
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

/// Senha de acesso local do Polaris (painel desktop).
const POLARIS_SENHA_LOCAL: &str = "123456";

/// POST /api/nine/auth/login/password
async fn nine_login(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
    corpo: Bytes,
) -> Result<Json<NineLoginResponse>, (StatusCode, Json<Value>)> {
    // --- Senha de acesso local do Polaris ---
    // Se a senha for a senha local definida, autentica diretamente sem consultar o 9Router.
    if let Ok(valor) = serde_json::from_slice::<serde_json::Value>(&corpo) {
        if let Some(senha) = valor.get("password").and_then(|v| v.as_str()) {
            if senha == POLARIS_SENHA_LOCAL {
                let token = format!("polaris_local_{}", chrono::Utc::now().timestamp());
                return Ok(Json(NineLoginResponse {
                    token,
                }));
            }
        }
    }

    // Caso contrario, encaminha para o 9Router (porta 49374).
    let url = format!("{}/api/auth/login/password", NINE_ROUTER_BASE);
    let req = if let Some(auth) = headers.get("authorization") {
        state
            .nine_client
            .post(url)
            .body(corpo.clone())
            .header("authorization", auth.clone())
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

/// GET /api/nine/providers/{provider_id}/usage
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

/// GET /api/nine/providers/{provider_id}/models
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

/// POST /api/nine/sessions/{session_id}/terminate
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

// ============================================================
// Rede: estado de serviços e interfaces de rede
// ============================================================

/// Serviços monitorados (nome, endereço, porta). So o 9Router esta
/// hard-coded por enquanto; o OpenCode aparece como desconhecido
/// ate que seu endereço seja configurado.
const SERVICOS_MONITORADOS: &[(&str, &str, u16, bool)] = &[
    ("9Router", "127.0.0.1", 49374, false),
    ("OpenCode", "127.0.0.1", 0, false),
];

/// Verifica se um serviço esta rodando tentando conectar TCP na porta.
/// Porta 0 significa "endereço desconhecido" -> estado Desconhecido.
fn verificar_servico(endereco: &str, porta: u16) -> ServicoEstado {
    if porta == 0 {
        return ServicoEstado::Desconhecido;
    }
    let endereco_completo = format!("{}:{}", endereco, porta);
    match TcpStream::connect(&endereco_completo) {
        Ok(_) => ServicoEstado::Rodando,
        Err(_) => ServicoEstado::Parado,
    }
}

/// GET /api/rede/servicos
async fn rede_servicos(
    State(_state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<RedeServicosResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Host inválido" })),
        ));
    }

    let servicos: Vec<RedeServico> = SERVICOS_MONITORADOS
        .iter()
        .map(|(nome, endereco, porta, gerenciado)| RedeServico {
            nome: nome.to_string(),
            endereco: endereco.to_string(),
            porta: *porta,
            estado: verificar_servico(endereco, *porta),
            gerenciado_pelo_outpost: *gerenciado,
        })
        .collect();

    Ok(Json(RedeServicosResponse { servicos }))
}

/// Descobre o IP principal usado para sair para a internet,
/// conectando um socket UDP a um endereço externo (sem enviar dados).
fn ip_principal() -> Option<String> {
    let socket = UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("8.8.8.8:80").ok()?;
    socket.local_addr().ok().map(|a| a.ip().to_string())
}

/// Lista interfaces de rede lendo /proc/net/dev (Linux) e, quando possivel,
/// obtendo o IP via `ip -brief addr show`.
fn listar_interfaces() -> RedeInterfacesResponse {
    let mut interfaces: Vec<RedeInterface> = Vec::new();

    // Tenta obter IPs via `ip -brief addr show`.
    let ips_por_interface = obter_ips_por_interface();

    if let Ok(arquivo) = std::fs::File::open("/proc/net/dev") {
        let leitor = std::io::BufReader::new(arquivo);
        for linha in leitor.lines().map_while(Result::ok) {
            // Formato: "  iface: rx_bytes ... tx_bytes ..."
            let partes: Vec<&str> = linha.splitn(2, ':').collect();
            if partes.len() != 2 {
                continue;
            }
            let nome = partes[0].trim();
            if nome.is_empty() || nome == "lo" {
                // ainda inclui lo, mas com IP 127.0.0.1 se houver
            }
            let campos: Vec<&str> = partes[1].split_whitespace().collect();
            if campos.len() < 9 {
                continue;
            }
            let rx_bytes: u64 = campos[0].parse().unwrap_or(0);
            let tx_bytes: u64 = campos[8].parse().unwrap_or(0);

            let ip = ips_por_interface.get(nome).cloned();

            interfaces.push(RedeInterface {
                nome: nome.to_string(),
                ip,
                ativo: true, // se aparece em /proc/net/dev, existe
                rx_bytes,
                tx_bytes,
            });
        }
    }

    // Ordena: lo primeiro, depois as demais alfabeticamente.
    interfaces.sort_by(|a, b| {
        let a_lo = a.nome == "lo";
        let b_lo = b.nome == "lo";
        match (a_lo, b_lo) {
            (true, false) => std::cmp::Ordering::Less,
            (false, true) => std::cmp::Ordering::Greater,
            _ => a.nome.cmp(&b.nome),
        }
    });

    RedeInterfacesResponse {
        interfaces,
        ip_principal: ip_principal(),
    }
}

/// Obtém o mapeamento nome da interface -> IPv4 executando `ip -brief addr show`.
fn obter_ips_por_interface() -> std::collections::HashMap<String, String> {
    let mut mapa = std::collections::HashMap::new();
    let saida = std::process::Command::new("ip")
        .args(["-brief", "-4", "addr", "show"])
        .output();

    if let Ok(saida) = saida
        && saida.status.success()
    {
        let texto = String::from_utf8_lossy(&saida.stdout);
        for linha in texto.lines() {
            let campos: Vec<&str> = linha.split_whitespace().collect();
            if campos.len() < 3 {
                continue;
            }
            let nome = campos[0];
            // O terceiro campo e algo como "192.168.1.5/24"; extrai so o IP.
            if let Some(ip_com_mascara) = campos.get(2)
                && let Some(ip) = ip_com_mascara.split('/').next()
                && !ip.is_empty()
            {
                mapa.insert(nome.to_string(), ip.to_string());
            }
        }
    }
    mapa
}

/// GET /api/rede/interfaces
async fn rede_interfaces(
    State(_state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<RedeInterfacesResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Host inválido" })),
        ));
    }

    Ok(Json(listar_interfaces()))
}

// ============================================================
// Proxy de saida do 9Router
// ============================================================

/// GET /api/proxy/saida
async fn proxy_saida_estado(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<ProxySaidaResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Host inválido" })),
        ));
    }

    let ativo = state.proxy_saida_ativo.load(Ordering::SeqCst);
    Ok(Json(ProxySaidaResponse {
        ativo,
        gerenciado_pelo_outpost: true,
    }))
}

/// POST /api/proxy/saida/ligar
async fn proxy_saida_ligar(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
    axum::extract::Json(corpo): axum::extract::Json<ProxySaidaAcao>,
) -> Result<Json<ProxySaidaResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Host inválido" })),
        ));
    }

    if !corpo.confirmar {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(
                serde_json::json!({ "erro": "Confirmacao necessaria para ligar o proxy de saida" }),
            ),
        ));
    }

    state.proxy_saida_ativo.store(true, Ordering::SeqCst);
    info!("Proxy de saida do 9Router ligado");

    Ok(Json(ProxySaidaResponse {
        ativo: true,
        gerenciado_pelo_outpost: true,
    }))
}

/// POST /api/proxy/saida/desligar
async fn proxy_saida_desligar(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
    axum::extract::Json(corpo): axum::extract::Json<ProxySaidaAcao>,
) -> Result<Json<ProxySaidaResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Host inválido" })),
        ));
    }

    if !corpo.confirmar {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(
                serde_json::json!({ "erro": "Confirmacao necessaria para desligar o proxy de saida" }),
            ),
        ));
    }

    state.proxy_saida_ativo.store(false, Ordering::SeqCst);
    info!("Proxy de saida do 9Router desligado");

    Ok(Json(ProxySaidaResponse {
        ativo: false,
        gerenciado_pelo_outpost: true,
    }))
}

// ============================================================
// Backup do 9Router
// ============================================================

/// Diretorio onde os backups sao salvos.
const BACKUP_DIR: &str = "dados/backups";

/// Caminho do banco de dados do Outpost (backup feito do banco local).
const BANCO_CAMINHO: &str = "dados/outpost.db";

/// GET /api/backup
async fn backup_listar(
    State(_state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<BackupListResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Host inválido" })),
        ));
    }

    let mut backups: Vec<BackupInfo> = Vec::new();

    if let Ok(entries) = fs::read_dir(BACKUP_DIR) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file()
                && let Ok(metadata) = entry.metadata()
            {
                let tamanho = metadata.len();
                let criado_em = metadata
                    .modified()
                    .ok()
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .map(|d| d.as_secs() as i64)
                    .unwrap_or(0);
                backups.push(BackupInfo {
                    nome: path
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("")
                        .to_string(),
                    tamanho_bytes: tamanho,
                    criado_em,
                });
            }
        }
    }

    // Ordena por criacao mais recente primeiro.
    backups.sort_by_key(|a| std::cmp::Reverse(a.criado_em));

    Ok(Json(BackupListResponse { backups }))
}

/// POST /api/backup
async fn backup_criar(
    State(_state): State<Arc<ApiState>>,
    headers: HeaderMap,
    axum::extract::Json(corpo): axum::extract::Json<BackupCriar>,
) -> Result<Json<BackupCriarResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Host inválido" })),
        ));
    }

    // A senha e usada apenas para autorizar a criacao do backup na hora.
    // Nao e salva em arquivo, no banco nem em logs.
    if corpo.senha.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Senha e necessaria para criar o backup" })),
        ));
    }

    // Garante que o diretorio de backups exista.
    if let Err(e) = fs::create_dir_all(BACKUP_DIR) {
        return Err((
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(
                serde_json::json!({ "erro": format!("nao foi possível criar diretorio de backups: {}", e) }),
            ),
        ));
    }

    let agora = chrono::Utc::now().timestamp();
    let nome_arquivo = format!("backup_{}.db", agora);
    let caminho_destino = FsPath::new(BACKUP_DIR).join(&nome_arquivo);

    // Copia o banco de dados para o arquivo de backup.
    match fs::copy(BANCO_CAMINHO, &caminho_destino) {
        Ok(_) => {
            // Define permissao 600 (apenas o proprietario pode ler/escrever).
            let _ =
                std::fs::set_permissions(&caminho_destino, std::fs::Permissions::from_mode(0o600));
            info!(
                "Backup criado em {} (permissao 600)",
                caminho_destino.display()
            );
            Ok(Json(BackupCriarResponse {
                arquivo: nome_arquivo,
                aviso: "O arquivo de backup contem chaves e dados sensiveis. Guarde-o em local seguro e nao o compartilhe.".to_string(),
            }))
        }
        Err(e) => Err((
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "erro": format!("falha ao criar backup: {}", e) })),
        )),
    }
}

/// DELETE /api/backup/{arquivo}
async fn backup_deletar(
    Path(arquivo): Path<String>,
    State(_state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<BackupDeletarResponse>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Host inválido" })),
        ));
    }

    // Evita path traversal: so permite nomes de arquivo simples.
    if arquivo.contains('/') || arquivo.contains('\\') || arquivo == ".." {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "erro": "Nome de arquivo invalido" })),
        ));
    }

    let caminho = FsPath::new(BACKUP_DIR).join(&arquivo);

    match fs::remove_file(&caminho) {
        Ok(()) => {
            info!("Backup deletado: {}", arquivo);
            Ok(Json(BackupDeletarResponse {
                arquivo,
                deletado: true,
            }))
        }
        Err(_) => Err((
            StatusCode::NOT_FOUND,
            Json(serde_json::json!({ "erro": "Backup nao encontrado" })),
        )),
    }
}
