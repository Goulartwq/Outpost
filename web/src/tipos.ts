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
