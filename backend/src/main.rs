use anyhow::Result;
use axum::{
    response::{Html, IntoResponse},
    serve,
};
use std::net::SocketAddr;
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::{RwLock, watch};
use tracing::{Level, info};
use tracing_subscriber::FmtSubscriber;

use alertas::GerenciadorAlertas;
use api::{ApiState, processar_alertas, router};
use banco::{CAMINHO_BANCO, abrir_banco};
use coletor::executar_coletor;
use modelos::AppState;

use reqwest::Client;

mod alertas;
mod api;
mod banco;
mod coletor;
mod modelos;

const VERSION: &str = "0.1.0";

/// Intervalo entre gravações de historico (60 segundos = 1 minuto).
const INTERVALO_HISTORICO_SEGUNDOS: u64 = 60;

#[tokio::main]
async fn main() -> Result<()> {
    // Inicializa o sistema de logs (tracing).
    let subscriber = FmtSubscriber::builder()
        .with_max_level(Level::INFO)
        .finish();
    tracing::subscriber::set_global_default(subscriber)
        .expect("não foi possível definir o subscriber de tracing");

    // Estado compartilhado da aplicação.
    let app_state = Arc::new(RwLock::new(AppState::new(VERSION.to_string())));

    // Canal watch para publicar métricas coletadas.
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

    // Abre o banco de dados SQLite.
    let banco = abrir_banco(CAMINHO_BANCO)?;

    // Carrega alertas ativos já existentes no banco (evita duplicar ao reiniciar).
    let alertas_ativos = banco::carregar_alertas_ativos(&banco)?;
    info!(
        "{} alerta(s) ativo(s) carregado(s) do banco",
        alertas_ativos.len()
    );

    // Gerenciador de alertas (estado em memória).
    let gerenciador_alertas = GerenciadorAlertas::novo();

    // Cliente HTTP para proxy das requisicoes ao 9Router.
    let nine_client = Client::new();

    // Estado da API (app + receiver de metricas + banco + gerenciador de alertas + cliente 9Router).
    let api_state = Arc::new(ApiState::new(
        app_state.clone(),
        metrica_rx,
        banco,
        gerenciador_alertas,
        nine_client,
    ));

    // --- Tarefa 1: coleta de metricas (publica no canal watch a cada 2s) ---
    let coletor_handle = tokio::spawn(executar_coletor(
        metrica_tx.clone(),
        api_state.clientes_conectados.clone(),
    ));

    // --- Tarefa 2: grava historico a cada minuto e limpa >7 dias ---
    let api_state_historico = api_state.clone();
    let historico_handle = tokio::spawn(async move {
        let mut contador = 0u64;
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(INTERVALO_COLETA_SEGUNDOS)).await;
            contador += 1;

            // A cada 60 segundos grava uma amostra de historico.
            if contador * INTERVALO_COLETA_SEGUNDOS >= INTERVALO_HISTORICO_SEGUNDOS {
                contador = 0;
                let metricas = api_state_historico.metrica_rx.borrow().clone();
                let agora = chrono::Utc::now().timestamp();
                let minuto = agora - (agora % 60); // arredonda para o minuto atual

                let banco = api_state_historico.banco.lock().await;
                let _ = banco::inserir_historico(
                    &banco,
                    minuto,
                    metricas.cpu.total as f64,
                    metricas.ram.usado as i64,
                    metricas.swap.usado as i64,
                    metricas.temperaturas.as_ref().and_then(|t| {
                        t.iter()
                            .fold(None::<f32>, |acc, &t| Some(acc.map_or(t, |a| a.max(t))))
                            .map(|t| t as f64)
                    }),
                );
                let _ = banco::limpar_historico_antigo(&banco, agora);
                drop(banco);

                info!(
                    "Historico gravado: minuto={} cpu={:.1} ram_usada={}",
                    minuto, metricas.cpu.total, metricas.ram.usado
                );
            }
        }
    });

    // --- Tarefa 3: avalia alertas a cada coleta (a cada 2s) ---
    let api_state_alertas = api_state.clone();
    let alertas_handle = tokio::spawn(async move {
        loop {
            tokio::time::sleep(std::time::Duration::from_secs(INTERVALO_COLETA_SEGUNDOS)).await;
            let metricas = api_state_alertas.metrica_rx.borrow().clone();
            let agora = chrono::Utc::now().timestamp();
            processar_alertas(api_state_alertas.clone(), &metricas, agora).await;
        }
    });

    // Monta o roteador com as rotas da API.
    let app = router(api_state);

    // Serve os arquivos estáticos do frontend (web/dist) com fallback para
    // index.html em rotas nao encontradas (SPA single-page application).
    let dist_dir =
        std::fs::canonicalize(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../web/dist"))
            .expect("nao foi possível encontrar web/dist");
    info!("Servindo arquivos estáticos de: {}", dist_dir.display());

    let dist_dir_spa = dist_dir.clone();
    // Catch-all SPA: tenta servir o arquivo requisitado de web/dist;
    // se nao existir, serve index.html (permite rotas tipo /login, /sessions, etc.)
    fn content_type(path: &std::path::Path) -> &'static str {
        match path.extension().and_then(|e| e.to_str()) {
            Some("html") => "text/html; charset=utf-8",
            Some("css") => "text/css; charset=utf-8",
            Some("js") => "application/javascript",
            Some("mjs") => "application/javascript",
            Some("ts") => "application/typescript",
            Some("json") => "application/json",
            Some("png") => "image/png",
            Some("jpg") | Some("jpeg") => "image/jpeg",
            Some("gif") => "image/gif",
            Some("svg") => "image/svg+xml",
            Some("ico") => "image/x-icon",
            Some("woff") => "font/woff",
            Some("woff2") => "font/woff2",
            Some("ttf") => "font/ttf",
            Some("otf") => "font/otf",
            Some("txt") => "text/plain; charset=utf-8",
            Some("wasm") => "application/wasm",
            _ => "application/octet-stream",
        }
    }

    let spa_fallback = move |uri: axum::http::Uri| async move {
        let caminho_relativo = uri.path().trim_start_matches('/');
        // Ignora rotas da API (ja tratadas pelo router acima)
        if caminho_relativo.starts_with("api/") {
            return axum::http::StatusCode::NOT_FOUND.into_response();
        }
        let caminho = dist_dir_spa.join(caminho_relativo);
        if caminho.exists() && caminho.is_file() {
            let conteudo = match std::fs::read(&caminho) {
                Ok(c) => c,
                Err(_) => return axum::http::StatusCode::INTERNAL_SERVER_ERROR.into_response(),
            };
            let mime = content_type(&caminho);
            return ([(axum::http::header::CONTENT_TYPE, mime)], conteudo).into_response();
        }
        // Fallback SPA: serve index.html para rotas tipo /login, /sessions, etc.
        let caminho_html = dist_dir_spa.join("index.html");
        let html = match std::fs::read_to_string(&caminho_html) {
            Ok(h) => h,
            Err(_) => "<html><body>Erro ao carregar o frontend.</body></html>".to_string(),
        };
        Html(html).into_response()
    };

    let app = app.fallback(spa_fallback);

    // Endereço: apenas localhost, porta 7878 (conforme especificacao de seguranca).
    let addr = SocketAddr::from(([127, 0, 0, 1], 7878));
    info!("Polaris backend escutando em http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr).await?;
    serve(listener, app).await?;

    // Se o servidor parar, aguarda as tarefas terminarem.
    coletor_handle.await?;
    let _ = historico_handle.await?;
    let _ = alertas_handle.await?;

    Ok(())
}

/// Intervalo entre coleta de CPU, RAM e swap (2 segundos).
const INTERVALO_COLETA_SEGUNDOS: u64 = 2;
