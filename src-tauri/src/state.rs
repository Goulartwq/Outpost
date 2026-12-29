use crate::{
    alertas::GerenciadorAlertas,
    modelos::AppState,
};
use reqwest::Client;
use std::sync::Arc;
use std::sync::atomic::AtomicUsize;
use tokio::sync::{RwLock, watch};
use tokio::sync::Mutex;

/// Estado compartilhado de toda a aplicação Tauri.
/// Substitui o `ApiState` do backend axum — gerenciado via `tauri::Builder::manage()`.
pub struct AppStateTauri {
    pub app: Arc<RwLock<AppState>>,
    pub metrica_rx: watch::Receiver<crate::modelos::Metricas>,
    pub banco: Arc<Mutex<rusqlite::Connection>>,
    pub gerenciador_alertas: Arc<Mutex<GerenciadorAlertas>>,
    /// Número de clientes inscritos no stream de métricas (via eventos Tauri).
    pub clientes_conectados: Arc<AtomicUsize>,
    /// Cliente HTTP usado para fazer proxy das requisições ao 9Router.
    pub nine_client: Client,
    /// Estado do proxy de saída do 9Router (gerenciado pelo Outpost).
    pub proxy_saida_ativo: Arc<std::sync::atomic::AtomicBool>,
}

impl AppStateTauri {
    pub fn new(
        app: Arc<RwLock<AppState>>,
        metrica_rx: watch::Receiver<crate::modelos::Metricas>,
        banco: rusqlite::Connection,
        gerenciador_alertas: GerenciadorAlertas,
        nine_client: Client,
    ) -> Self {
        Self {
            app,
            metrica_rx,
            banco: Arc::new(Mutex::new(banco)),
            gerenciador_alertas: Arc::new(Mutex::new(gerenciador_alertas)),
            clientes_conectados: Arc::new(AtomicUsize::new(0)),
            nine_client,
            proxy_saida_ativo: Arc::new(std::sync::atomic::AtomicBool::new(false)),
        }
    }
}
