use crate::modelos::{
    BackupCriar, BackupCriarResponse, BackupDeletarResponse, BackupInfo, BackupListResponse,
    BackupArquivoParams,
};
use crate::state::AppStateTauri;
use std::fs;
use std::os::unix::fs::PermissionsExt;
use tauri::Manager;
use tauri::State;

/// Diretório onde os backups são salvos (dentro do appDataDir do Tauri).
const BACKUP_DIR: &str = "backups";

/// Caminho do banco de dados do Outpost (backup feito do banco local).
const BANCO_CAMINHO: &str = "outpost.db";

/// Comando: backup_listar — lista arquivos de backup disponíveis.
#[tauri::command]
pub async fn backup_listar(
    _state: State<'_, AppStateTauri>,
    app_handle: tauri::AppHandle,
) -> Result<BackupListResponse, String> {
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("não foi possível obter appDataDir: {}", e))?;
    let backup_dir = app_data_dir.join(BACKUP_DIR);

    let mut backups: Vec<BackupInfo> = Vec::new();

    if let Ok(entries) = fs::read_dir(&backup_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() {
                if let Ok(metadata) = entry.metadata() {
                    let tamanho = metadata.len();
                    let criado_em = metadata
                        .modified()
                        .ok()
                        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                        .map(|d| d.as_secs() as i64)
                        .unwrap_or(0);
                    backups.push(BackupInfo {
                        nome: path
                            .file_name()
                            .and_then(|n| n.to_str())
                            .unwrap_or("")
                            .to_string(),
                        tamanho_bytes: tamanho,
                        criado_em,
                    });
                }
            }
        }
    }

    backups.sort_by_key(|a| std::cmp::Reverse(a.criado_em));

    Ok(BackupListResponse { backups })
}

/// Comando: backup_criar — cria um backup do banco de dados.
#[tauri::command]
pub async fn backup_criar(
    _state: State<'_, AppStateTauri>,
    app_handle: tauri::AppHandle,
    corpo: BackupCriar,
) -> Result<BackupCriarResponse, String> {
    if corpo.senha.is_empty() {
        return Err("Senha é necessária para criar o backup".to_string());
    }

    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("não foi possível obter appDataDir: {}", e))?;
    let backup_dir = app_data_dir.join(BACKUP_DIR);

    if let Err(e) = fs::create_dir_all(&backup_dir) {
        return Err(format!("não foi possível criar diretório de backups: {}", e));
    }

    let banco_path = app_data_dir.join(BANCO_CAMINHO);
    let agora = chrono::Utc::now().timestamp();
    let nome_arquivo = format!("backup_{}.db", agora);
    let caminho_destino = backup_dir.join(&nome_arquivo);

    match fs::copy(&banco_path, &caminho_destino) {
        Ok(_) => {
            let _ = std::fs::set_permissions(
                &caminho_destino,
                std::fs::Permissions::from_mode(0o600),
            );
            tracing::info!(
                "Backup criado em {} (permissão 600)",
                caminho_destino.display()
            );
            Ok(BackupCriarResponse {
                arquivo: nome_arquivo,
                aviso: "O arquivo de backup contém chaves e dados sensíveis. Guarde-o em local seguro e não o compartilhe."
                    .to_string(),
            })
        }
        Err(e) => Err(format!("falha ao criar backup: {}", e)),
    }
}

/// Comando: backup_deletar — deleta um arquivo de backup.
#[tauri::command]
pub async fn backup_deletar(
    _state: State<'_, AppStateTauri>,
    app_handle: tauri::AppHandle,
    params: BackupArquivoParams,
) -> Result<BackupDeletarResponse, String> {
    // Evita path traversal: só permite nomes de arquivo simples.
    let arquivo = &params.arquivo;
    if arquivo.contains('/')
        || arquivo.contains('\\')
        || arquivo == ".."
        || arquivo.is_empty()
    {
        return Err("Nome de arquivo inválido".to_string());
    }

    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| format!("não foi possível obter appDataDir: {}", e))?;
    let caminho = app_data_dir.join(BACKUP_DIR).join(arquivo);

    match fs::remove_file(&caminho) {
        Ok(()) => {
            tracing::info!("Backup deletado: {}", arquivo);
            Ok(BackupDeletarResponse {
                arquivo: arquivo.clone(),
                deletado: true,
            })
        }
        Err(_) => Err("Backup não encontrado".to_string()),
    }
}
