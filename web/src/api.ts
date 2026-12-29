import type { Metricas } from './tipos';
import type { MetricaProcesso } from './tipos';
import type { HistoryResponse } from './tipos';
import type {
  AlertsResponse,
  BackupCriarResponse,
  BackupDeletarResponse,
  BackupListResponse,
  NineLoginResponse,
  Provedor,
  ProvedorUso,
  ProxySaidaResponse,
  RedeInterfacesResponse,
  RedeServicosResponse,
  Sessao,
  UsoDiario,
  UsoModelo,
  UsoResumo,
} from './tipos';

const BASE = import.meta.env.DEV ? '/api' : 'http://127.0.0.1:7878/api';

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

export async function getHistory(minutos = 60) {
  const resposta = await fetch(`${BASE}/history?minutos=${minutos}`);
  if (!resposta.ok) {
    throw new Error(`Erro ${resposta.status} ao buscar /api/history`);
  }
  return resposta.json() as Promise<HistoryResponse>;
}

export async function getAlerts() {
  const resposta = await fetch(`${BASE}/alerts`);
  if (!resposta.ok) {
    throw new Error(`Erro ${resposta.status} ao buscar /api/alerts`);
  }
  return resposta.json() as Promise<AlertsResponse>;
}

/* ========== 9Router (via proxy do backend em /api/nine/*) ========== */

export async function nineLogin(password: string) {
  const r = await fetch(`${BASE}/nine/auth/login/password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  if (!r.ok) throw new Error(`Login falhou: ${r.status}`);
  return r.json() as Promise<NineLoginResponse>;
}

export async function nineProviders(token: string) {
  const r = await fetch(`${BASE}/nine/providers`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Provedores falhou: ${r.status}`);
  return r.json() as Promise<Provedor[]>;
}

export async function nineProviderUsage(token: string, providerId: string) {
  const r = await fetch(
    `${BASE}/nine/providers/${encodeURIComponent(providerId)}/usage`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!r.ok) throw new Error(`Uso do provedor falhou: ${r.status}`);
  return r.json() as Promise<ProvedorUso>;
}

export async function nineProviderModels(token: string, providerId: string) {
  const r = await fetch(
    `${BASE}/nine/providers/${encodeURIComponent(providerId)}/models`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!r.ok) throw new Error(`Modelos falhou: ${r.status}`);
  return r.json() as Promise<string[]>;
}

export async function nineUsageSummary(token: string) {
  const r = await fetch(`${BASE}/nine/usage/summary`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Resumo de uso falhou: ${r.status}`);
  return r.json() as Promise<UsoResumo>;
}

export async function nineUsageDaily(token: string) {
  const r = await fetch(`${BASE}/nine/usage/daily`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Uso diário falhou: ${r.status}`);
  return r.json() as Promise<UsoDiario[]>;
}

export async function nineUsageModels(token: string) {
  const r = await fetch(`${BASE}/nine/usage/models`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Uso por modelo falhou: ${r.status}`);
  return r.json() as Promise<UsoModelo[]>;
}

export async function nineSessions(token: string) {
  const r = await fetch(`${BASE}/nine/sessions`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Sessões falhou: ${r.status}`);
  return r.json() as Promise<Sessao[]>;
}

export async function nineTerminateSession(token: string, sessionId: string) {
  const r = await fetch(
    `${BASE}/nine/sessions/${encodeURIComponent(sessionId)}/terminate`,
    { method: 'POST', headers: { Authorization: `Bearer ${token}` } },
  );
  if (!r.ok) throw new Error(`Encerrar sessão falhou: ${r.status}`);
  return r.json();
}

export async function nineLogout(token: string) {
  const r = await fetch(`${BASE}/nine/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!r.ok) throw new Error(`Logout falhou: ${r.status}`);
  return r.json();
}

/* ========== Rede (via backend em /api/rede/*) ========== */

export async function getRedeServicos() {
  const r = await fetch(`${BASE}/rede/servicos`);
  if (!r.ok) throw new Error(`Servicos de rede falhou: ${r.status}`);
  return r.json() as Promise<RedeServicosResponse>;
}

export async function getRedeInterfaces() {
  const r = await fetch(`${BASE}/rede/interfaces`);
  if (!r.ok) throw new Error(`Interfaces de rede falhou: ${r.status}`);
  return r.json() as Promise<RedeInterfacesResponse>;
}

/* ========== Proxy de saída (via backend em /api/proxy/*) ========== */

export async function getProxySaida() {
  const r = await fetch(`${BASE}/proxy/saida`);
  if (!r.ok) throw new Error(`Proxy de saída falhou: ${r.status}`);
  return r.json() as Promise<ProxySaidaResponse>;
}

export async function ligarProxySaida(confirmar: boolean) {
  const r = await fetch(`${BASE}/proxy/saida/ligar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmar }),
  });
  if (!r.ok) throw new Error(`Ligar proxy de saída falhou: ${r.status}`);
  return r.json() as Promise<ProxySaidaResponse>;
}

export async function desligarProxySaida(confirmar: boolean) {
  const r = await fetch(`${BASE}/proxy/saida/desligar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmar }),
  });
  if (!r.ok) throw new Error(`Desligar proxy de saída falhou: ${r.status}`);
  return r.json() as Promise<ProxySaidaResponse>;
}

/* ========== Backup (via backend em /api/backup/*) ========== */

export async function listarBackups() {
  const r = await fetch(`${BASE}/backup`);
  if (!r.ok) throw new Error(`Listar backups falhou: ${r.status}`);
  return r.json() as Promise<BackupListResponse>;
}

export async function criarBackup(senha: string) {
  const r = await fetch(`${BASE}/backup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ senha }),
  });
  if (!r.ok) throw new Error(`Criar backup falhou: ${r.status}`);
  return r.json() as Promise<BackupCriarResponse>;
}

export async function deletarBackup(arquivo: string) {
  const r = await fetch(`${BASE}/backup/${encodeURIComponent(arquivo)}`, {
    method: 'DELETE',
  });
  if (!r.ok) throw new Error(`Deletar backup falhou: ${r.status}`);
  return r.json() as Promise<BackupDeletarResponse>;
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
