use crate::modelos::{NineJsonValue, ProviderIdParams, SessionIdParams};
use crate::state::AppStateTauri;
use serde::Deserialize;
use tauri::State;

const NINE_ROUTER_BASE: &str = "http://127.0.0.1:49374";

/// Parâmetros para login no 9Router (senha opcional — o Polaris não exige).
#[derive(Deserialize)]
pub struct NineLoginProxyParams {
    pub senha: Option<String>,
}

/// Encaminha uma requisição GET para o 9Router e repassa o corpo JSON.
async fn proxy_get_json(
    client: &reqwest::Client,
    caminho: &str,
    token: Option<&str>,
) -> Result<serde_json::Value, String> {
    let url = format!("{}{}", NINE_ROUTER_BASE, caminho);
    let mut req = client.get(url);
    if let Some(token) = token {
        req = req.header("Authorization", format!("Bearer {}", token));
    }
    let resp = req
        .send()
        .await
        .map_err(|e| format!("9Router indisponível: {}", e))?;
    if !resp.status().is_success() {
        return Err(format!("9Router retornou status {}", resp.status()));
    }
    resp.json()
        .await
        .map_err(|e| format!("erro ao ler resposta do 9Router: {}", e))
}

/// Encaminha uma requisição POST para o 9Router e repassa o corpo JSON.
async fn proxy_post_json(
    client: &reqwest::Client,
    caminho: &str,
    corpo: serde_json::Value,
    token: Option<&str>,
) -> Result<serde_json::Value, String> {
    let url = format!("{}{}", NINE_ROUTER_BASE, caminho);
    let mut req = client.post(url).json(&corpo);
    if let Some(token) = token {
        req = req.header("Authorization", format!("Bearer {}", token));
    }
    let resp = req
        .send()
        .await
        .map_err(|e| format!("9Router indisponível: {}", e))?;
    if !resp.status().is_success() {
        return Err(format!("9Router retornou status {}", resp.status()));
    }
    resp.json()
        .await
        .map_err(|e| format!("erro ao ler resposta do 9Router: {}", e))
}

/// Encaminha uma requisição POST sem corpo para o 9Router.
async fn proxy_post_empty(
    client: &reqwest::Client,
    caminho: &str,
    token: Option<&str>,
) -> Result<serde_json::Value, String> {
    let url = format!("{}{}", NINE_ROUTER_BASE, caminho);
    let mut req = client.post(url);
    if let Some(token) = token {
        req = req.header("Authorization", format!("Bearer {}", token));
    }
    let resp = req
        .send()
        .await
        .map_err(|e| format!("9Router indisponível: {}", e))?;
    if !resp.status().is_success() {
        return Err(format!("9Router retornou status {}", resp.status()));
    }
    resp.json()
        .await
        .map_err(|e| format!("erro ao ler resposta do 9Router: {}", e))
}

// ---------------------------------------------------------------------------
// Autenticação 9Router (via proxy)
// ---------------------------------------------------------------------------

/// Comando: nine_login — envia senha ao 9Router (ou aceita sem senha localmente).
#[tauri::command]
pub async fn nine_login(
    params: Option<NineLoginProxyParams>,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    // Se não houver 9Router ou senha vazia, gera token local (sem senha).
    let senha = params.as_ref().and_then(|p| p.senha.as_deref()).unwrap_or("");
    if senha.is_empty() {
        let token = format!("polaris_local_{}", chrono::Utc::now().timestamp());
        return Ok(serde_json::json!({ "token": token }));
    }

    // Caso contrário, encaminha para o 9Router.
    let corpo = serde_json::json!({ "password": senha });
    proxy_post_json(&state.nine_client, "/api/auth/login/password", corpo, None).await
}

/// Comando: nine_logout — encaminha logout para o 9Router.
#[tauri::command]
pub async fn nine_logout(
    token: String,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    proxy_post_empty(&state.nine_client, "/api/auth/logout", Some(&token)).await
}

// ---------------------------------------------------------------------------
// Provedores e uso (via proxy do 9Router)
// ---------------------------------------------------------------------------

/// Comando: nine_providers — lista provedores do 9Router.
#[tauri::command]
pub async fn nine_providers(
    token: String,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    proxy_get_json(&state.nine_client, "/api/providers", Some(&token)).await
}

/// Comando: nine_provider_usage — uso de um provedor específico.
#[tauri::command]
pub async fn nine_provider_usage(
    params: ProviderIdParams,
    token: String,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    let caminho = format!("/api/providers/{}/usage", params.provider_id);
    proxy_get_json(&state.nine_client, &caminho, Some(&token)).await
}

/// Comando: nine_provider_models — modelos de um provedor específico.
#[tauri::command]
pub async fn nine_provider_models(
    params: ProviderIdParams,
    token: String,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    let caminho = format!("/api/providers/{}/models", params.provider_id);
    proxy_get_json(&state.nine_client, &caminho, Some(&token)).await
}

/// Comando: nine_usage_summary — resumo de uso.
#[tauri::command]
pub async fn nine_usage_summary(
    token: String,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    proxy_get_json(&state.nine_client, "/api/usage/summary", Some(&token)).await
}

/// Comando: nine_usage_daily — uso diário.
#[tauri::command]
pub async fn nine_usage_daily(
    token: String,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    proxy_get_json(&state.nine_client, "/api/usage/daily", Some(&token)).await
}

/// Comando: nine_usage_models — uso por modelo.
#[tauri::command]
pub async fn nine_usage_models(
    token: String,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    proxy_get_json(&state.nine_client, "/api/usage/models", Some(&token)).await
}

/// Comando: nine_sessions — lista sessões.
#[tauri::command]
pub async fn nine_sessions(
    token: String,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    proxy_get_json(&state.nine_client, "/api/sessions", Some(&token)).await
}

/// Comando: nine_terminate_session — encerra uma sessão.
#[tauri::command]
pub async fn nine_terminate_session(
    params: SessionIdParams,
    token: String,
    state: State<'_, AppStateTauri>,
) -> Result<NineJsonValue, String> {
    let caminho = format!("/api/sessions/{}/terminate", params.session_id);
    proxy_post_empty(&state.nine_client, &caminho, Some(&token)).await
}
