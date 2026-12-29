use anyhow::Result;
use axum::serve;
use std::net::SocketAddr;
use std::sync::Arc;
use tokio::sync::{RwLock, watch};
use tracing::{Level, info};
use tracing_subscriber::FmtSubscriber;

use api::router;
use coletor::executar_coletor;
use modelos::AppState;

mod api;
mod coletor;
mod modelos;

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
    let app_state = Arc::new(RwLock::new(AppState::new(VERSION.to_string())));

    // Canal watch para publicar métricas coletadas.
    // O coletor escreve (sender), as rotas HTTP leem (receiver).
    let (metrica_tx, metrica_rx) = watch::channel::<modelos::Metricas>(modelos::Metricas {
        coletado_em: chrono::Utc::now(),
        cpu: modelos::MetricaCpu {
            total: 0.0,
            nucleos: vec![],
        },
        carga: [0.0, 0.0, 0.0],
        ram: modelos::MetricaMemoria { total: 0, usado: 0 },
        swap: modelos::MetricaSwap { total: 0, usado: 0 },
        discos: vec![],
        rede: vec![],
        processos: vec![],
        temperaturas: None,
    });

    // Inicia a tarefa única de coleta em background.
    // Ela publica o resultado no canal watch a cada 2 segundos.
    let coletor_handle = tokio::spawn(executar_coletor(metrica_tx));

    // Estado da API (app state + receiver de metricas)
    let api_state = Arc::new(api::ApiState::new(app_state.clone(), metrica_rx));

    // Monta o roteador com as rotas da API
    let app = router(api_state);

    // Endereço: apenas localhost, porta 7878 (conforme especificação de segurança)
    let addr = SocketAddr::from(([127, 0, 0, 1], 7878));
    info!("Polaris backend escutando em http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    serve(listener, app).await?;

    // Se o servidor parar, aguarda o coletor terminar
    coletor_handle.await?;

    Ok(())
}
