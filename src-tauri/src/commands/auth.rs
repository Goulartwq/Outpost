use crate::modelos::NineLoginResponse;
use chrono::Utc;

/// Comando: auth_login — autentica sem senha (Enter para entrar).
/// Gera um token opaco válido apenas dentro do processo Tauri.
#[tauri::command]
pub async fn auth_login() -> Result<NineLoginResponse, String> {
    // Sem senha requerida: qualquer tentativa é aceita.
    let token = format!("polaris_local_{}", Utc::now().timestamp());
    Ok(NineLoginResponse { token })
}
