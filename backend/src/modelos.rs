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

/// --- Structs de metricas do sistema (espelho do que a API retorna) ---

#[derive(Serialize, Clone, Debug)]
pub struct Metricas {
    pub coletado_em: DateTime<Utc>,
    pub cpu: MetricaCpu,
    pub carga: [f64; 3],
    pub ram: MetricaMemoria,
    pub swap: MetricaSwap,
    pub discos: Vec<MetricaDisco>,
    pub temperaturas: Option<Vec<f32>>,
}

#[derive(Serialize, Clone, Debug)]
pub struct MetricaCpu {
    pub total: f32,
    pub nucleos: Vec<f32>,
}

#[derive(Serialize, Clone, Debug)]
pub struct MetricaMemoria {
    pub total: u64,
    pub usado: u64,
}

#[derive(Serialize, Clone, Debug)]
pub struct MetricaSwap {
    pub total: u64,
    pub usado: u64,
}

#[derive(Serialize, Clone, Debug)]
pub struct MetricaDisco {
    pub montagem: String,
    pub total: u64,
    pub usado: u64,
}
