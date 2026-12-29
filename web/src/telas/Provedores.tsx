import { useState, useCallback, useEffect } from 'react';
import {
  Server,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Wifi,
  Link,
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
import { AppDrawer } from '../componentes/layout';
import {
  nineProviders,
  nineProviderUsage,
  nineProviderModels,
  nineLogout,
} from '../api';
import type { Provedor, ProvedorUso } from '../tipos';

type AbaProvedor = 'visao-geral' | 'conexoes' | 'modelos' | 'utilizacao' | 'diagnostico';

const LABELS_ABA: Record<AbaProvedor, string> = {
  'visao-geral': 'Visão geral',
  conexoes: 'Conexões',
  modelos: 'Modelos',
  utilizacao: 'Utilização',
  diagnostico: 'Diagnóstico',
};

export default function Provedores({ token }: { token: string }) {
  const [provedores, setProvedores] = useState<Provedor[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [termoBusca, setTermoBusca] = useState('');
  const [abaAtiva, setAbaAtiva] = useState<AbaProvedor>('visao-geral');
  const [provedorSelecionado, setProvedorSelecionado] = useState<Provedor | null>(null);
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [uso, setUso] = useState<ProvedorUso | null>(null);
  const [modelos, setModelos] = useState<string[]>([]);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await nineProviders(token);
      setProvedores(lista);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar provedores');
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const provedoresFiltrados = provedores.filter(
    (p) =>
      p.nome.toLowerCase().includes(termoBusca.toLowerCase()) ||
      p.id.toLowerCase().includes(termoBusca.toLowerCase())
  );

  const lidarSelecionar = (provedor: Provedor) => {
    setProvedorSelecionado(provedor);
    setDrawerAberto(true);
  };

  const lidarFecharDrawer = () => {
    setDrawerAberto(false);
    setProvedorSelecionado(null);
    setUso(null);
    setModelos([]);
  };

  const lidarCarregarUso = async () => {
    if (!provedorSelecionado) return;
    try {
      const u = await nineProviderUsage(token, provedorSelecionado.id);
      setUso(u);
    } catch (e) {
      console.error('Erro ao carregar uso do provedor:', e);
    }
  };

  const lidarCarregarModelos = async () => {
    if (!provedorSelecionado) return;
    try {
      const m = await nineProviderModels(token, provedorSelecionado.id);
      setModelos(m);
    } catch (e) {
      console.error('Erro ao carregar modelos do provedor:', e);
    }
  };

  useEffect(() => {
    if (provedorSelecionado && abaAtiva === 'utilizacao') {
      lidarCarregarUso();
    }
    if (provedorSelecionado && abaAtiva === 'modelos') {
      lidarCarregarModelos();
    }
  }, [provedorSelecionado, abaAtiva, lidarCarregarUso, lidarCarregarModelos]);

  const corEstado = (estado: Provedor['estado']) => {
    switch (estado) {
      case 'ativo': return 'ok' as const;
      case 'erro': return 'error' as const;
      default: return 'default' as const;
    }
  };

  const rotuloEstado = (estado: Provedor['estado']) => {
    switch (estado) {
      case 'ativo': return 'Conectado';
      case 'inativo': return 'Inativo';
      case 'erro': return 'Erro';
      default: return 'Desconhecido';
    }
  };

  return (
    <div className="tela-provedores">
      <SectionHeader
        titulo="Provedores"
        descricao="Gerencie e monitore os provedores de IA conectados ao Outpost"
        acoes={
          <Button variante="primary" onClick={carregar} icone={<RefreshCw size={16} />}>
            Atualizar
          </Button>
        }
      />

      <div className="busca-provedores">
        <Input
          id="busca-provedores"
          label="Buscar provedor"
          placeholder="Nome ou ID do provedor..."
          valor={termoBusca}
          onChange={setTermoBusca}
          icone={<Server size={16} />}
        />
      </div>

      {carregando ? (
        <LoadingState mensagem="Carregando provedores..." />
      ) : erro ? (
        <ErrorState
          mensagem="Não foi possível carregar os provedores"
          detalhe={erro}
          onTentarNovamente={carregar}
        />
      ) : provedoresFiltrados.length === 0 ? (
        <EmptyState
          mensagem="Nenhum provedor encontrado"
          icone={<Server size={24} />}
          acao={
            <Button variante="default" onClick={carregar} icone={<RefreshCw size={16} />}>
              Tentar novamente
            </Button>
          }
        />
      ) : (
        <Table
          colunas={[
            { chave: 'nome', rotulo: 'Nome', largura: '200px' },
            { chave: 'estado', rotulo: 'Estado', largura: '120px' },
            { chave: 'modelos', rotulo: 'Modelos', largura: '100px' },
            { chave: 'acao', rotulo: 'Ações', largura: '160px' },
          ]}
          linhas={provedoresFiltrados.map((p) => ({
            id: p.id,
            celulas: {
              nome: (
                <div className="linha-provedor">
                  <div className="nome-provedor">{p.nome}</div>
                  <div className="id-provedor">{p.id}</div>
                </div>
              ),
              estado: (
                <StatusBadge
                  variante={corEstado(p.estado)}
                  rotulo={rotuloEstado(p.estado)}
                />
              ),
              modelos: (
                <span className="contagem-modelos">{p.modelos.length}</span>
              ),
              acao: (
                <div className="acoes-provedor">
                  <Button
                    variante="icon"
                    tamanho="pequeno"
                    onClick={() => lidarSelecionar(p)}
                    icone={<MoreHorizontal size={16} />}
                    title="Detalhes"
                  />
                </div>
              ),
            },
          }))}
          linhaVazia="Nenhum provedor corresponde à busca"
        />
      )}

      {drawerAberto && provedorSelecionado && (
        <AppDrawer
          aberto={drawerAberto}
          onFechar={lidarFecharDrawer}
          drawerTitulo={provedorSelecionado.nome}
          drawerFilhos={
            <div className="conteudo-drawer-provedor">
              <div className="info-drawer">
                <div className="linha-info">
                  <span className="rotulo-info">ID</span>
                  <span className={`valor-info mono`}>{provedorSelecionado.id}</span>
                </div>
                <div className="linha-info">
                  <span className="rotulo-info">Estado</span>
                  <span className="valor-info">
                    <StatusBadge
                      variante={corEstado(provedorSelecionado.estado)}
                      rotulo={rotuloEstado(provedorSelecionado.estado)}
                    />
                  </span>
                </div>
                <div className="linha-info">
                  <span className="rotulo-info">Modelos</span>
                  <span className="valor-info">{provedorSelecionado.modelos.length}</span>
                </div>
                <div className="linha-info">
                  <span className="rotulo-info">Habilitado</span>
                  <span className="valor-info">
                    {provedorSelecionado.habilitado ? 'Sim' : 'Não'}
                  </span>
                </div>
              </div>

              <div className="abas-drawer">
                {['visao-geral', 'conexoes', 'modelos', 'utilizacao', 'diagnostico'].map((aba) => (
                  <button
                    key={aba}
                    className={`botao-aba-drawer ${abaAtiva === aba ? 'ativa' : ''}`}
                    onClick={() => setAbaAtiva(aba as AbaProvedor)}
                  >
                    {LABELS_ABA[aba as AbaProvedor]}
                  </button>
                ))}
              </div>

              {abaAtiva === 'visao-geral' && (
                <div className="secao-drawer">
                  <h3 className="titulo-secao">Resumo</h3>
                  <div className="grade-metricas-drawer">
                    <MetricCard rotulo="Modelos" valor={provedorSelecionado.modelos.length} />
                    <MetricCard
                      rotulo="Estado"
                      valor={rotuloEstado(provedorSelecionado.estado)}
                    />
                    <MetricCard
                      rotulo="Habilitado"
                      valor={provedorSelecionado.habilitado ? 'Sim' : 'Não'}
                    />
                  </div>
                </div>
              )}

              {abaAtiva === 'conexoes' && (
                <div className="secao-drawer">
                  <h3 className="titulo-secao">Conexão</h3>
                  <div class="card-conexao">
                    <div className="indicador-conexao">
                      <div
                        className={`ponto-conexao ${provedorSelecionado.estado === 'ativo' ? 'conectado' : 'desconectado'}`}
                      />
                      <span>
                        {provedorSelecionado.estado === 'ativo' ? 'Conectado' : 'Não conectado'}
                      </span>
                    </div>
                    <Button
                      variante="default"
                      onClick={() => {
                        lidarCarregarUso();
                        setAbaAtiva('utilizacao');
                      }}
                      icone={<Wifi size={16} />}
                    >
                      Testar conexão
                    </Button>
                  </div>
                </div>
              )}

              {abaAtiva === 'modelos' && (
                <div className="secao-drawer">
                  <h3 className="titulo-secao">Modelos</h3>
                  {modelos.length === 0 ? (
                    <p className="vazio-drawer">Nenhum modelo informado pelo serviço</p>
                  ) : (
                    <ul className="lista-modelos">
                      {modelos.map((m) => (
                        <li key={m} className="item-modelo">{m}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {abaAtiva === 'utilizacao' && (
                <div className="secao-drawer">
                  <h3 className="titulo-secao">Utilização</h3>
                  {uso ? (
                    <div className="grade-metricas-drawer">
                      <MetricCard rotulo="Pedidos" valor={uso.pedidos} />
                      <MetricCard
                        rotulo="Tokens de entrada"
                        valor={uso.tokens_entrada}
                      />
                      <MetricCard
                        rotulo="Tokens de saída"
                        valor={uso.tokens_saida}
                      />
                      <MetricCard
                        rotulo="Custo estimado"
                        valor={uso.custo_estimado.toFixed(4)}
                      />
                    </div>
                  ) : (
                    <p className="vazio-drawer">Carregando dados de utilização...</p>
                  )}
                </div>
              )}

              {abaAtiva === 'diagnostico' && (
                <div className="secao-drawer">
                  <h3 className="titulo-secao">Diagnóstico</h3>
                  <div className="card-diagnostico">
                    <p className="texto-diagnostico">
                      O diagnóstico é executado no backend. Use o botão de
                      testar conexão na aba Conexões para verificar o status.
                    </p>
                  </div>
                </div>
              )}
            </div>
          }
        />
      )}
    </div>
  );
}
