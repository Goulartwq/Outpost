import { useEffect, useState, useCallback, useMemo } from 'react';
import { getProcesses, conectarSSE, getHistory, getAlerts } from '../api';
import {
  Metricas,
  MetricaProcesso,
  InterfaceRede,
  MetricaDisco,
  AlertaResposta,
} from '../tipos';
import React, { lazy, Suspense } from 'react';

/** Formata bytes em KiB, MiB, GiB (apenas na interface). */
function formatarBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const tamanhos = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const valor = parseFloat((bytes / Math.pow(k, i)).toFixed(2));
  return `${valor} ${tamanhos[i]}`;
}

/** Número máximo de amostras para o histórico. */
const MAX_AMOSTRAS = 150;

type Ordenacao = 'cpu' | 'ram';

// Gráfico carregado dinamicamente (React.lazy) — só abre quando o usuário entra em Meu PC.
const GraficoCpuRam = lazy(() => import('../componentes/GraficoCpuRam'));

export default function MeuPc() {
  const [metricas, setMetricas] = useState<Metricas | null>(null);
  const [processos, setProcessos] = useState<MetricaProcesso[]>([]);
  const [termoBusca, setTermoBusca] = useState('');
  const [ordenacao, setOrdenacao] = useState<Ordenacao>('cpu');
  const [direcao, setDirecao] = useState<'asc' | 'desc'>('desc');
  const [erro, setErro] = useState<string | null>(null);
  const [alertas, setAlertas] = useState<AlertaResposta[]>([]);
  const [historico, setHistorico] = useState<any[]>([]);
  const fonteRef = React.useRef<EventSource | null>(null);
  const historicoRef = React.useRef<Array<{ cpu: number; ram: number; tempo: string }>>(
    []
  );

  // Atualiza a lista de processos sob demanda.
  const carregarProcessos = useCallback(async () => {
    try {
      const lista = await getProcesses();
      setProcessos(lista);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar processos');
    }
  }, []);

  useEffect(() => {
    carregarProcessos();
  }, [carregarProcessos]);

  // Carrega histórico (últimos 60 minutos) e alertas ao montar.
  useEffect(() => {
    let cancelado = false;
    async function carregarDados() {
      try {
        const h = await getHistory(60);
        if (!cancelado) {
          setHistorico(h.amostras);
        }
      } catch (e) {
        console.error('Erro ao carregar histórico:', e);
      }
      try {
        const a = await getAlerts();
        if (!cancelado) {
          setAlertas(a.ativos);
        }
      } catch (e) {
        console.error('Erro ao carregar alertas:', e);
      }
    }
    carregarDados();
    return () => {
      cancelado = true;
    };
  }, []);

  // Conecta ao SSE para receber métricas em tempo real.
  useEffect(() => {
    let cancelado = false;

    const fonte = conectarSSE((m: Metricas) => {
      if (!cancelado) {
        setMetricas(m);
        setErro(null);

        // Acumula histórico para o gráfico.
        const ramPct = m.ram.total > 0 ? (m.ram.usado / m.ram.total) * 100 : 0;
        const ponto = {
          cpu: m.cpu.total,
          ram: ramPct,
          tempo: m.coletado_em,
        };
        historicoRef.current = [...historicoRef.current, ponto].slice(-MAX_AMOSTRAS);
      }
    });
    fonteRef.current = fonte;

    return () => {
      cancelado = true;
      if (fonteRef.current) {
        fonteRef.current.close();
      }
    };
  }, []);

  const reconectar = useCallback(() => {
    const fonte = conectarSSE((m: Metricas) => {
      setMetricas(m);
      setErro(null);
      const ramPct = m.ram.total > 0 ? (m.ram.usado / m.ram.total) * 100 : 0;
      const ponto = {
        cpu: m.cpu.total,
        ram: ramPct,
        tempo: m.coletado_em,
      };
      historicoRef.current = [...historicoRef.current, ponto].slice(-MAX_AMOSTRAS);
    });
    fonteRef.current = fonte;
  }, []);

  /** Filtra processos pelo termo de busca. */
  const processosFiltrados = useMemo(() => {
    const termo = termoBusca.toLowerCase();
    return processos.filter(
      (p) =>
        p.nome.toLowerCase().includes(termo) ||
        p.usuario.toLowerCase().includes(termo)
    );
  }, [processos, termoBusca]);

  /** Ordena processos. */
  const processosOrdenados = useMemo(() => {
    const ordenado = [...processosFiltrados].sort((a, b) => {
      let cmp: number;
      if (ordenacao === 'cpu') cmp = b.cpu - a.cpu;
      else cmp = b.ram - a.ram;
      return direcao === 'asc' ? -cmp : cmp;
    });
    return ordenado;
  }, [processosFiltrados, ordenacao, direcao]);

  return (
    <main className="tela-meupc">
      <h1>Meu PC</h1>
      <p className="subtitulo">Uso detalhado do sistema</p>

      <section className="cartao conexao">
        <h2>Conexão</h2>
        {metricas ? (
          <>
            <p className="status conectado">Recebendo dados em tempo real</p>
            <p className="ultima-leitura">
              Última leitura: {new Date(metricas.coletado_em).toLocaleString('pt-BR')}
            </p>
            <button className="botao" onClick={reconectar}>
              Reconectar
            </button>
          </>
        ) : (
          <>
            <p className="status desconectado">Aguardando dados...</p>
            {erro && <p className="erro">{erro}</p>}
            <button className="botao" onClick={reconectar}>
              Reconectar
            </button>
          </>
        )}
      </section>

      {/* Cartões de métrica */}
      {metricas && (
        <section className="grade-metricas">
          <section className="cartao metrica cpu">
            <h2>CPU</h2>
            <div className="valor-grande">{metricas.cpu.total.toFixed(1)}%</div>
            <div className="detalhe">
              Carga média:{' '}
              {metricas.carga.map((c) => c.toFixed(2)).join(', ')}
            </div>
            <div className="nucleos">
              {metricas.cpu.nucleos.map((uso, i) => (
                <div key={i} className="nucleo">
                  <span className="rotulo-nucleo">Núcleo {i}</span>
                  <span className="uso-nucleo">{uso.toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </section>

          <section className="cartao metrica ram">
            <h2>RAM</h2>
            <div className="valor-grande">
              {formatarBytes(metricas.ram.usado)} /{' '}
              {formatarBytes(metricas.ram.total)}
            </div>
            <div className="detalhe">
              {((metricas.ram.usado / metricas.ram.total) * 100).toFixed(1)}% em uso
            </div>
          </section>

          <section className="cartao metrica swap">
            <h2>Swap</h2>
            <div className="valor-grande">
              {formatarBytes(metricas.swap.usado)} /{' '}
              {formatarBytes(metricas.swap.total)}
            </div>
            <div className="detalhe">
              {((metricas.swap.usado / metricas.swap.total) * 100).toFixed(1)}% em uso
            </div>
          </section>

          {/* Temperaturas */}
          {metricas.temperaturas && (
            <section className="cartao metrica temp">
              <h2>Temperaturas</h2>
              {metricas.temperaturas.length > 0 ? (
                <div className="detalhe">
                  Máxima: {metricas.temperaturas.reduce((a, b) => Math.max(a, b)).toFixed(1)} °C
                </div>
              ) : (
                <p className="vazio">Sem sensores de temperatura disponíveis</p>
              )}
            </section>
          )}
        </section>
      )}

      {/* Histórico / Gráfico (carregado via React.lazy) */}
      <section className="cartao">
        <h2>Histórico (últimos 60 minutos)</h2>
        <Suspense fallback={<p className="vazio">Carregando gráfico...</p>}>
          <GraficoCpuRam amostras={historico} />
        </Suspense>
      </section>

      {/* Rede */}
      {metricas && metricas.rede.length > 0 && (
        <section className="cartao">
          <h2>Rede</h2>
          <div className="grade-metricas">
            {metricas.rede.map((iface: InterfaceRede) => (
              <section key={iface.nome} className="cartao metrica rede">
                <h3>{iface.nome}</h3>
                <div className="detalhe">
                  ↓ {formatarBytes(iface.rx_bps)}/s &nbsp;|&nbsp; ↑{' '}
                  {formatarBytes(iface.tx_bps)}/s
                </div>
              </section>
            ))}
          </div>
        </section>
      )}

      {/* Discos */}
      {metricas && metricas.discos.length > 0 && (
        <section className="cartao">
          <h2>Discos</h2>
          <div className="grade-metricas">
            {metricas.discos.map((d: MetricaDisco) => {
              const pct = d.total > 0 ? (d.usado / d.total) * 100 : 0;
              return (
                <section key={d.montagem} className="cartao metrica disco">
                  <h3>{d.montagem}</h3>
                  <div className="valor-grande">{pct.toFixed(1)}%</div>
                  <div className="detalhe">
                    {formatarBytes(d.usado)} / {formatarBytes(d.total)}
                  </div>
                </section>
              );
            })}
          </div>
        </section>
      )}

      {/* Alertas ativos */}
      {alertas.length > 0 && (
        <section className="cartao alertas">
          <h2>Alertas Ativos</h2>
          <ul className="lista-alertas">
            {alertas.map((a) => (
              <li key={a.id} className="alerta-item">
                <strong>{a.tipo}</strong> ({a.alvo}): {a.valor.toFixed(1)} — desde{' '}
                {new Date(a.inicio * 1000).toLocaleString('pt-BR')}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Processos */}
      <section className="cartao">
        <div className="cabecale-processo">
          <h2>Processos</h2>
          <div className="busca-ordenacao">
            <input
              type="text"
              placeholder="Buscar processo ou usuário..."
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              className="input-busca"
            />
            <div className="ordenacao">
              <button
                className={`btn-ordem ${ordenacao === 'cpu' && direcao === 'desc' ? 'ativo' : ''}`}
                onClick={() => {
                  if (ordenacao === 'cpu') setDirecao(direcao === 'desc' ? 'asc' : 'desc');
                  else { setOrdenacao('cpu'); setDirecao('desc'); }
                }}
              >
                CPU {ordenacao === 'cpu' ? (direcao === 'desc' ? '▼' : '▲') : ''}
              </button>
              <button
                className={`btn-ordem ${ordenacao === 'ram' && direcao === 'desc' ? 'ativo' : ''}`}
                onClick={() => {
                  if (ordenacao === 'ram') setDirecao(direcao === 'desc' ? 'asc' : 'desc');
                  else { setOrdenacao('ram'); setDirecao('desc'); }
                }}
              >
                RAM {ordenacao === 'ram' ? (direcao === 'desc' ? '▼' : '▲') : ''}
              </button>
            </div>
            <button className="botao" onClick={carregarProcessos}>
              Atualizar
            </button>
          </div>
        </div>
        <table className="tabela-processos">
          <thead>
            <tr>
              <th>PID</th>
              <th>Nome</th>
              <th>Usuário</th>
              <th>Estado</th>
              <th>CPU</th>
              <th>RAM</th>
            </tr>
          </thead>
          <tbody>
            {processosOrdenados.slice(0, 50).map((p) => (
              <tr key={p.pid}>
                <td>{p.pid}</td>
                <td>{p.nome}</td>
                <td>{p.usuario}</td>
                <td>{p.estado}</td>
                <td>{p.cpu.toFixed(1)}%</td>
                <td>{formatarBytes(p.ram)}</td>
              </tr>
            ))}
            {processosOrdenados.length === 0 && (
              <tr>
                <td colSpan={6} className="vazio">Nenhum processo encontrado</td>
              </tr>
            )}
            {processosOrdenados.length > 50 && (
              <tr>
                <td colSpan={6} className="vazio">
                  Mostrando os 50 primeiros de {processosOrdenados.length} processos
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </main>
  );
}
