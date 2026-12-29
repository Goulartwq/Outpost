import { useState, useCallback } from 'react';
import {
  Terminal,
  List,
  Play,
  Square,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileText,
  ExternalLink,
  MoreHorizontal,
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

type EstadoPolaris =
  | 'idle'
  | 'planning'
  | 'running'
  | 'writing'
  | 'testing'
  | 'waiting'
  | 'reviewing'
  | 'completed'
  | 'failed'
  | 'cancelled';

interface TarefaPolaris {
  id: string;
  nome: string;
  descricao: string;
  estado: EstadoPolaris;
  projeto: string;
  diretorio: string;
  etapaAtual: string | null;
  criadoEm: string;
}

interface EventoPolaris {
  id: string;
  tipo: string;
  tempo: string;
  descricao: string;
}

const ESTADO_LABEL: Record<EstadoPolaris, string> = {
  idle: 'Ocioso',
  planning: 'Planejando',
  running: 'Executando',
  writing: 'Editando',
  testing: 'Testando',
  waiting: 'Aguardando aprovação',
  reviewing: 'Revisando',
  completed: 'Concluído',
  failed: 'Erro',
  cancelled: 'Cancelado',
};

const ESTADO_VARIANTE: Record<EstadoPolaris, 'ok' | 'warn' | 'error' | 'default'> = {
  idle: 'default',
  planning: 'default',
  running: 'ok',
  writing: 'ok',
  testing: 'ok',
  waiting: 'warn',
  reviewing: 'default',
  completed: 'ok',
  failed: 'error',
  cancelled: 'default',
};

export default function Polaris() {
  const [estado, setEstado] = useState<EstadoPolaris>('idle');
  const [tarefaAtual, setTarefaAtual] = useState<TarefaPolaris | null>(null);
  const [tarefasAnteriores, setTarefasAnteriores] = useState<TarefaPolaris[]>([]);
  [tarefasAnteriores];
  const [eventos, setEventos] = useState<EventoPolaris[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pedido, setPedido] = useState('');

  const criarTarefa = useCallback(async () => {
    if (!pedido.trim()) return;
    setCarregando(true);
    setErro(null);
    try {
      // Simula criação de tarefa — o backend real seria invocado aqui
      // via comandos Tauri quando implementados
      const nova: TarefaPolaris = {
        id: `task_${Date.now()}`,
        nome: pedido,
        descricao: 'Tarefa criada pelo usuário',
        estado: 'planning',
        projeto: 'outpost',
        diretorio: '/home/matheus/Outpost',
        etapaAtual: null,
        criadoEm: new Date().toISOString(),
      };
      setTarefaAtual(nova);
      setTarefasAnteriores((prev) => [nova, ...prev]);
      setPedido('');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao criar tarefa');
    } finally {
      setCarregando(false);
    }
  }, [pedido]);

  const lidarAprovar = useCallback(() => {
    if (!tarefaAtual) return;
    setEstado('running');
    setTarefaAtual((t) =>
      t ? { ...t, estado: 'running', etapaAtual: 'Implementando conexão' } : null
    );
  }, [tarefaAtual]);

  const lidarRecusar = useCallback(() => {
    if (!tarefaAtual) return;
    setEstado('idle');
    setTarefaAtual((t) =>
      t ? { ...t, estado: 'cancelled' } : null
    );
  }, [tarefaAtual]);

  const lidarParar = useCallback(() => {
    if (!tarefaAtual) return;
    setEstado('idle');
    setTarefaAtual((t) =>
      t ? { ...t, estado: 'cancelled' } : null
    );
  }, [tarefaAtual]);

  const rotuloEstado = ESTADO_LABEL[estado];
  const varianteEstado = ESTADO_VARIANTE[estado];

  return (
    <div className="tela-polaris">
      <SectionHeader
        titulo="Polaris"
        descricao="Agente de desenvolvimento — criação de tarefas, terminal ao vivo e aprovações"
      />

      {/* Linha superior: estado + tarefa atual */}
      <div className="linha-superior-polaris">
        <Card classe="card-estado-polaris">
          <div className="cabecalho-estado">
            <h3 className="titulo-estado">Estado do agente</h3>
            <StatusBadge
              variante={varianteEstado}
              rotulo={rotuloEstado}
            />
          </div>
          {tarefaAtual && (
            <div className="info-tarefa-atual">
              <div className="linha-info-tarefa">
                <span className="rotulo-info">Tarefa</span>
                <span className="valor-info">{tarefaAtual.nome}</span>
              </div>
              <div className="linha-info-tarefa">
                <span className="rotulo-info">Projeto</span>
                <span className="valor-info">{tarefaAtual.projeto}</span>
              </div>
              <div className="linha-info-tarefa">
                <span className="rotulo-info">Diretório</span>
                <span className="valor-info mono">{tarefaAtual.diretorio}</span>
              </div>
              {tarefaAtual.etapaAtual && (
                <div className="linha-info-tarefa">
                  <span className="rotulo-info">Etapa atual</span>
                  <span className="valor-info">{tarefaAtual.etapaAtual}</span>
                </div>
              )}
            </div>
          )}
        </Card>

        <Card classe="card-nova-tarefa">
          <h3 className="titulo-card">Nova tarefa</h3>
          <Input
            id="nova-tarefa"
            label="O que o Polaris deve fazer?"
            placeholder="Ex.: instalar dependência reqwest"
            valor={pedido}
            onChange={setPedido}
          />
          <div className="acoes-nova-tarefa">
            <Button
              variante="primary"
              onClick={criarTarefa}
              desabilitado={carregando || !pedido.trim() || estado !== 'idle'}
              carregando={carregando}
              icone={<Play size={16} />}
            >
              Criar tarefa
            </Button>
          </div>
          {erro && <p className="erro-card">{erro}</p>}
        </Card>
      </div>

      {/* Linha inferior: tarefas anteriores + eventos */}
      <div className="linha-inferior-polaris">
        <Card classe="card-tarefas-anteriores">
          <div className="cabecalho-card">
            <h3 className="titulo-card">Tarefas anteriores</h3>
            <span className="contagem-card">{tarefasAnteriores.length}</span>
          </div>
          {tarefasAnteriores.length === 0 ? (
            <EmptyState
              mensagem="Nenhuma tarefa criada ainda"
              icone={<List size={24} />}
            />
          ) : (
            <Table
              colunas={[
                { chave: 'nome', rotulo: 'Tarefa', largura: '200px' },
                { chave: 'estado', rotulo: 'Estado', largura: '140px' },
                { chave: 'criado', rotulo: 'Criado em', largura: '150px' },
              ]}
              linhas={tarefasAnteriores.map((t) => ({
                id: t.id,
                celulas: {
                  nome: t.nome,
                  estado: (
                    <StatusBadge
                      variante={ESTADO_VARIANTE[t.estado]}
                      rotulo={ESTADO_LABEL[t.estado]}
                    />
                  ),
                  criado: new Date(t.criadoEm).toLocaleString('pt-BR'),
                },
              }))}
            />
          )}
        </Card>

        <Card classe="card-eventos">
          <div className="cabecalho-card">
            <h3 className="titulo-card">Eventos recentes</h3>
            <span className="contagem-card">{eventos.length}</span>
          </div>
          {eventos.length === 0 ? (
            <EmptyState
              mensagem="Nenhum evento registrado"
              icone={<Clock size={24} />}
            />
          ) : (
            <div className="lista-eventos">
              {eventos.map((e) => (
                <div key={e.id} className="item-evento">
                  <span className="tempo-evento">{e.tempo}</span>
                  <span className="tipo-evento">{e.tipo}</span>
                  <span className="descricao-evento">{e.descricao}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Aprovação pendente */}
      {estado === 'waiting' && tarefaAtual && (
        <Card classe="card-aprovacao">
          <h3 className="titulo-card">Aprovação pendente</h3>
          <p className="descricao-aprovacao">
            O Polaris solicita aprovação para executar a tarefa:
            <strong>{tarefaAtual.nome}</strong>
          </p>
          <div className="acoes-aprovacao">
            <Button
              variante="primary"
              onClick={lidarAprovar}
              icone={<CheckCircle2 size={16} />}
            >
              Aprovar
            </Button>
            <Button
              variante="danger"
              onClick={lidarRecusar}
              icone={<AlertCircle size={16} />}
            >
              Recusar
            </Button>
            <Button
              variante="default"
              onClick={lidarParar}
              icone={<Square size={16} />}
            >
              Parar
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
