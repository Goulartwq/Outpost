use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::time::Instant;

/// Estado compartilhado da aplicação (espelho do AppState do backend).
pub struct AppState {
    pub versao: String,
    pub inicio: Instant,
    pub ultima_coleta: Option<DateTime<Utc>>,
}

impl AppState {
    pub fn new(versao: String) -> Self {
        Self {
            versao,
            inicio: Instant::now(),
            ultima_coleta: None,
        }
    }
}

/// Resposta do comando system_health.
#[derive(Serialize)]
pub struct HealthResponse {
    pub versao: String,
    pub tempo_ligado_segundos: u64,
    pub ultima_coleta: Option<DateTime<Utc>>,
}

/// Structs individuais de metricas.
#[derive(Serialize, Clone, Debug)]
pub struct MetricaCpu {
    pub total: f32,
    pub nucleos: Vec<f32>,
}

#[derive(Serialize, Clone, Debug)]
pub struct MetricaMemoria {
    pub total: u64,
    pub usado: u64,
}

#[derive(Serialize, Clone, Debug)]
pub struct MetricaSwap {
    pub total: u64,
    pub usado: u64,
}

#[derive(Serialize, Clone, Debug)]
pub struct MetricaDisco {
    pub montagem: String,
    pub total: u64,
    pub usado: u64,
}

/// Processo do sistema (somente leitura).
#[derive(Serialize, Clone, Debug)]
pub struct MetricaProcesso {
    pub pid: i32,
    pub nome: String,
    pub usuario: String,
    pub estado: String,
    pub cpu: f32,
    pub ram: u64,
}

/// Interface de rede com bytes.
#[derive(Serialize, Clone, Debug)]
pub struct InterfaceRede {
    pub nome: String,
    pub rx_bps: u64,
    pub tx_bps: u64,
}

/// Pacote de metricas coletadas pelo sistema.
#[derive(Serialize, Clone, Debug)]
pub struct Metricas {
    pub coletado_em: DateTime<Utc>,
    pub cpu: MetricaCpu,
    pub carga: [f64; 3],
    pub ram: MetricaMemoria,
    pub swap: MetricaSwap,
    pub discos: Vec<MetricaDisco>,
    pub rede: Vec<InterfaceRede>,
    pub processos: Vec<MetricaProcesso>,
    pub temperaturas: Option<Vec<f32>>,
}

/// Resposta do comando history_get.
#[derive(Serialize, Clone, Debug)]
pub struct HistoryResponse {
    pub minutos: i64,
    pub agora: i64,
    pub amostras: Vec<AmostraHistoricoResponse>,
}

#[derive(Serialize, Clone, Debug)]
pub struct AmostraHistoricoResponse {
    pub minuto: i64,
    pub cpu: f64,
    pub ram_usada: i64,
    pub swap_usada: i64,
    pub temp_max: Option<f64>,
}

/// Resposta do comando alerts_get.
#[derive(Serialize, Clone, Debug)]
pub struct AlertsResponse {
    pub ativos: Vec<AlertaResposta>,
    pub ultimos: Vec<AlertaResposta>,
}

/// Resposta do login (token gerado localmente, sem senha).
#[derive(Serialize, Clone, Debug)]
pub struct NineLoginResponse {
    pub token: String,
}

/// Estado de um serviço de rede.
#[derive(Serialize, Clone, Debug, PartialEq)]
pub enum ServicoEstado {
    Rodando,
    Parado,
    Desconhecido,
}

/// Um serviço monitorado.
#[derive(Serialize, Clone, Debug)]
pub struct RedeServico {
    pub nome: String,
    pub endereco: String,
    pub porta: u16,
    pub estado: ServicoEstado,
    pub gerenciado_pelo_outpost: bool,
}

/// Resposta de rede_servicos.
#[derive(Serialize, Clone, Debug)]
pub struct RedeServicosResponse {
    pub servicos: Vec<RedeServico>,
}

/// Uma interface de rede com seu endereço IP.
#[derive(Serialize, Clone, Debug)]
pub struct RedeInterface {
    pub nome: String,
    pub ip: Option<String>,
    pub ativo: bool,
    pub rx_bytes: u64,
    pub tx_bytes: u64,
}

/// Resposta de rede_interfaces.
#[derive(Serialize, Clone, Debug)]
pub struct RedeInterfacesResponse {
    pub interfaces: Vec<RedeInterface>,
    pub ip_principal: Option<String>,
}

/// Um alerta.
#[derive(Serialize, Clone, Debug)]
pub struct AlertaResposta {
    pub id: i64,
    pub tipo: String,
    pub alvo: String,
    pub valor: f64,
    pub inicio: i64,
    pub fim: Option<i64>,
}

/// Resposta de proxy_saida_estado / ligar / desligar.
#[derive(Serialize, Clone, Debug)]
pub struct ProxySaidaResponse {
    pub ativo: bool,
    pub gerenciado_pelo_outpost: bool,
}

/// Corpo para ligar/desligar proxy de saída (exige confirmação).
#[derive(Deserialize)]
pub struct ProxySaidaAcao {
    pub confirmar: bool,
}

/// Informação de um arquivo de backup.
#[derive(Serialize, Clone, Debug)]
pub struct BackupInfo {
    pub nome: String,
    pub tamanho_bytes: u64,
    pub criado_em: i64,
}

/// Resposta de backup_listar.
#[derive(Serialize, Clone, Debug)]
pub struct BackupListResponse {
    pub backups: Vec<BackupInfo>,
}

/// Corpo para criar backup (pede senha na hora, não salva).
#[derive(Deserialize)]
pub struct BackupCriar {
    pub senha: String,
}

/// Resposta de backup_criar.
#[derive(Serialize, Clone, Debug)]
pub struct BackupCriarResponse {
    pub arquivo: String,
    pub aviso: String,
}

/// Resposta de backup_deletar.
#[derive(Serialize, Clone, Debug)]
pub struct BackupDeletarResponse {
    pub arquivo: String,
    pub deletado: bool,
}

/// Parâmetros para history_get.
#[derive(Deserialize)]
pub struct HistoryParams {
    pub minutos: Option<i64>,
}

/// Parâmetros para nine_provider_usage / nine_provider_models.
#[derive(Deserialize)]
pub struct ProviderIdParams {
    pub provider_id: String,
}

/// Parâmetros para nine_terminate_session.
#[derive(Deserialize)]
pub struct SessionIdParams {
    pub session_id: String,
}

/// Parâmetros para backup_deletar.
#[derive(Deserialize)]
pub struct BackupArquivoParams {
    pub arquivo: String,
}

/// Respostas genéricas do 9Router (proxy) — repassadas como JSON Value.
pub type NineJsonValue = serde_json::Value;
