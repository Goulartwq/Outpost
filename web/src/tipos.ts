// Espelho dos structs do backend (modelos.rs do Rust)
// Mantido sincronizado com o que a API retorna.

export interface HealthResponse {
  versao: string;
  tempo_ligado_segundos: number;
  ultima_coleta: string | null;
}

export interface MetricaCpu {
  total: number;
  nucleos: number[];
}

export interface MetricaMemoria {
  total: number;
  usado: number;
}

export interface MetricaSwap {
  total: number;
  usado: number;
}

export interface MetricaDisco {
  montagem: string;
  total: number;
  usado: number;
}

export interface InterfaceRede {
  nome: string;
  rx_bps: number;
  tx_bps: number;
}

export interface MetricaProcesso {
  pid: number;
  nome: string;
  usuario: string;
  estado: string;
  cpu: number;
  ram: number;
}

export interface Metricas {
  coletado_em: string;
  cpu: MetricaCpu;
  carga: [number, number, number];
  ram: MetricaMemoria;
  swap: MetricaSwap;
  discos: MetricaDisco[];
  rede: InterfaceRede[];
  processos: MetricaProcesso[];
  temperaturas: number[] | null;
}

export interface AmostraHistoricoResponse {
  minuto: number;
  cpu: number;
  ram_usada: number;
  swap_usada: number;
  temp_max: number | null;
}

export interface HistoryResponse {
  minutos: number;
  agora: number;
  amostras: AmostraHistoricoResponse[];
}

export interface AlertaResposta {
  id: number;
  tipo: string;
  alvo: string;
  valor: number;
  inicio: number;
  fim: number | null;
}

export interface AlertsResponse {
  ativos: AlertaResposta[];
  ultimos: AlertaResposta[];
}

/* ========== 9Router (via proxy do backend) ========== */

export interface NineLoginResponse {
  token: string;
}

export type StatusProvedor = 'ativo' | 'inativo' | 'erro';

export interface Provedor {
  id: string;
  nome: string;
  estado: StatusProvedor;
  modelos: string[];
  habilitado: boolean;
}

export interface ProvedorUso {
  provedor_id: string;
  provedor_nome: string;
  tokens_entrada: number;
  tokens_saida: number;
  pedidos: number;
  custo_estimado: number;
}

export interface UsoResumo {
  total_tokens_entrada: number;
  total_tokens_saida: number;
  total_pedidos: number;
  custo_estimado_total: number;
  por_provedor: ProvedorUso[];
  atualizado_em: string;
}

export interface UsoDiario {
  data: string;
  tokens_entrada: number;
  tokens_saida: number;
  pedidos: number;
  custo_estimado: number;
}

export interface UsoModelo {
  modelo: string;
  provedor: string;
  tokens_entrada: number;
  tokens_saida: number;
  pedidos: number;
  custo_estimado: number;
}

export interface Sessao {
  id: string;
  provedor: string;
  modelo: string;
  iniciada_em: string;
  ultima_atividade: string;
  estado: string;
}

/* ========== Navegação ========== */

export type Pagina = 'inicio' | 'meupc' | 'sistema' | 'uso' | 'provedores' | 'rede' | 'configuracoes' | 'polaris' | 'projetos' | 'atividades';

/* ========== Rede ========== */

export type EstadoServico = 'rodando' | 'parado' | 'desconhecido';

export interface RedeServico {
  nome: string;
  endereco: string;
  porta: number;
  estado: EstadoServico;
  gerenciado_pelo_outpost: boolean;
}

export interface RedeServicosResponse {
  servicos: RedeServico[];
}

export interface RedeInterface {
  nome: string;
  ip: string | null;
  ativo: boolean;
  rx_bytes: number;
  tx_bytes: number;
}

export interface RedeInterfacesResponse {
  interfaces: RedeInterface[];
  ip_principal: string | null;
}

/* ========== Proxy de saída ========== */

export interface ProxySaidaResponse {
  ativo: boolean;
  gerenciado_pelo_outpost: boolean;
}

export interface ProxySaidaAcao {
  confirmar: boolean;
}

/* ========== Backup ========== */

export interface BackupInfo {
  nome: string;
  tamanho_bytes: number;
  criado_em: number;
}

export interface BackupListResponse {
  backups: BackupInfo[];
}

export interface BackupCriar {
  senha: string;
}

export interface BackupCriarResponse {
  arquivo: string;
  aviso: string;
}

export interface BackupDeletarResponse {
  arquivo: string;
  deletado: boolean;
}
