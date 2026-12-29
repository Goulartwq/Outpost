#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use chrono::Utc;
use std::sync::Arc;
use std::time::Duration;
use tauri::{Emitter, Manager};
use tokio::sync::{RwLock, watch};
use tokio::time::sleep;
use tracing::{Level, info, warn};
use tracing_subscriber::FmtSubscriber;

mod alertas;
mod banco;
mod coletor;
mod commands;
mod modelos;
mod state;

const VERSION: &str = "0.1.0";

/// Intervalo entre gravações de histórico (60 segundos = 1 minuto).
const INTERVALO_HISTORICO_SEGUNDOS: u64 = 60;

/// Intervalo entre coleta de métricas e avaliação de alertas (2 segundos).
const INTERVALO_COLETA_SEGUNDOS: u64 = 2;

fn main() {
    // Inicializa o sistema de logs (tracing).
    let subscriber = FmtSubscriber::builder()
        .with_max_level(Level::INFO)
        .finish();
    tracing::subscriber::set_global_default(subscriber)
        .expect("não foi possível definir o subscriber de tracing");

    tauri::Builder::default()
        .setup(|app| {
            let app_handle = app.handle().clone();

            // Estado da aplicação.
            let app_state = Arc::new(RwLock::new(crate::modelos::AppState::new(
                VERSION.to_string(),
            )));

            // Canal watch para publicar métricas coletadas.
            let (metrica_tx, metrica_rx) = watch::channel::<crate::modelos::Metricas>(
                crate::modelos::Metricas {
                    coletado_em: Utc::now(),
                    cpu: crate::modelos::MetricaCpu {
                        total: 0.0,
                        nucleos: vec![],
                    },
                    carga: [0.0, 0.0, 0.0],
                    ram: crate::modelos::MetricaMemoria { total: 0, usado: 0 },
                    swap: crate::modelos::MetricaSwap { total: 0, usado: 0 },
                    discos: vec![],
                    rede: vec![],
                    processos: vec![],
                    temperaturas: None,
                },
            );

            // Abre o banco de dados SQLite no appDataDir do Tauri.
            let app_data_dir = app_handle
                .path()
                .app_data_dir()
                .expect("não foi possível obter appDataDir");
            std::fs::create_dir_all(&app_data_dir).ok();
            let banco_path = app_data_dir.join("outpost.db");
            let banco = crate::banco::abrir_banco(banco_path.to_str().unwrap())?;

            // Carrega alertas ativos já existentes no banco.
            let alertas_ativos =
                crate::banco::carregar_alertas_ativos(&banco)?;
            info!(
                "{} alerta(s) ativo(s) carregado(s) do banco",
                alertas_ativos.len()
            );

            // Gerenciador de alertas (estado em memória).
            let gerenciador_alertas = crate::alertas::GerenciadorAlertas::novo();

            // Cliente HTTP para proxy das requisições ao 9Router.
            let nine_client = reqwest::Client::new();

            // Estado compartilhado da aplicação Tauri.
            let tauri_state = Arc::new(crate::state::AppStateTauri::new(
                app_state.clone(),
                metrica_rx.clone(),
                banco,
                gerenciador_alertas,
                nine_client,
            ));

            // Registra o estado gerenciado no Tauri (disponível via State<> nos comandos).
            app.manage(tauri_state.clone());

            // --- Tarefa 1: coleta de métricas (publica no canal watch a cada 2s) ---
            let clientes_conectados = tauri_state.clientes_conectados.clone();
            tauri::async_runtime::spawn(crate::coletor::executar_coletor(
                metrica_tx,
                clientes_conectados,
            ));

            // --- Tarefa 2: encaminha métricas via eventos Tauri (substitui o SSE) ---
            let metrica_rx_for_events = metrica_rx.clone();
            let app_handle_for_events = app_handle.clone();
            tauri::async_runtime::spawn(async move {
                let mut rx = metrica_rx_for_events;
                loop {
                    if rx.changed().await.is_ok() {
                        let metricas = rx.borrow().clone();
                        let json =
                            serde_json::to_string(&metricas).unwrap_or_else(|_| "{}".to_string());
                        // Emite o evento para todas as janelas abertas.
                        for window in app_handle_for_events.windows().values() {
                            let _ = window.emit("metrics", json.clone());
                        }
                    }
                }
            });

            // --- Tarefa 3: grava histórico a cada minuto e limpa >7 dias ---
            let tauri_state_historico = tauri_state.clone();
            tauri::async_runtime::spawn(async move {
                let mut contador = 0u64;
                loop {
                    sleep(Duration::from_secs(INTERVALO_COLETA_SEGUNDOS)).await;
                    contador += 1;

                    if contador * INTERVALO_COLETA_SEGUNDOS >= INTERVALO_HISTORICO_SEGUNDOS {
                        contador = 0;
                        let metricas = tauri_state_historico.metrica_rx.borrow().clone();
                        let agora = Utc::now().timestamp();
                        let minuto = agora - (agora % 60);

                        let banco = tauri_state_historico.banco.lock().await;
                        let _ = crate::banco::inserir_historico(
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
                        let _ = crate::banco::limpar_historico_antigo(&banco, agora);
                        drop(banco);

                        info!(
                            "Histórico gravado: minuto={} cpu={:.1} ram_usada={}",
                            minuto, metricas.cpu.total, metricas.ram.usado
                        );
                    }
                }
            });

            // --- Tarefa 4: avalia alertas a cada coleta (a cada 2s) ---
            let tauri_state_alertas = tauri_state.clone();
            tauri::async_runtime::spawn(async move {
                loop {
                    sleep(Duration::from_secs(INTERVALO_COLETA_SEGUNDOS)).await;
                    let metricas = tauri_state_alertas.metrica_rx.borrow().clone();
                    let agora = Utc::now().timestamp();

                    let mut gerenciador =
                        tauri_state_alertas.gerenciador_alertas.lock().await;
                    let acoes = gerenciador.avaliar(&metricas, agora);
                    drop(gerenciador);

                    let banco = tauri_state_alertas.banco.lock().await;
                    for acao in &acoes {
                        match acao {
                            crate::alertas::AcaoAlerta::Iniciar {
                                tipo,
                                alvo,
                                valor,
                                inicio,
                            } => {
                                if let Err(e) =
                                    crate::banco::inserir_alerta(&banco, tipo, alvo, *valor, *inicio)
                                {
                                    warn!("Falha ao inserir alerta no banco: {}", e);
                                }
                            }
                            crate::alertas::AcaoAlerta::Encerrar { tipo, alvo, fim } => {
                                if let Err(e) =
                                    crate::banco::encerrar_alerta(&banco, tipo, alvo, *fim)
                                {
                                    warn!("Falha ao encerrar alerta no banco: {}", e);
                                }
                            }
                        }
                    }
                    drop(banco);
                }
            });

            info!("Polaris Tauri inicializado com backend embutido");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // Sistema
            commands::system_health,
            commands::system_metrics,
            commands::system_processes,
            commands::frontend_log,
            // Histórico
            commands::history_get,
            // Alertas
            commands::alerts_get,
            // Autenticação (sem senha)
            commands::auth_login,
            // 9Router (via proxy)
            commands::nine_login,
            commands::nine_logout,
            commands::nine_providers,
            commands::nine_provider_usage,
            commands::nine_provider_models,
            commands::nine_usage_summary,
            commands::nine_usage_daily,
            commands::nine_usage_models,
            commands::nine_sessions,
            commands::nine_terminate_session,
            // Rede
            commands::rede_servicos,
            commands::rede_interfaces,
            // Proxy de saída
            commands::proxy_saida_estado,
            commands::proxy_saida_ligar,
            commands::proxy_saida_desligar,
            // Backup
            commands::backup_listar,
            commands::backup_criar,
            commands::backup_deletar,
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o aplicativo Tauri");
}
