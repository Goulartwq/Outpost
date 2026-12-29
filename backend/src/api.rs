use axum::{
    Json, Router,
    extract::State,
    http::{HeaderMap, StatusCode},
    response::sse::{Event, Sse},
    routing::get,
};
use serde_json::json;
use std::convert::Infallible;
use std::sync::Arc;
use tokio::sync::{RwLock, watch};
use tokio_stream::{Stream, StreamExt, wrappers::WatchStream};
use tracing::info;

use crate::modelos::{AppState, HealthResponse, MetricaProcesso, Metricas};

/// Hosts permitidos (segurança: só aceita requisições do próprio localhost)
const HOST_PERMITIDO_1: &str = "127.0.0.1:7878";
const HOST_PERMITIDO_2: &str = "localhost:7878";

/// Valida o cabeçalho `Host` da requisição.
/// Só aceita 127.0.0.1:7878 ou localhost:7878.
fn host_valido(headers: &HeaderMap) -> bool {
    if let Some(host) = headers.get("host").and_then(|h| h.to_str().ok()) {
        return host == HOST_PERMITIDO_1 || host == HOST_PERMITIDO_2;
    }
    false
}

/// Estado compartilhado do roteador (inclui o receiver do canal de metricas).
pub struct ApiState {
    pub app: Arc<RwLock<AppState>>,
    pub metrica_rx: watch::Receiver<Metricas>,
}

impl ApiState {
    pub fn new(app: Arc<RwLock<AppState>>, metrica_rx: watch::Receiver<Metricas>) -> Self {
        Self { app, metrica_rx }
    }
}

/// Monta o roteador da API com todas as rotas definidas.
pub fn router(state: Arc<ApiState>) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .route("/api/metrics", get(metrics))
        .route("/api/processes", get(processes))
        .route("/api/stream", get(stream))
        .with_state(state)
}

/// Rota GET /api/health
/// Retorna versão, tempo ligado e hora da última coleta.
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
    let resposta = HealthResponse {
        versao: s.versao.clone(),
        tempo_ligado_segundos: s.inicio.elapsed().as_secs(),
        ultima_coleta: s.ultima_coleta,
    };
    Ok(Json(resposta))
}

/// Rota GET /api/metrics
/// Retorna a última amostra coletada.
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

    let ultima = state.metrica_rx.borrow().clone();
    Ok(Json(ultima))
}

/// Rota GET /api/processes
/// Retorna a lista de processos (PID, nome, usuário, estado, CPU, RAM).
async fn processes(
    State(state): State<Arc<ApiState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<MetricaProcesso>>, (StatusCode, Json<serde_json::Value>)> {
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "erro": "Host inválido" })),
        ));
    }

    let ultima = state.metrica_rx.borrow().clone();
    Ok(Json(ultima.processos))
}

/// Rota GET /api/stream
/// SSE (Server-Sent Events) com eventos `metrics`.
/// Envia a métrica mais recente assim que o cliente se conecta,
/// e depois a cada nova amostra publicada no canal watch.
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

    // Converte o receiver do watch em um stream de eventos SSE.
    let stream = WatchStream::new(state.metrica_rx.clone()).map(|metrica| {
        let json = serde_json::to_string(&metrica).unwrap_or_else(|_| "{}".to_string());
        Ok::<_, Infallible>(Event::default().event("metrics").data(json))
    });

    Ok(Sse::new(stream).keep_alive(
        axum::response::sse::KeepAlive::new()
            .interval(std::time::Duration::from_secs(15))
            .text("keep-alive"),
    ))
}
