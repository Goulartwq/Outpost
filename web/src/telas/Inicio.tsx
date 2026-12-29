import { useEffect, useState } from 'react';
import { getHealth } from '../api.ts';
import { HealthResponse } from '../tipos.ts';

type EstadoConexao = 'conectando' | 'conectado' | 'desconectado' | 'erro';

export default function Inicio() {
  const [conexao, setConexao] = useState<EstadoConexao>('conectando');
  const [dados, setDados] = useState<HealthResponse | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;

    async function carregar() {
      try {
        setConexao('conectando');
        const resposta = await getHealth();
        if (!cancelado) {
          setDados(resposta);
          setConexao('conectado');
          setErro(null);
        }
      } catch (e) {
        if (!cancelado) {
          setConexao('erro');
          setErro(e instanceof Error ? e.message : 'Erro desconhecido');
        }
      }
    }

    carregar();
    return () => {
      cancelado = true;
    };
  }, []);

  return (
    <main className="tela-inicio">
      <h1>Polaris</h1>
      <p className="subtitulo">Monitor do PC — somente leitura</p>

      <section className="cartao conexao">
        <h2>Conexão</h2>
        <p className={`status ${conexao}`}>{conexao}</p>
        {erro && <p className="erro">{erro}</p>}
      </section>

      {dados && (
        <section className="cartao saude">
          <h2>Estado do servidor</h2>
          <dl>
            <dt>Versão</dt>
            <dd>{dados.versao}</dd>
            <dt>Tempo ligado</dt>
            <dd>{dados.tempo_ligado_segundos} segundos</dd>
            <dt>Última coleta</dt>
            <dd>{dados.ultima_coleta ?? '—'}</dd>
          </dl>
        </section>
      )}

      {!dados && conexao !== 'erro' && (
        <section className="cartao vazio">
          <p>Aguardando dados do servidor...</p>
        </section>
      )}
    </main>
  );
}
