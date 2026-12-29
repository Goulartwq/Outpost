const BASE = '/api';

export async function getHealth() {
  const resposta = await fetch(`${BASE}/health`);
  if (!resposta.ok) {
    throw new Error(`Erro ${resposta.status} ao buscar /api/health`);
  }
  return resposta.json();
}
