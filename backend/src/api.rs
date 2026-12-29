use axum::{
    Json, Router,
    extract::State,
    http::{HeaderMap, StatusCode},
    routing::get,
};
use serde_json::json;
use std::sync::Arc;
use tokio::sync::RwLock;

use crate::modelos::{AppState, HealthResponse};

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

/// Monta o roteador da API com todas as rotas definidas.
pub fn router(state: Arc<RwLock<AppState>>) -> Router {
    Router::new()
        .route("/api/health", get(health))
        .with_state(state)
}

/// Rota GET /api/health
/// Retorna versão, tempo ligado e hora da última coleta.
async fn health(
    State(state): State<Arc<RwLock<AppState>>>,
    headers: HeaderMap,
) -> Result<Json<HealthResponse>, (StatusCode, Json<serde_json::Value>)> {
    // Segurança: rejeita Host diferente do esperado
    if !host_valido(&headers) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "erro": "Host inválido" })),
        ));
    }

    let s = state.read().await;
    let resposta = HealthResponse {
        versao: s.versao.clone(),
        tempo_ligado_segundos: s.inicio.elapsed().as_secs(),
        ultima_coleta: s.ultima_coleta,
    };
    Ok(Json(resposta))
}
