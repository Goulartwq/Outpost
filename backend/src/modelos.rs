use chrono::{DateTime, Utc};
use serde::Serialize;
use std::time::Instant;

/// Estado compartilhado da aplicação.
/// É lido pelas rotas HTTP e atualizado pelas tarefas de coleta.
pub struct AppState {
    pub versao: String,
    pub inicio: Instant,
    pub ultima_coleta: Option<DateTime<Utc>>,
}

impl AppState {
    pub fn new(versao: String) -> Self {
        Self {
            versao,
            inicio: Instant::now(),
            ultima_coleta: None,
        }
    }
}

/// Resposta da rota GET /api/health
#[derive(Serialize)]
pub struct HealthResponse {
    pub versao: String,
    pub tempo_ligado_segundos: u64,
    pub ultima_coleta: Option<DateTime<Utc>>,
}
