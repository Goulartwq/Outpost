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

import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

const IS_DEV = import.meta.env.DEV;
const BASE = 'http://127.0.0.1:7878/api';

/* ------------------------------------------------------------------ */
/* Helper: escolhe entre fetch (dev) e invoke (produção Tauri)        */
/* ------------------------------------------------------------------ */

async function apiFetch<T>(caminho: string, opts?: RequestInit): Promise<T> {
  const resposta = await fetch(`${BASE}${caminho}`, opts);
  if (!resposta.ok) {
    throw new Error(`Erro ${resposta.status} ao buscar ${caminho}`);
  }
  return resposta.json() as Promise<T>;
}

async function apiInvoke<T>(comando: string, args?: Record<string, unknown>): Promise<T> {
  return invoke<T>(comando, args);
}

async function apiCall<T>(comando: string, caminho: string, args?: Record<string, unknown>, opts?: RequestInit): Promise<T> {
  if (IS_DEV) {
    return apiFetch<T>(caminho, opts);
  }
  return apiInvoke<T>(comando, args);
}

/* ------------------------------------------------------------------ */
/* Sistema                                                            */
/* ------------------------------------------------------------------ */

export async function getHealth() {
  return apiCall('system_health', '/health');
}

export async function getMetrics() {
  return apiCall('system_metrics', '/metrics');
}

export async function getProcesses() {
  return apiCall<MetricaProcesso[]>('system_processes', '/processes');
}

/* ------------------------------------------------------------------ */
/* Log de erro do frontend (diagnóstico via backend Tauri)            */
/* ------------------------------------------------------------------ */

export async function logErroFrontend(mensagem: string, stack?: string) {
  if (IS_DEV) {
    console.error(`ERRO FRONTEND: ${mensagem}`, stack ?? '');
    return;
  }
  return apiInvoke('frontend_log', { mensagem, stack });
}

/* ------------------------------------------------------------------ */
/* Histórico                                                          */
/* ------------------------------------------------------------------ */

export async function getHistory(minutos = 60) {
  if (IS_DEV) {
    return apiFetch<HistoryResponse>(`/history?minutos=${minutos}`);
  }
  return apiInvoke<HistoryResponse>('history_get', { minutos });
}

/* ------------------------------------------------------------------ */
/* Alertas                                                            */
/* ------------------------------------------------------------------ */

export async function getAlerts() {
  return apiCall('alerts_get', '/alerts');
}

/* ------------------------------------------------------------------ */
/* Autenticação (sem senha — Enter para entrar)                       */
/* ------------------------------------------------------------------ */

export async function login(_senha?: string) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/nine/auth/login/password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: _senha ?? '' }),
    });
    if (!r.ok) throw new Error(`Login falhou: ${r.status}`);
    return r.json() as Promise<NineLoginResponse>;
  }
  return apiInvoke<NineLoginResponse>('auth_login');
}

/* ------------------------------------------------------------------ */
/* 9Router (via proxy do backend / comandos Tauri)                    */
/* ------------------------------------------------------------------ */

function headersComToken(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}

export async function nineProviders(token: string) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/nine/providers`, {
      headers: headersComToken(token),
    });
    if (!r.ok) throw new Error(`Provedores falhou: ${r.status}`);
    return r.json() as Promise<Provedor[]>;
  }
  return apiInvoke<Provedor[]>('nine_providers', { token });
}

export async function nineProviderUsage(token: string, providerId: string) {
  if (IS_DEV) {
    const r = await fetch(
      `${BASE}/nine/providers/${encodeURIComponent(providerId)}/usage`,
      { headers: headersComToken(token) },
    );
    if (!r.ok) throw new Error(`Uso do provedor falhou: ${r.status}`);
    return r.json() as Promise<ProvedorUso>;
  }
  return apiInvoke<ProvedorUso>('nine_provider_usage', {
    provider_id: providerId,
    token,
  });
}

export async function nineProviderModels(token: string, providerId: string) {
  if (IS_DEV) {
    const r = await fetch(
      `${BASE}/nine/providers/${encodeURIComponent(providerId)}/models`,
      { headers: headersComToken(token) },
    );
    if (!r.ok) throw new Error(`Modelos falhou: ${r.status}`);
    return r.json() as Promise<string[]>;
  }
  return apiInvoke<string[]>('nine_provider_models', {
    provider_id: providerId,
    token,
  });
}

export async function nineUsageSummary(token: string) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/nine/usage/summary`, {
      headers: headersComToken(token),
    });
    if (!r.ok) throw new Error(`Resumo de uso falhou: ${r.status}`);
    return r.json() as Promise<UsoResumo>;
  }
  return apiInvoke<UsoResumo>('nine_usage_summary', { token });
}

export async function nineUsageDaily(token: string) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/nine/usage/daily`, {
      headers: headersComToken(token),
    });
    if (!r.ok) throw new Error(`Uso diário falhou: ${r.status}`);
    return r.json() as Promise<UsoDiario[]>;
  }
  return apiInvoke<UsoDiario[]>('nine_usage_daily', { token });
}

export async function nineUsageModels(token: string) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/nine/usage/models`, {
      headers: headersComToken(token),
    });
    if (!r.ok) throw new Error(`Uso por modelo falhou: ${r.status}`);
    return r.json() as Promise<UsoModelo[]>;
  }
  return apiInvoke<UsoModelo[]>('nine_usage_models', { token });
}

export async function nineSessions(token: string) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/nine/sessions`, {
      headers: headersComToken(token),
    });
    if (!r.ok) throw new Error(`Sessões falhou: ${r.status}`);
    return r.json() as Promise<Sessao[]>;
  }
  return apiInvoke<Sessao[]>('nine_sessions', { token });
}

export async function nineTerminateSession(token: string, sessionId: string) {
  if (IS_DEV) {
    const r = await fetch(
      `${BASE}/nine/sessions/${encodeURIComponent(sessionId)}/terminate`,
      { method: 'POST', headers: headersComToken(token) },
    );
    if (!r.ok) throw new Error(`Encerrar sessão falhou: ${r.status}`);
    return r.json();
  }
  return apiInvoke('nine_terminate_session', {
    session_id: sessionId,
    token,
  });
}

export async function nineLogout(token: string) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/nine/auth/logout`, {
      method: 'POST',
      headers: headersComToken(token),
    });
    if (!r.ok) throw new Error(`Logout falhou: ${r.status}`);
    return r.json();
  }
  return apiInvoke('nine_logout', { token });
}

/* ------------------------------------------------------------------ */
/* Rede                                                               */
/* ------------------------------------------------------------------ */

export async function getRedeServicos() {
  return apiCall<RedeServicosResponse>('rede_servicos', '/rede/servicos');
}

export async function getRedeInterfaces() {
  return apiCall<RedeInterfacesResponse>('rede_interfaces', '/rede/interfaces');
}

/* ------------------------------------------------------------------ */
/* Proxy de saída                                                     */
/* ------------------------------------------------------------------ */

export async function getProxySaida() {
  return apiCall<ProxySaidaResponse>('proxy_saida_estado', '/proxy/saida');
}

export async function ligarProxySaida(confirmar: boolean) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/proxy/saida/ligar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmar }),
    });
    if (!r.ok) throw new Error(`Ligar proxy de saída falhou: ${r.status}`);
    return r.json() as Promise<ProxySaidaResponse>;
  }
  return apiInvoke<ProxySaidaResponse>('proxy_saida_ligar', { confirmar });
}

export async function desligarProxySaida(confirmar: boolean) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/proxy/saida/desligar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmar }),
    });
    if (!r.ok) throw new Error(`Desligar proxy de saída falhou: ${r.status}`);
    return r.json() as Promise<ProxySaidaResponse>;
  }
  return apiInvoke<ProxySaidaResponse>('proxy_saida_desligar', { confirmar });
}

/* ------------------------------------------------------------------ */
/* Backup                                                             */
/* ------------------------------------------------------------------ */

export async function listarBackups() {
  return apiCall<BackupListResponse>('backup_listar', '/backup');
}

export async function criarBackup(senha: string) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/backup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha }),
    });
    if (!r.ok) throw new Error(`Criar backup falhou: ${r.status}`);
    return r.json() as Promise<BackupCriarResponse>;
  }
  return apiInvoke<BackupCriarResponse>('backup_criar', { senha });
}

export async function deletarBackup(arquivo: string) {
  if (IS_DEV) {
    const r = await fetch(`${BASE}/backup/${encodeURIComponent(arquivo)}`, {
      method: 'DELETE',
    });
    if (!r.ok) throw new Error(`Deletar backup falhou: ${r.status}`);
    return r.json() as Promise<BackupDeletarResponse>;
  }
  return apiInvoke<BackupDeletarResponse>('backup_deletar', { arquivo });
}

/* ------------------------------------------------------------------ */
/* Stream de métricas — substitui o SSE por eventos Tauri             */
/* ------------------------------------------------------------------ */

export type MetricaEventHandler = (metricas: Metricas) => void;

export function conectarSSE(onMetrica: MetricaEventHandler): { cancelar: () => void } {
  if (IS_DEV) {
    // No desenvolvimento, mantém o EventSource apontando para o backend externo.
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

    return { cancelar: () => fonte.close() };
  }

  // Em produção (Tauri): ouve o evento "metrics" emitido pelo backend embutido.
  // O listen() retorna uma Promise<Unsubscribe> que resolve de forma assíncrona.
  // Precisamos garantir que o unsubscribe seja chamado mesmo se cancelar() for
  // invocado antes da promise resolver (caso comum ao navegar entre telas).
  let cancelado = false;
  let unsubscribe: (() => void) | null = null;
  let listenResolvido = false;

  const listenPromise = listen('metrics', (evento) => {
    if (cancelado) return;
    try {
      const metricas: Metricas = JSON.parse(evento.payload as string);
      onMetrica(metricas);
    } catch (e) {
      console.error('Erro ao processar evento Tauri metrics:', e);
    }
  });

  // Quando o listen resolver, capturamos o unsubscribe ou cancelamos imediatamente.
  listenPromise.then((u) => {
    listenResolvido = true;
    if (cancelado) {
      // Já foi cancelado antes de resolver: desfaz a inscrição agora.
      u();
    } else {
      unsubscribe = u;
    }
  });

  return {
    cancelar: () => {
      cancelado = true;
      if (listenResolvido && unsubscribe) {
        unsubscribe();
      }
      // Se ainda não resolveu, o .then() acima chamará u() ao resolver
      // (como cancelado=true, ele fará o unsubscribe).
    }
  };
}
