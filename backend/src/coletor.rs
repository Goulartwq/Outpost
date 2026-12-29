use crate::modelos::{
    InterfaceRede, MetricaCpu, MetricaDisco, MetricaMemoria, MetricaProcesso, MetricaSwap, Metricas,
};
use chrono::{DateTime, Utc};
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Duration;
use sysinfo::{ProcessesToUpdate, System};
use tokio::sync::watch;
use tracing::{info, warn};

/// Intervalo entre coleta de CPU, RAM e swap (2 segundos).
const INTERVALO_COLETA_SEGUNDOS: u64 = 2;

/// Intervalo entre coleta de processos (5 segundos).
const INTERVALO_PROCESSOS_SEGUNDOS: u64 = 5;

/// Executa a tarefa única de coleta.
/// Lê sysinfo e publica o resultado no canal `watch`.
/// Os pedidos HTTP apenas leem o último valor publicado.
/// Processos só são coletados quando houver ao menos um cliente conectado ao SSE,
/// conforme exigido pela especicao (leveza: sem cliente, sem coleta de processos).
pub async fn executar_coletor(
    rx_tx: watch::Sender<Metricas>,
    clientes_conectados: Arc<AtomicUsize>,
) {
    info!("Iniciando coletor de metricas (sysinfo)");

    let mut sys = System::new_all().expect("falha ao inicializar sysinfo");

    // Contador para controlar intervalo de coleta de processos.
    let mut contador_processos = 0u64;

    // Primeira leitura para "aquecer" os counters de CPU (não vale para uso).
    sys.refresh_cpu_all();
    sys.refresh_memory();
    sys.refresh_all();
    tokio::time::sleep(Duration::from_secs(INTERVALO_COLETA_SEGUNDOS)).await;

    loop {
        let inicio_ciclo = std::time::Instant::now();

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

        // Carga media (1, 5, 15 minutos).
        let carga = System::load_average().unwrap_or_default();

        // ----- RAM -----
        let ram_total = sys.total_memory();
        let ram_disponivel = sys.available_memory();
        let ram_usada = ram_total.saturating_sub(ram_disponivel);

        // ----- Swap -----
        let swap_total = sys.total_swap();
        let swap_usado = sys.used_swap();

        // ----- Discos (não disponível nesta versão do sysinfo) -----
        let discos: Vec<MetricaDisco> = Vec::new();

        // ----- Rede (não disponível nesta versão do sysinfo) -----
        let rede: Vec<InterfaceRede> = Vec::new();

        // ----- Processos (a cada 5s, so se houver cliente conectado) -----
        let tem_cliente = clientes_conectados.load(Ordering::SeqCst) > 0;
        let processos: Vec<MetricaProcesso> = if tem_cliente
            && contador_processos * INTERVALO_COLETA_SEGUNDOS >= INTERVALO_PROCESSOS_SEGUNDOS
        {
            contador_processos = 0;
            coletar_processos(&mut sys)
        } else {
            // Avança o contador so quando nao coleta, para manter o ciclo de 5s.
            if tem_cliente {
                contador_processos += 1;
            }
            Vec::new()
        };

        // ----- Temperaturas (não disponível nesta versão do sysinfo) -----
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
            rede,
            processos,
            temperaturas,
        };

        if rx_tx.send(metricas.clone()).is_err() {
            warn!("Nenhum receptor escutando o canal de metricas");
        }

        // Aguarda o próximo ciclo de coleta.
        let decorrido = inicio_ciclo.elapsed();
        if decorrido < Duration::from_secs(INTERVALO_COLETA_SEGUNDOS) {
            tokio::time::sleep(Duration::from_secs(INTERVALO_COLETA_SEGUNDOS) - decorrido).await;
        }
    }
}

/// Coleta processos (PID, nome, usuario, estado, CPU, RAM).
fn coletar_processos(sys: &mut System) -> Vec<MetricaProcesso> {
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let mut lista: Vec<MetricaProcesso> = sys
        .processes()
        .iter()
        .map(|(pid, proc)| MetricaProcesso {
            pid: pid.as_u32() as i32,
            nome: proc.name().to_string_lossy().to_string(),
            usuario: "desconhecido".to_string(),
            estado: format!("{:?}", proc.status()),
            cpu: proc.cpu_usage(),
            ram: proc.memory(),
        })
        .collect();

    // Ordena por CPU decrescente para facilitar a leitura.
    lista.sort_by(|a, b| {
        b.cpu
            .partial_cmp(&a.cpu)
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    lista
}
