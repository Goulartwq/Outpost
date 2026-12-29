use crate::banco;
use crate::modelos::{AlertsResponse, AlertaResposta};
use crate::state::AppStateTauri;
use tauri::State;

/// Comando: alerts_get — retorna alertas ativos e últimos 50.
#[tauri::command]
pub async fn alerts_get(
    state: State<'_, AppStateTauri>,
) -> Result<AlertsResponse, String> {
    let banco = state.banco.lock().await;
    let todos = banco::buscar_alertas(&banco)
        .map_err(|e| format!("erro ao buscar alertas: {}", e))?;
    drop(banco);

    let ativos: Vec<AlertaResposta> = todos
        .iter()
        .filter(|a| a.fim.is_none())
        .map(|a| AlertaResposta {
            id: a.id,
            tipo: a.tipo.clone(),
            alvo: a.alvo.clone(),
            valor: a.valor,
            inicio: a.inicio,
            fim: a.fim,
        })
        .collect();

    let ultimos: Vec<AlertaResposta> = todos
        .iter()
        .take(50)
        .map(|a| AlertaResposta {
            id: a.id,
            tipo: a.tipo.clone(),
            alvo: a.alvo.clone(),
            valor: a.valor,
            inicio: a.inicio,
            fim: a.fim,
        })
        .collect();

    Ok(AlertsResponse { ativos, ultimos })
}
