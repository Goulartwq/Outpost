use anyhow::Result;
use axum::serve;
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::sync::RwLock;
use tracing::{Level, info};
use tracing_subscriber::FmtSubscriber;

mod api;
mod modelos;

use api::router;
use modelos::AppState;

const VERSION: &str = "0.1.0";

#[tokio::main]
async fn main() -> Result<()> {
    // Inicializa o sistema de logs (tracing) para enxergar o que o servidor faz
    let subscriber = FmtSubscriber::builder()
        .with_max_level(Level::INFO)
        .finish();
    tracing::subscriber::set_global_default(subscriber)
        .expect("não foi possível definir o subscriber de tracing");

    // Estado compartilhado da aplicação (versão, tempo ligado, última coleta)
    let state = Arc::new(RwLock::new(AppState::new(VERSION.to_string())));

    // Monta o roteador com as rotas da API
    let app = router(state.clone());

    // Endereço: apenas localhost, porta 7878 (conforme especificação de segurança)
    let addr = SocketAddr::from(([127, 0, 0, 1], 7878));
    info!("Polaris backend escutando em http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    serve(listener, app).await?;

    Ok(())
}
