import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Monitor,
  HardDrive,
  Network,
  Cpu,
  Terminal,
  RefreshCw,
} from 'lucide-react';
import {
  Card,
  MetricCard,
  SectionHeader,
  StatusBadge,
  Button,
  Input,
  Table,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../componentes/ui';
import { getHealth, getMetrics, getProcesses } from '../api';
import type { Metricas, MetricaProcesso, MetricaDisco, InterfaceRede } from '../tipos';

type AbaMeuPC = 'resumo' | 'desempenho' | 'armazenamento' | 'rede' | 'processos';

const LABELS_ABA: Record<AbaMeuPC, string> = {
  resumo: 'Resumo',
  desempenho: 'Desempenho',
  armazenamento: 'Armazenamento',
  rede: 'Rede',
  processos: 'Processos',
};

export default function MeuPc() {
  const [metricas, setMetricas] = useState<Metricas | null>(null);
  const [processos, setProcessos] = useState<MetricaProcesso[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<AbaMeuPC>('resumo');
  const [termoBusca, setTermoBusca] = useState('');
  const [ordenacao, setOrdenacao] = useState<'cpu' | 'ram' | 'pid'>('cpu');
  const [direcao, setDirecao] = useState<'asc' | 'desc'>('desc');

  const carregarTudo = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [m, p] = await Promise.all([getMetrics(), getProcesses()]);
      setMetricas(m);
      setProcessos(p);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar dados do sistema');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarTudo();
    // Recarrega a cada 2 segundos (conforme spec seção 7)
    const timer = setInterval(carregarTudo, 2000);
    return () => clearInterval(timer);
  }, [carregarTudo]);

  const ramPct = metricas?.ram.total
    ? (metricas.ram.usado / metricas.ram.total) * 100
    : 0;
  const swapPct = metricas?.swap.total
    ? (metricas.swap.usado / metricas.swap.total) * 100
    : 0;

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
    <div className="tela-meupc">
      <SectionHeader
        titulo="Meu PC"
        descricao="Métricas de CPU, RAM, disco, rede e processos do computador"
        acoes={
          <Button
            variante="default"
            onClick={carregarTudo}
            icone={<RefreshCw size={16} />}
          >
            Atualizar
          </Button>
        }
      />

      {carregando ? (
        <LoadingState mensagem="Carregando métricas do sistema..." />
      ) : erro ? (
        <ErrorState
          mensagem="Não foi possível carregar as métricas"
          detalhe={erro}
          onTentarNovamente={carregarTudo}
        />
      ) : (
        <>
          {/* Abas */}
          <div className="abas-meupc">
            {['resumo', 'desempenho', 'armazenamento', 'rede', 'processos'].map(
              (aba) => (
                <button
                  key={aba}
                  className={`botao-aba-meupc ${abaAtiva === aba ? 'ativa' : ''}`}
                  onClick={() => setAbaAtiva(aba as AbaMeuPC)}
                >
                  {LABELS_ABA[aba as AbaMeuPC]}
                </button>
              )
            )}
          </div>

          {/* Resumo */}
          {abaAtiva === 'resumo' && metricas && (
            <div className="grade-resumo">
              <MetricCard
                rotulo="CPU"
                valor={`${metricas.cpu.total.toFixed(1)}%`}
                detalhe={`${metricas.cpu.nucleos.length} núcleos`}
                icone={<Cpu size={20} />}
              />
              <MetricCard
                rotulo="RAM"
                valor={`${formatarBytes(metricas.ram.usado)} / ${formatarBytes(metricas.ram.total)}`}
                detalhe={`${ramPct.toFixed(1)}% em uso`}
                icone={<HardDrive size={20} />}
              />
              <MetricCard
                rotulo="Swap"
                valor={`${formatarBytes(metricas.swap.usado)} / ${formatarBytes(metricas.swap.total)}`}
                detalhe={`${swapPct.toFixed(1)}% em uso`}
                icone={<HardDrive size={20} />}
              />
              <MetricCard
                rotulo="Temperatura máxima"
                valor={
                  metricas.temperaturas
                    ? `${Math.max(...metricas.temperaturas).toFixed(1)} °C`
                    : 'Indisponível'
                }
                icone={<Terminal size={20} />}
              />
            </div>
          )}

          {/* Desempenho */}
          {abaAtiva === 'desempenho' && metricas && (
            <div className="grade-desempenho">
              <Card classe="card-detalhe">
                <div className="cabecalho-detalhe">
                  <h3 className="titulo-detalhe">CPU</h3>
                  <span className="valor-detalhe">
                    {metricas.cpu.total.toFixed(1)}%
                  </span>
                </div>
                <div className="nucleos-grid">
                  {metricas.cpu.nucleos.map((uso, i) => (
                    <div key={i} className="nucleo-item">
                      <span className="rotulo-nucleo">Núcleo {i}</span>
                      <span className="uso-nucleo">{uso.toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
                <div className="carga-media">
                  <span className="rotulo-carga">Carga média:</span>
                  <span className="valor-carga">
                    {metricas.carga.map((c) => c.toFixed(2)).join(', ')}
                  </span>
                </div>
              </Card>

              <Card classe="card-detalhe">
                <div className="cabecalho-detalhe">
                  <h3 className="titulo-detalhe">RAM</h3>
                  <span className="valor-detalhe">{ramPct.toFixed(1)}%</span>
                </div>
                <div className="info-memoria">
                  <div className="linha-memoria">
                    <span className="rotulo-mem">Usada</span>
                    <span className="valor-mem">
                      {formatarBytes(metricas.ram.usado)}
                    </span>
                  </div>
                  <div className="linha-memoria">
                    <span className="rotulo-mem">Total</span>
                    <span className="valor-mem">
                      {formatarBytes(metricas.ram.total)}
                    </span>
                  </div>
                  <div className="linha-memoria">
                    <span className="rotulo-mem">Swap usada</span>
                    <span className="valor-mem">
                      {formatarBytes(metricas.swap.usado)}
                    </span>
                  </div>
                  <div className="linha-memoria">
                    <span className="rotulo-mem">Swap total</span>
                    <span className="valor-mem">
                      {formatarBytes(metricas.swap.total)}
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {/* Armazenamento */}
          {abaAtiva === 'armazenamento' && metricas && (
            <div className="grade-armazenamento">
              {metricas.discos.length > 0 ? (
                <Table
                  colunas={[
                    { chave: 'montagem', rotulo: 'Montagem', largura: '200px' },
                    { chave: 'uso', rotulo: 'Uso', largura: '120px' },
                    { chave: 'detalhe', rotulo: 'Usado / Total', largura: '200px' },
                  ]}
                  linhas={metricas.discos.map((d) => {
                    const pct = d.total > 0 ? (d.usado / d.total) * 100 : 0;
                    return {
                      id: d.montagem,
                      celulas: {
                        montagem: d.montagem,
                        uso: (
                          <StatusBadge
                            variante={pct > 90 ? 'error' : pct > 75 ? 'warn' : 'ok'}
                            rotulo={`${pct.toFixed(1)}%`}
                          />
                        ),
                        detalhe: `${formatarBytes(d.usado)} / ${formatarBytes(d.total)}`,
                      },
                    };
                  })}
                />
              ) : (
                <EmptyState
                  mensagem="Nenhum disco detectado"
                  icone={<HardDrive size={24} />}
                />
              )}
            </div>
          )}

          {/* Rede */}
          {abaAtiva === 'rede' && metricas && (
            <div className="grade-rede">
              {metricas.rede.length > 0 ? (
                <Table
                  colunas={[
                    { chave: 'interface', rotulo: 'Interface', largura: '150px' },
                    { chave: 'ip', rotulo: 'IP', largura: '150px' },
                    { chave: 'rx', rotulo: 'Recebendo', largura: '150px' },
                    { chave: 'tx', rotulo: 'Enviando', largura: '150px' },
                  ]}
                  linhas={metricas.rede.map((iface) => ({
                    id: iface.nome,
                    celulas: {
                      interface: iface.nome,
                      ip: iface.ip ?? '—',
                      rx: `${formatarBytes(iface.rx_bps)}/s`,
                      tx: `${formatarBytes(iface.tx_bps)}/s`,
                    },
                  }))}
                />
              ) : (
                <EmptyState
                  mensagem="Nenhuma interface de rede detectada"
                  icone={<Network size={24} />}
                />
              )}
            </div>
          )}

          {/* Processos */}
          {abaAtiva === 'processos' && (
            <div className="grade-processos">
              <div className="cabecalho-processos">
                <Input
                  id="busca-processos"
                  label="Buscar processo"
                  placeholder="Nome ou usuário..."
                  valor={termoBusca}
                  onChange={setTermoBusca}
                  icone={<Terminal size={16} />}
                />
                <div className="ordenacao-processos">
                  <button
                    className={`btn-ordem ${
                      ordenacao === 'cpu' && direcao === 'desc' ? 'ativa' : ''
                    }`}
                    onClick={() => {
                      if (ordenacao === 'cpu') setDirecao(direcao === 'desc' ? 'asc' : 'desc');
                      else { setOrdenacao('cpu'); setDirecao('desc'); }
                    }}
                  >
                    CPU {ordenacao === 'cpu' ? (direcao === 'desc' ? '▼' : '▲') : ''}
                  </button>
                  <button
                    className={`btn-ordem ${
                      ordenacao === 'ram' && direcao === 'desc' ? 'ativa' : ''
                    }`}
                    onClick={() => {
                      if (ordenacao === 'ram') setDirecao(direcao === 'desc' ? 'asc' : 'desc');
                      else { setOrdenacao('ram'); setDirecao('desc'); }
                    }}
                  >
                    RAM {ordenacao === 'ram' ? (direcao === 'desc' ? '▼' : '▲') : ''}
                  </button>
                  <button
                    className={`btn-ordem ${
                      ordenacao === 'pid' && direcao === 'desc' ? 'ativa' : ''
                    }`}
                    onClick={() => {
                      if (ordenacao === 'pid') setDirecao(direcao === 'desc' ? 'asc' : 'desc');
                      else { setOrdenacao('pid'); setDirecao('desc'); }
                    }}
                  >
                    PID {ordenacao === 'pid' ? (direcao === 'desc' ? '▼' : '▲') : ''}
                  </button>
                </div>
              </div>
              {processos.length === 0 ? (
                <EmptyState
                  mensagem="Nenhum processo encontrado"
                  icone={<Terminal size={24} />}
                />
              ) : (
                <Table
                  colunas={[
                    { chave: 'pid', rotulo: 'PID', largura: '80px' },
                    { chave: 'nome', rotulo: 'Nome', largura: '200px' },
                    { chave: 'usuario', rotulo: 'Usuário', largura: '120px' },
                    { chave: 'estado', rotulo: 'Estado', largura: '100px' },
                    { chave: 'cpu', rotulo: 'CPU%', largura: '80px' },
                    { chave: 'ram', rotulo: 'RAM', largura: '120px' },
                  ]}
                  linhas={processosOrdenados.slice(0, 50).map((p) => ({
                    id: p.pid,
                    celulas: {
                      pid: p.pid,
                      nome: p.nome,
                      usuario: p.usuario,
                      estado: p.estado,
                      cpu: `${p.cpu.toFixed(1)}`,
                      ram: formatarBytes(p.ram),
                    },
                  }))}
                />
              )}
              {processos.length > 50 && (
                <p className="texto-limite">
                  Mostrando os 50 primeiros de {processos.length} processos
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Formata bytes em KiB, MiB, GiB (apenas na interface). */
function formatarBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const tamanhos = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const valor = parseFloat((bytes / Math.pow(k, i)).toFixed(2));
  return `${valor} ${tamanhos[i]}`;
}
