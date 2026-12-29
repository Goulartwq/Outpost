import { useEffect, useState, useCallback } from 'react';
import {
  Server,
  AlertTriangle,
  Activity,
  Cpu,
  HardDrive,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import {
  Card,
  MetricCard,
  SectionHeader,
  StatusBadge,
  Button,
  Table,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../componentes/ui';
import { getHealth, getMetrics, getAlerts, nineProviders } from '../api';
import type { Metricas, AlertaResposta, Provedor } from '../tipos';

type StatusSaude = 'ok' | 'atencao' | 'erro';

const LABEL_SAUDE: Record<StatusSaude, string> = {
  ok: 'OK',
  atencao: 'Atenção',
  erro: 'Erro',
};

export default function VisaoGeral() {
  const [saude, setSaude] = useState<StatusSaude>('ok');
  const [metricas, setMetricas] = useState<Metricas | null>(null);
  const [provedores, setProvedores] = useState<Provedor[]>([]);
  const [alertas, setAlertas] = useState<AlertaResposta[]>([]);
  const [tempoLigado, setTempoLigado] = useState<number | null>(null);
  const [versao, setVersao] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [s, m, p, a] = await Promise.all([
        getHealth(),
        getMetrics(),
        nineProviders('token-local'),
        getAlerts(),
      ]);
      setVersao(s.versao);
      setTempoLigado(s.tempo_ligado_segundos);
      setMetricas(m);
      setProvedores(p);
      setAlertas(a.ativos);

      // Regra de saúde (spec seção 4):
      // Erro se um serviço essencial estiver fora;
      // Atenção se houver aviso ou dado desatualizado;
      // OK nos demais casos.
      const provedoresErro = p.filter((pr) => pr.estado === 'erro').length;
      const temAlertas = a.ativos.length > 0;

      if (provedoresErro > 0) {
        setSaude('erro');
      } else if (temAlertas) {
        setSaude('atencao');
      } else {
        setSaude('ok');
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar visão geral');
      setSaude('erro');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar();
    const timer = setInterval(carregar, 5000);
    return () => clearInterval(timer);
  }, [carregar]);

  const provedoresConectados = provedores.filter(
    (pr) => pr.estado === 'ativo'
  ).length;
  const tarefasAndamento = 0; // Será preenchido quando POLARIS tiver backend real
  const cpuPct = metricas?.cpu.total ?? 0;
  const ramPct =
    metricas?.ram.total > 0
      ? (metricas.ram.usado / metricas.ram.total) * 100
      : 0;

  const precisaAtencao =
    alertas.length > 0 || provedores.filter((pr) => pr.estado === 'erro').length > 0;

  return (
    <div className="tela-visao-geral">
      <SectionHeader
        titulo="Visão geral"
        descricao="O que o PC e o POLARIS estão fazendo, em um só lugar"
        acoes={
          <Button
            variante="default"
            onClick={carregar}
            icone={<RefreshCw size={16} />}
          >
            Atualizar
          </Button>
        }
      />

      {/* Indicadores principais */}
      <div className="grade-indicadores">
        <MetricCard
          rotulo="Sistema"
          valor={LABEL_SAUDE[saude]}
          detalhe={
            saude === 'ok'
              ? 'Todos os serviços essenciais estão operacionais'
              : saude === 'atencao'
              ? 'Há itens que precisam de atenção'
              : 'Um ou mais serviços estão com erro'
          }
          icone={
            saude === 'ok'
              ? <CheckCircle2 size={20} />
              : saude === 'atencao'
              ? <AlertTriangle size={20} />
              : <AlertTriangle size={20} />
          }
        />
        <MetricCard
          rotulo="Provedores conectados"
          valor={`${provedoresConectados} / ${provedores.length}`}
          detalhe={`${provedores.length} provedor(es) configurado(s)`}
          icone={<Server size={20} />}
        />
        <MetricCard
          rotulo="Tarefas em andamento"
          valor={tarefasAndamento}
          detalhe="Nenhuma tarefa ativa no momento"
          icone={<Activity size={20} />}
        />
        <MetricCard
          rotulo="CPU"
          valor={`${cpuPct.toFixed(1)}%`}
          detalhe={metricas?.cpu.nucleos.length ? `${metricas.cpu.nucleos.length} núcleos` : '—'}
          icone={<Cpu size={20} />}
        />
        <MetricCard
          rotulo="RAM"
          valor={`${ramPct.toFixed(1)}%`}
          detalhe={
            metricas?.ram.total
              ? `${formatarBytes(metricas.ram.usado)} / ${formatarBytes(metricas.ram.total)}`
              : '—'
          }
          icone={<HardDrive size={20} />}
        />
      </div>

      {/* Precisa de atenção */}
      {precisaAtencao && (
        <Card classe="card-atencao">
          <div className="cabecalho-atencao">
            <AlertTriangle size={18} />
            <h3 className="titulo-atencao">Precisa de atenção</h3>
          </div>
          <div className="itens-atencao">
            {provedores
              .filter((pr) => pr.estado === 'erro')
              .map((pr) => (
                <div key={pr.id} className="item-atencao">
                  <span className="tipo-item">Provedor</span>
                  <span className="desc-item">{pr.nome}</span>
                  <span className="status-item">Erro</span>
                </div>
              ))}
            {alertas.map((alerta) => (
              <div key={alerta.id} className="item-atencao">
                <span className="tipo-item">Alerta</span>
                <span className="desc-item">{alerta.tipo} — {alerta.alvo}</span>
                <span className="status-item">{alerta.valor.toFixed(1)}</span>
              </div>
            ))}
          </div>
          <Button
            variante="default"
            onClick={() => {}}
            icone={<AlertTriangle size={16} />}
          >
            Ver todos
          </Button>
        </Card>
      )}

      {/* Atividade recente + Tarefas */}
      <div className="grade-conteudo-geral">
        <Card classe="card-atividade">
          <h3 className="titulo-card">Atividade recente</h3>
          {carregando ? (
            <LoadingState mensagem="Carregando atividade..." />
          ) : erro ? (
            <ErrorState mensagem="Erro ao carregar atividade" detalhe={erro} />
          ) : alertas.length === 0 && provedores.length === 0 ? (
            <EmptyState
              mensagem="Nenhuma atividade recente"
              icone={<Activity size={24} />}
            />
          ) : (
            <div className="lista-atividade">
              {alertas
                .slice(0, 5)
                .map((a) => (
                  <div key={a.id} className="item-atividade">
                    <span className="tipo-atividade">{a.tipo}</span>
                    <span className="desc-atividade">{a.alvo}: {a.valor.toFixed(1)}</span>
                    <span className="tempo-atividade">
                      {new Date(a.inicio * 1000).toLocaleString('pt-BR')}
                    </span>
                  </div>
                ))}
              {provedores
                .filter((pr) => pr.estado === 'erro')
                .slice(0, 3)
                .map((pr) => (
                  <div key={pr.id} className="item-atividade">
                    <span className="tipo-atividade">Provedor</span>
                    <span className="desc-atividade">{pr.nome} com erro</span>
                    <span className="tempo-atividade">—</span>
                  </div>
                ))}
            </div>
          )}
        </Card>

        <Card classe="card-tarefas">
          <h3 className="titulo-card">Tarefas</h3>
          <div className="conteudo-tarefas">
            <p className="vazio-tarefas">
              Nenhuma tarefa em andamento. Crie uma em Polaris.
            </p>
          </div>
        </Card>
      </div>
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
