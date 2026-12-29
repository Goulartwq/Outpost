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

export interface Metricas {
  coletado_em: string;
  cpu: MetricaCpu;
  carga: [number, number, number];
  ram: MetricaMemoria;
  swap: MetricaSwap;
  discos: MetricaDisco[];
  temperaturas: number[] | null;
}
