import { useEffect, useState, useCallback, useMemo } from 'react';
import { conectarSSE } from '../api';
import {
  Metricas,
  MetricaProcesso,
  InterfaceRede,
} from '../tipos';
import React from 'react';

/** Formata bytes em KiB, MiB, GiB (apenas na interface). */
function formatarBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const tamanhos = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const valor = parseFloat((bytes / Math.pow(k, i)).toFixed(2));
  return `${valor} ${tamanhos[i]}`;
}

/** Formata um número com uma casa decimal. */
function formatarPct(valor: number): string {
  return valor.toFixed(1);
}

/** Número máximo de pontos para gráficos ao vivo. */
const MAX_PONTOS = 60;

/** Gráfico ao vivo simples (sem Recharts, para manter leveza). */
function GraficoAoVivo({
  pontos,
  label,
  cor,
  maximo,
}: {
  pontos: number[];
  label: string;
  cor: string;
  maximo?: number;
}) {
  const max = maximo ?? Math.max(...pontos, 100);
  const largura = 300;
  const altura = 120;

  return (
    <section className="cartao metrica">
      <h2>{label}</h2>
      <div style={{ position: 'relative', width: largura, height: altura }}>
        <svg
          width={largura}
          height={altura}
          style={{ display: 'block', background: 'transparent' }}
        >
          {/* Linhas de referência */}
          <line
            x1={0}
            y1={altura / 2}
            x2={largura}
            y2={altura / 2}
            stroke="#3b3e44"
            strokeWidth={1}
          />
          <line
            x1={0}
            y1={altura / 4}
            x2={largura}
            y2={altura / 4}
            stroke="#3b3e44"
            strokeWidth={1}
            strokeDasharray="2 2"
          />

          {/* Linha do gráfico */}
          <polyline
            points={pontos
              .map((p, i) => {
                const x = (i / Math.max(pontos.length - 1, 1)) * largura;
                const y = altura - (p / max) * altura;
                return `${x},${y}`;
              })
              .join(' ')}
            fill="none"
            stroke={cor}
            strokeWidth={2}
          />
        </svg>
        <div className="valor-atual">
          {formatarPct(pontos[pontos.length - 1] ?? 0)}%
        </div>
      </div>
    </section>
  );
}

/** Tabela de processos no estilo htop (linhas compactas, fonte monoespaçada). */
function TabelaProcessosHtop({
  processos,
  termoBusca,
  setTermoBusca,
  ordenacao,
  setOrdenacao,
  direcao,
  setDirecao,
}: {
  processos: MetricaProcesso[];
  termoBusca: string;
  setTermoBusca: (v: string) => void;
  ordenacao: 'cpu' | 'ram' | 'pid';
  setOrdenacao: (v: 'cpu' | 'ram' | 'pid') => void;
  direcao: 'asc' | 'desc';
  setDirecao: (v: 'asc' | 'desc') => void;
}) {
  const processosFiltrados = useMemo(() => {
    const termo = termoBusca.toLowerCase();
    return processos.filter(
      (p) =>
        p.nome.toLowerCase().includes(termo) ||
        p.usuario.toLowerCase().includes(termo)
    );
  }, [processos, termoBusca]);

  const processosOrdenados = useMemo(() => {
    const ordenado = [...processosFiltrados].sort((a, b) => {
      let cmp: number;
      if (ordenacao === 'cpu') cmp = b.cpu - a.cpu;
      else if (ordenacao === 'ram') cmp = b.ram - a.ram;
      else cmp = b.pid - a.pid;
      return direcao === 'asc' ? -cmp : cmp;
    });
    return ordenado;
  }, [processosFiltrados, ordenacao, direcao]);

  return (
    <section className="cartao">
      <div className="cabecale-processo">
        <h2>Processos (htop)</h2>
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
            <button
              className={`btn-ordem ${ordenacao === 'pid' && direcao === 'desc' ? 'ativo' : ''}`}
              onClick={() => {
                if (ordenacao === 'pid') setDirecao(direcao === 'desc' ? 'asc' : 'desc');
                else { setOrdenacao('pid'); setDirecao('desc'); }
              }}
            >
              PID {ordenacao === 'pid' ? (direcao === 'desc' ? '▼' : '▲') : ''}
            </button>
          </div>
        </div>
      </div>
      <table className="tabela-htop">
        <thead>
          <tr>
            <th>PID</th>
            <th>Usuário</th>
            <th>Estado</th>
            <th>CPU%</th>
            <th>RAM</th>
            <th>Nome</th>
          </tr>
        </thead>
        <tbody>
          {processosOrdenados.slice(0, 100).map((p) => (
            <tr key={p.pid} className="linha-processo">
              <td>{p.pid}</td>
              <td>{p.usuario}</td>
              <td>{p.estado}</td>
              <td>{p.cpu.toFixed(1)}</td>
              <td>{formatarBytes(p.ram)}</td>
              <td>{p.nome}</td>
            </tr>
          ))}
          {processosOrdenados.length === 0 && (
            <tr>
              <td colSpan={6} className="vazio">Nenhum processo encontrado</td>
            </tr>
          )}
          {processosOrdenados.length > 100 && (
            <tr>
              <td colSpan={6} className="vazio">
                Mostrando os 100 primeiros de {processosOrdenados.length} processos
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

export default function Sistema() {
  const [metricas, setMetricas] = useState<Metricas | null>(null);
  const [processos, setProcessos] = useState<MetricaProcesso[]>([]);
  const [aba, setAba] = useState<'desempenho' | 'processos'>('desempenho');
  const [termoBusca, setTermoBusca] = useState('');
  const [ordenacao, setOrdenacao] = useState<'cpu' | 'ram' | 'pid'>('cpu');
  const [direcao, setDirecao] = useState<'asc' | 'desc'>('desc');
  const [erro, setErro] = useState<string | null>(null);
  const fonteRef = React.useRef<EventSource | null>(null);

  // Histórico de pontos para gráficos ao vivo (últimos 60 pontos = ~2 min a cada 2s)
  const historicoCpuRef = React.useRef<number[]>([]);
  const historicoRamRef = React.useRef<number[]>([]);
  const historicoSwapRef = React.useRef<number[]>([]);

  // Carrega processos iniciais
  const carregarProcessos = useCallback(async () => {
    try {
      const resposta = await fetch('/api/processes');
      if (!resposta.ok) throw new Error(`Erro ${resposta.status}`);
      const lista: MetricaProcesso[] = await resposta.json();
      setProcessos(lista);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar processos');
    }
  }, []);

  useEffect(() => {
    carregarProcessos();
  }, [carregarProcessos]);

  // Conecta ao SSE para métricas em tempo real
  useEffect(() => {
    let cancelado = false;

    const fonte = conectarSSE((m: Metricas) => {
      if (!cancelado) {
        setMetricas(m);
        setErro(null);

        // Acumula pontos para gráficos ao vivo
        const ramPct = m.ram.total > 0 ? (m.ram.usado / m.ram.total) * 100 : 0;
        const swapPct = m.swap.total > 0 ? (m.swap.usado / m.swap.total) * 100 : 0;

        historicoCpuRef.current = [...historicoCpuRef.current, m.cpu.total].slice(-MAX_PONTOS);
        historicoRamRef.current = [...historicoRamRef.current, ramPct].slice(-MAX_PONTOS);
        historicoSwapRef.current = [...historicoSwapRef.current, swapPct].slice(-MAX_PONTOS);

        // Atualiza processos periodicamente (a cada ~10 ciclos de SSE = ~20s)
        if (historicoCpuRef.current.length % 10 === 0) {
          carregarProcessos();
        }
      }
    });
    fonteRef.current = fonte;

    return () => {
      cancelado = true;
      if (fonteRef.current) {
        fonteRef.current.close();
      }
    };
  }, [carregarProcessos]);

  const reconectar = useCallback(() => {
    const fonte = conectarSSE((m: Metricas) => {
      setMetricas(m);
      setErro(null);
    });
    fonteRef.current = fonte;
  }, []);

  const ramPct = metricas?.ram.total
    ? (metricas.ram.usado / metricas.ram.total) * 100
    : 0;
  const swapPct = metricas?.swap.total
    ? (metricas.swap.usado / metricas.swap.total) * 100
    : 0;

  return (
    <main className="tela-sistema">
      <h1>Sistema</h1>
      <p className="subtitulo">Desempenho e processos em tempo real</p>

      {/* Seleção de aba */}
      <section className="abas">
        <button
          className={`botao-aba ${aba === 'desempenho' ? 'ativa' : ''}`}
          onClick={() => setAba('desempenho')}
        >
          Desempenho
        </button>
        <button
          className={`botao-aba ${aba === 'processos' ? 'ativa' : ''}`}
          onClick={() => setAba('processos')}
        >
          Processos
        </button>
      </section>

      {/* Conexão SSE */}
      <section className="cartao conexao">
        <h2>Conexão</h2>
        {metricas ? (
          <>
            <p className="status conectado">Recebendo dados em tempo real</p>
            <p className="ultima-leitura">
              Última leitura:{' '}
              {new Date(metricas.coletado_em).toLocaleString('pt-BR')}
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

      {aba === 'desempenho' && (
        <>
          {/* Gráficos ao vivo */}
          <section className="grade-graficos">
            <GraficoAoVivo
              pontos={historicoCpuRef.current}
              label="CPU"
              cor="#e6e7e9"
              maximo={100}
            />
            <GraficoAoVivo
              pontos={historicoRamRef.current}
              label="RAM"
              cor="#10b981"
              maximo={100}
            />
            <GraficoAoVivo
              pontos={historicoSwapRef.current}
              label="Swap"
              cor="#f59e0b"
              maximo={100}
            />
          </section>

          {/* Cartões de métrica detalhados */}
          {metricas && (
            <section className="grade-metricas">
              <section className="cartao metrica cpu">
                <h2>CPU</h2>
                <div className="valor-grande">{formatarPct(metricas.cpu.total)}%</div>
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
                <div className="valor-grande">{formatarPct(ramPct)}%</div>
                <div className="detalhe">
                  {formatarBytes(metricas.ram.usado)} /{' '}
                  {formatarBytes(metricas.ram.total)}
                </div>
              </section>

              <section className="cartao metrica swap">
                <h2>Swap</h2>
                <div className="valor-grande">{formatarPct(swapPct)}%</div>
                <div className="detalhe">
                  {formatarBytes(metricas.swap.usado)} /{' '}
                  {formatarBytes(metricas.swap.total)}
                </div>
              </section>

              {metricas.temperaturas && (
                <section className="cartao metrica temp">
                  <h2>Temperaturas</h2>
                  {metricas.temperaturas.length > 0 ? (
                    <div className="detalhe">
                      Máxima:{' '}
                      {metricas.temperaturas.reduce((a, b) => Math.max(a, b)).toFixed(1)}
                      °C
                    </div>
                  ) : (
                    <p className="vazio">Sem sensores de temperatura disponíveis</p>
                  )}
                </section>
              )}

              {metricas.rede.length > 0 && (
                <section className="cartao metrica rede">
                  <h2>Rede</h2>
                  <div className="detalhe">
                    {metricas.rede
                      .map(
                        (iface: InterfaceRede) =>
                          `${iface.nome}: ↓ ${formatarBytes(iface.rx_bps)}/s ↑ ${formatarBytes(iface.tx_bps)}/s`
                      )
                      .join('  |  ')}
                  </div>
                </section>
              )}
            </section>
          )}
        </>
      )}

      {aba === 'processos' && (
        <TabelaProcessosHtop
          processos={processos}
          termoBusca={termoBusca}
          setTermoBusca={setTermoBusca}
          ordenacao={ordenacao}
          setOrdenacao={setOrdenacao}
          direcao={direcao}
          setDirecao={setDirecao}
        />
      )}
    </main>
  );
}
