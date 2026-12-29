import { useState, useCallback } from 'react';
import {
  Menu,
  ChevronRight,
  Save,
  RefreshCw,
  Lock,
  ShieldAlert,
  Monitor,
  Terminal,
  Server,
  Settings,
  Info,
} from 'lucide-react';
import {
  Card,
  SectionHeader,
  StatusBadge,
  Button,
  Input,
  Table,
  EmptyState,
} from '../componentes/ui';

type CategoriaConfig =
  | 'geral'
  | 'aparencia'
  | 'provedores'
  | 'polaris'
  | 'terminal'
  | 'monitoramento'
  | 'seguranca'
  | 'avancado';

const CATEGORIAS: Array<{
  id: CategoriaConfig;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}> = [
  { id: 'geral', label: 'Geral', icon: Settings },
  { id: 'aparencia', label: 'Aparencia', icon: Monitor },
  { id: 'provedores', label: 'Provedores', icon: Server },
  { id: 'polaris', label: 'POLARIS', icon: Terminal },
  { id: 'terminal', label: 'Terminal', icon: Terminal },
  { id: 'monitoramento', label: 'Monitoramento', icon: ActivityIcon },
  { id: 'seguranca', label: 'Seguranca', icon: ShieldAlert },
  { id: 'avancado', label: 'Avancado', icon: Lock },
];

// Componente inline para Activity (nao existe como nome separado no lucide-react importado acima)
function ActivityIcon({ size }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size ?? 18}
      height={size ?? 18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}

interface OpcaoConfig {
  id: string;
  label: string;
  descricao: string;
  tipo: 'texto' | 'boleano' | 'numero' | 'selecao';
  valor: string | boolean | number;
  opcoes?: string[];
  alterado: boolean;
  podeRedefinir: boolean;
}

interface CategoriaConteudo {
  id: CategoriaConfig;
  opcoes: OpcaoConfig[];
}

const CONFIGURACOES: Record<CategoriaConfig, CategoriaConteudo> = {
  geral: {
    id: 'geral',
    opcoes: [
      {
        id: 'idioma',
        label: 'Idioma',
        descricao: 'Idioma da interface do aplicativo',
        tipo: 'selecao',
        valor: 'Portugues (Brasil)',
        opcoes: ['Portugues (Brasil)', 'Ingles', 'Espanhol'],
        alterado: false,
        podeRedefinir: true,
      },
      {
        id: 'iniciarComSistema',
        label: 'Iniciar com o sistema',
        descricao: 'Abrir o Outpost automaticamente ao fazer login',
        tipo: 'boleano',
        valor: false,
        alterado: false,
        podeRedefinir: true,
      },
    ],
  },
  aparencia: {
    id: 'aparencia',
    opcoes: [
      {
        id: 'tema',
        label: 'Tema',
        descricao: 'Aparencia visual do aplicativo',
        tipo: 'selecao',
        valor: 'Escuro',
        opcoes: ['Escuro', 'Claro'],
        alterado: false,
        podeRedefinir: true,
      },
      {
        id: 'tamanhoFonte',
        label: 'Tamanho da fonte',
        descricao: 'Tamanho base do texto na interface',
        tipo: 'selecao',
        valor: 'Medio',
        opcoes: ['Pequeno', 'Medio', 'Grande'],
        alterado: false,
        podeRedefinir: true,
      },
    ],
  },
  provedores: {
    id: 'provedores',
    opcoes: [
      {
        id: 'verificarConexao',
        label: 'Verificar conexao automaticamente',
        descricao: 'Testar conexao com provedores a cada intervalo',
        tipo: 'boleano',
        valor: true,
        alterado: false,
        podeRedefinir: true,
      },
      {
        id: 'intervaloVerificacao',
        label: 'Intervalo de verificacao (segundos)',
        descricao: 'Tempo entre testes automaticos de conexao',
        tipo: 'numero',
        valor: 300,
        alterado: false,
        podeRedefinir: true,
      },
    ],
  },
  polaris: {
    id: 'polaris',
    opcoes: [
      {
        id: 'aprovacaoAutomatica',
        label: 'Aprovacao automatica de comandos seguros',
        descricao: 'Aprovar automaticamente comandos da lista permitida',
        tipo: 'boleano',
        valor: false,
        alterado: false,
        podeRedefinir: true,
      },
      {
        id: 'maxTarefasHistorico',
        label: 'Maximo de tarefas no historico',
        descricao: 'Quantidade de tarefas antigas a manter',
        tipo: 'numero',
        valor: 100,
        alterado: false,
        podeRedefinir: true,
      },
    ],
  },
  terminal: {
    id: 'terminal',
    opcoes: [
      {
        id: 'tamanhoFonteTerminal',
        label: 'Tamanho da fonte do terminal',
        descricao: 'Tamanho da fonte no terminal integrado',
        tipo: 'selecao',
        valor: '12px',
        opcoes: ['10px', '12px', '14px', '16px'],
        alterado: false,
        podeRedefinir: true,
      },
      {
        id: 'linhasHistorico',
        label: 'Linhas de historico',
        descricao: 'Numero de linhas a manter no historico do terminal',
        tipo: 'numero',
        valor: 1000,
        alterado: false,
        podeRedefinir: true,
      },
    ],
  },
  monitoramento: {
    id: 'monitoramento',
    opcoes: [
      {
        id: 'intervaloColeta',
        label: 'Intervalo de coleta de metricas (segundos)',
        descricao: 'Frequencia de coleta de CPU, RAM, disco e rede',
        tipo: 'numero',
        valor: 2,
        alterado: false,
        podeRedefinir: true,
      },
      {
        id: 'reterHistoricoDias',
        label: 'Reter historico por (dias)',
        descricao: 'Por quantos dias manter dados historicos',
        tipo: 'numero',
        valor: 7,
        alterado: false,
        podeRedefinir: true,
      },
    ],
  },
  seguranca: {
    id: 'seguranca',
    opcoes: [
      {
        id: 'bloquearExecucaoExterna',
        label: 'Bloquear execucao fora do projeto',
        descricao: 'Impedir comandos que acessem arquivos fora do diretorio do projeto',
        tipo: 'boleano',
        valor: true,
        alterado: false,
        podeRedefinir: true,
      },
      {
        id: 'exigirAprovacaoSudo',
        label: 'Exigir aprovacao para sudo',
        descricao: 'Sempre solicitar aprovacao para comandos com sudo',
        tipo: 'boleano',
        valor: true,
        alterado: false,
        podeRedefinir: true,
      },
    ],
  },
  avancado: {
    id: 'avancado',
    opcoes: [
      {
        id: 'logNivel',
        label: 'Nivel de log',
        descricao: 'Detalhamento dos logs do aplicativo',
        tipo: 'selecao',
        valor: 'Info',
        opcoes: ['Erro', 'Aviso', 'Info', 'Debug'],
        alterado: false,
        podeRedefinir: true,
      },
      {
        id: 'caminhoBanco',
        label: 'Caminho do banco de dados',
        descricao: 'Local do arquivo SQLite (somente leitura)',
        tipo: 'texto',
        valor: '~/.local/share/com.polaris.app/outpost.db',
        alterado: false,
        podeRedefinir: false,
      },
    ],
  },
};

export default function Configuracoes() {
  const [categoriaAtiva, setCategoriaAtiva] = useState<CategoriaConfig>('geral');
  const [config, setConfig] = useState<Record<CategoriaConfig, CategoriaConteudo>>(
    CONFIGURACOES
  );
  const [alteracoesPendentes, setAlteracoesPendentes] = useState<Set<string>>(
    new Set()
  );
  const [salvando, setSalvando] = useState(false);
  const [ultimaSalvamento, setUltimaSalvamento] = useState<string | null>(null);

  const categoria = config[categoriaAtiva];

  const lidarAlterar = useCallback(
    (opcaoId: string, novoValor: string | boolean | number) => {
      setConfig((prev) => {
        const nova = { ...prev };
        const cat = nova[categoriaAtiva];
        const opcao = cat.opcoes.find((o) => o.id === opcaoId);
        if (opcao) {
          opcao.valor = novoValor;
          opcao.alterado = String(novoValor) !== String(CONFIGURACOES[categoriaAtiva].opcoes.find((o) => o.id === opcaoId)!.valor);
        }
        return nova;
      });
      setAlteracoesPendentes((prev) => new Set([...prev, opcaoId]));
    },
    [categoriaAtiva]
  );

  const lidarSalvar = useCallback(async () => {
    setSalvando(true);
    try {
      // Aqui seria invocado comando Tauri para persistir
      // Por enquanto, simulamos salvamento local
      const agora = new Date().toLocaleString('pt-BR');
      setUltimaSalvamento(agora);
      setAlteracoesPendentes(new Set());
      // Marca todas as opcoes como nao alteradas apos salvar
      setConfig((prev) => {
        const nova = { ...prev };
        Object.values(nova).forEach((cat) => {
          cat.opcoes.forEach((o) => {
            o.alterado = false;
          });
        });
        return nova;
      });
    } catch (e) {
      console.error('Erro ao salvar configuracoes:', e);
    } finally {
      setSalvando(false);
    }
  }, []);

  const lidarRedefinir = useCallback((opcaoId: string) => {
    setConfig((prev) => {
      const nova = { ...prev };
      const cat = nova[categoriaAtiva];
      const opcao = cat.opcoes.find((o) => o.id === opcaoId);
      const original = CONFIGURACOES[categoriaAtiva].opcoes.find((o) => o.id === opcaoId);
      if (opcao && original) {
        opcao.valor = original.valor;
        opcao.alterado = false;
      }
      return nova;
    });
    setAlteracoesPendentes((prev) => {
      const next = new Set(prev);
      next.delete(opcaoId);
      return next;
    });
  }, [categoriaAtiva]);

  const temAlteracoes = alteracoesPendentes.size > 0;

  return (
    <div className="tela-configuracoes">
      <SectionHeader
        titulo="Configuracoes"
        descricao="Ajuste o comportamento do Outpost"
      />

      <div className="layout-configuracoes">
        {/* Categorias a esquerda */}
        <aside className="sidebar-categorias">
          {CATEGORIAS.map((cat) => {
            const ativo = categoriaAtiva === cat.id;
            const temMudanca = config[cat.id].opcoes.some((o) => o.alterado);
            return (
              <button
                key={cat.id}
                className={`item-categoria ${ativo ? 'ativa' : ''} ${temMudanca ? 'com-mudanca' : ''}`}
                onClick={() => setCategoriaAtiva(cat.id)}
              >
                <cat.icon size={16} />
                <span className="label-categoria">{cat.label}</span>
                {temMudanca && (
                  <span className="indicador-mudanca" aria-label="Alteracoes nao salvas" />
                )}
              </button>
            );
          })}
        </aside>

        {/* Conteudo a direita */}
        <main className="conteudo-categoria">
          <div className="categoria-header">
            <h2 className="titulo-categoria">{categoria.id}</h2>
            <p className="descricao-categoria">
              {categoria.opcoes.length} opcao(es) disponivel(is)
            </p>
          </div>

          <div className="grade-opcoes">
            {categoria.opcoes.map((opcao) => (
              <Card
                key={opcao.id}
                classe={`card-opcao ${opcao.alterado ? 'com-mudanca' : ''}`}
              >
                <div className="cabecalho-opcao">
                  <div>
                    <h3 className="titulo-opcao">{opcao.label}</h3>
                    <p className="descricao-opcao">{opcao.descricao}</p>
                  </div>
                  {opcao.alterado && (
                    <StatusBadge
                      variante="warn"
                      rotulo="Alterado"
                    />
                  )}
                </div>
                <div className="controle-opcao">
                  {opcao.tipo === 'boleano' && (
                    <Button
                      variante="default"
                      onClick={() =>
                        lidarAlterar(
                          opcao.id,
                          String(opcao.valor) !== 'true'
                        )
                      }
                      icone={
                        opcao.valor === true
                          ? <CheckIcon size={16} />
                          : <SquareIcon size={16} />
                      }
                    >
                      {opcao.valor === true ? 'Ativado' : 'Desativado'}
                    </Button>
                  )}
                  {opcao.tipo === 'selecao' && opcao.opcoes && (
                    <Input
                      id={`config-${opcao.id}`}
                      label={opcao.label}
                      valor={String(opcao.valor)}
                      onChange={(v) => lidarAlterar(opcao.id, v)}
                    />
                  )}
                  {opcao.tipo === 'numero' && (
                    <Input
                      id={`config-${opcao.id}`}
                      label={opcao.label}
                      tipo="number"
                      valor={String(opcao.valor)}
                      onChange={(v) => lidarAlterar(opcao.id, v)}
                    />
                  )}
                  {opcao.tipo === 'texto' && (
                    <Input
                      id={`config-${opcao.id}`}
                      label={opcao.label}
                      valor={String(opcao.valor)}
                      desabilitado
                    />
                  )}
                </div>
                {opcao.podeRedefinir && opcao.alterado && (
                  <Button
                    variante="default"
                    tamanho="pequeno"
                    onClick={() => lidarRedefinir(opcao.id)}
                    icone={<RefreshCw size={14} />}
                  >
                    Redefinir
                  </Button>
                )}
              </Card>
            ))}
          </div>

          {temAlteracoes && (
            <div className="botoes-salvar">
              <p className="aviso-salvo">
                {alteracoesPendentes.size} alteracao(oes) pendente(s)
              </p>
              <div className="acoes-salvar">
                <Button
                  variante="primary"
                  onClick={lidarSalvar}
                  desabilitado={salvando}
                  carregando={salvando}
                  icone={<Save size={16} />}
                >
                  Salvar alteracoes
                </Button>
                {ultimaSalvamento && (
                  <span className="texto-ultima-salvamento">
                    Ultima salvamento: {ultimaSalvamento}
                  </span>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

// Icones inline simples (nao exportados pelo lucide-react nesta versao)
function CheckIcon({ size }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size ?? 16}
      height={size ?? 16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function SquareIcon({ size }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size ?? 16}
      height={size ?? 16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    </svg>
  );
}
