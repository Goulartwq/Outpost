use crate::banco;
use crate::modelos::{HistoryParams, HistoryResponse, AmostraHistoricoResponse};
use crate::state::AppStateTauri;
use chrono::Utc;
use tauri::State;

/// Comando: history_get — busca histórico de métricas (últimos N minutos).
#[tauri::command]
pub async fn history_get(
    params: HistoryParams,
    state: State<'_, AppStateTauri>,
) -> Result<HistoryResponse, String> {
    const MINUTOS_MIN: i64 = 1;
    const MINUTOS_MAX: i64 = 10080;
    const MINUTOS_PADRAO: i64 = 60;

    let minutos = match params.minutos {
        Some(m) if (MINUTOS_MIN..=MINUTOS_MAX).contains(&m) => m,
        _ => MINUTOS_PADRAO,
    };

    let banco = state.banco.lock().await;
    let agora = Utc::now().timestamp();
    let amostras = banco::buscar_historico(&banco, minutos, agora)
        .map_err(|e| format!("erro ao buscar histórico: {}", e))?;
    drop(banco);

    Ok(HistoryResponse {
        minutos,
        agora,
        amostras: amostras
            .into_iter()
            .map(|a| AmostraHistoricoResponse {
                minuto: a.minuto,
                cpu: a.cpu,
                ram_usada: a.ram_usada,
                swap_usada: a.swap_usada,
                temp_max: a.temp_max,
            })
            .collect(),
    })
}
