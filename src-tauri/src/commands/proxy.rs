use crate::modelos::{ProxySaidaAcao, ProxySaidaResponse};
use crate::state::AppStateTauri;
use tauri::State;

/// Comando: proxy_saida_estado — retorna se o proxy de saída está ativo.
#[tauri::command]
pub async fn proxy_saida_estado(
    state: State<'_, AppStateTauri>,
) -> Result<ProxySaidaResponse, String> {
    let ativo = state.proxy_saida_ativo.load(std::sync::atomic::Ordering::SeqCst);
    Ok(ProxySaidaResponse {
        ativo,
        gerenciado_pelo_outpost: true,
    })
}

/// Comando: proxy_saida_ligar — liga o proxy de saída (exige confirmação).
#[tauri::command]
pub async fn proxy_saida_ligar(
    state: State<'_, AppStateTauri>,
    params: ProxySaidaAcao,
) -> Result<ProxySaidaResponse, String> {
    if !params.confirmar {
        return Err("Confirmação necessária para ligar o proxy de saída".to_string());
    }

    state
        .proxy_saida_ativo
        .store(true, std::sync::atomic::Ordering::SeqCst);
    tracing::info!("Proxy de saída do 9Router ligado");

    Ok(ProxySaidaResponse {
        ativo: true,
        gerenciado_pelo_outpost: true,
    })
}

/// Comando: proxy_saida_desligar — desliga o proxy de saída (exige confirmação).
#[tauri::command]
pub async fn proxy_saida_desligar(
    state: State<'_, AppStateTauri>,
    params: ProxySaidaAcao,
) -> Result<ProxySaidaResponse, String> {
    if !params.confirmar {
        return Err("Confirmação necessária para desligar o proxy de saída".to_string());
    }

    state
        .proxy_saida_ativo
        .store(false, std::sync::atomic::Ordering::SeqCst);
    tracing::info!("Proxy de saída do 9Router desligado");

    Ok(ProxySaidaResponse {
        ativo: false,
        gerenciado_pelo_outpost: true,
    })
}
