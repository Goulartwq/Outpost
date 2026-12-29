use crate::modelos::{HealthResponse, Metricas};
use crate::state::AppStateTauri;
use tauri::State;

/// Comando: system_health — retorna versão, tempo ligado e última coleta.
#[tauri::command]
pub async fn system_health(
    state: State<'_, AppStateTauri>,
) -> Result<HealthResponse, String> {
    let app = state.app.read().await;
    Ok(HealthResponse {
        versao: app.versao.clone(),
        tempo_ligado_segundos: app.inicio.elapsed().as_secs(),
        ultima_coleta: app.ultima_coleta,
    })
}

/// Comando: system_metrics — retorna as últimas métricas coletadas.
#[tauri::command]
pub async fn system_metrics(
    state: State<'_, AppStateTauri>,
) -> Result<Metricas, String> {
    Ok(state.metrica_rx.borrow().clone())
}

/// Comando: system_processes — retorna a lista de processos (só se houver cliente conectado).
#[tauri::command]
pub async fn system_processes(
    state: State<'_, AppStateTauri>,
) -> Result<Vec<crate::modelos::MetricaProcesso>, String> {
    Ok(state
        .metrica_rx
        .borrow()
        .clone()
        .processos)
}

/// Comando: frontend_log — recebe logs de erro do frontend para diagnóstico.
#[tauri::command]
pub async fn frontend_log(mensagem: String, stack: Option<String>) {
    tracing::error!("ERRO FRONTEND: {} {}", mensagem, stack.unwrap_or_default());
}
