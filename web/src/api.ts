import type { Metricas } from './tipos';
import type { MetricaProcesso } from './tipos';

const BASE = '/api';

export async function getHealth() {
  const resposta = await fetch(`${BASE}/health`);
  if (!resposta.ok) {
    throw new Error(`Erro ${resposta.status} ao buscar /api/health`);
  }
  return resposta.json();
}

export async function getMetrics() {
  const resposta = await fetch(`${BASE}/metrics`);
  if (!resposta.ok) {
    throw new Error(`Erro ${resposta.status} ao buscar /api/metrics`);
  }
  return resposta.json();
}

export async function getProcesses() {
  const resposta = await fetch(`${BASE}/processes`);
  if (!resposta.ok) {
    throw new Error(`Erro ${resposta.status} ao buscar /api/processes`);
  }
  return resposta.json() as Promise<MetricaProcesso[]>;
}

export type MetricaEventHandler = (metricas: Metricas) => void;

export function conectarSSE(onMetrica: MetricaEventHandler): EventSource {
  const fonte = new EventSource(`${BASE}/stream`);

  fonte.addEventListener('metrics', (evento) => {
    try {
      const metricas: Metricas = JSON.parse(evento.data as string);
      onMetrica(metricas);
    } catch (e) {
      console.error('Erro ao processar evento SSE metrics:', e);
    }
  });

  fonte.onerror = (erro) => {
    console.error('Erro no SSE:', erro);
    fonte.close();
  };

  return fonte;
}
