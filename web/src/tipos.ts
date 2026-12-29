// Espelho dos structs do backend (modelos.rs do Rust)
// Mantido sincronizado com o que a API retorna.

export interface HealthResponse {
  versao: string;
  tempo_ligado_segundos: number;
  ultima_coleta: string | null;
}
