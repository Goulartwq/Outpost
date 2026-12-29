use crate::modelos::{MetricaCpu, MetricaDisco, MetricaMemoria, MetricaSwap, Metricas};
use chrono::{DateTime, Utc};
use std::time::Duration;
use sysinfo::System;
use tokio::sync::watch;
use tracing::{info, warn};

/// Intervalo entre coleta de CPU, RAM e swap (2 segundos).
const INTERVALO_COLETA_SEGUNDOS: u64 = 2;

/// Executa a tarefa única de coleta.
/// Lê sysinfo e publica o resultado no canal `watch`.
/// Os pedidos HTTP apenas leem o último valor publicado.
pub async fn executar_coletor(rx_tx: watch::Sender<Metricas>) {
    info!("Iniciando coletor de metricas (sysinfo)");

    // Cria uma única instância de System, mantida viva durante toda a execução.
    // Isso é importante para CPU: sysinfo precisa de duas leituras para calcular
    // a porcentagem de uso. A primeira leitura não vale.
    let mut sys = System::new_all().expect("falha ao inicializar sysinfo");

    // Primeira leitura para "aquecer" os counters de CPU (não vale para uso).
    sys.refresh_cpu_all();
    sys.refresh_memory();
    sys.refresh_all(); // inclui discos
    tokio::time::sleep(Duration::from_secs(INTERVALO_COLETA_SEGUNDOS)).await;

    loop {
        // Atualiza os dados do sistema.
        sys.refresh_cpu_all();
        sys.refresh_memory();
        sys.refresh_all();

        let coletado_em: DateTime<Utc> = Utc::now();

        // ----- CPU -----
        let nucleos: Vec<f32> = sys.cpus().iter().map(|c| c.usage()).collect();
        let total_cpu: f32 = if nucleos.is_empty() {
            0.0
        } else {
            nucleos.iter().sum::<f32>() / nucleos.len() as f32
        };

        // Carga media (1, 5, 15 minutos) - funcao associada de System.
        let carga = System::load_average().unwrap_or_default();

        // ----- RAM -----
        let ram_total = sys.total_memory();
        let ram_disponivel = sys.available_memory();
        let ram_usada = ram_total.saturating_sub(ram_disponivel);

        // ----- Swap -----
        let swap_total = sys.total_swap();
        let swap_usado = sys.used_swap();

        // ----- Discos -----
        // sysinfo nesta versao nao expoe discos diretamente via System::disks().
        // Deixamos vazio na etapa 2; a preenchimento completo vem na etapa 3.
        let discos: Vec<MetricaDisco> = Vec::new();

        // Temperaturas: sem sensor na etapa 2, devolve None.
        let temperaturas: Option<Vec<f32>> = None;

        let metricas = Metricas {
            coletado_em,
            cpu: MetricaCpu {
                total: total_cpu,
                nucleos,
            },
            carga: [carga.one, carga.five, carga.fifteen],
            ram: MetricaMemoria {
                total: ram_total,
                usado: ram_usada,
            },
            swap: MetricaSwap {
                total: swap_total,
                usado: swap_usado,
            },
            discos,
            temperaturas,
        };

        // Publica no canal watch. Se houver erro (receiver foi descartado),
        // apenas loga e continua.
        if rx_tx.send(metricas.clone()).is_err() {
            warn!("Nenhum receptor escutando o canal de metricas");
        }

        // Aguarda o próximo ciclo de coleta.
        tokio::time::sleep(Duration::from_secs(INTERVALO_COLETA_SEGUNDOS)).await;
    }
}
