import { useState, useCallback } from 'react';
import {
  Folder,
  Activity,
  FileText,
  RefreshCw,
  Filter,
  Clock,
  Tag,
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

type AbaProjetos = 'projetos' | 'atividades';

const LABELS_ABA: Record<AbaProjetos, string> = {
  projetos: 'Projetos',
  atividades: 'Atividades',
};

interface Projeto {
  id: string;
  nome: string;
  descricao: string;
  diretorio: string;
  estado: 'ativo' | 'arquivado' | 'erro';
  tarefas: number;
  arquivos: number;
  atualizadoEm: string;
}

interface Atividade {
  id: string;
  tipo: 'tarefa' | 'comando' | 'arquivo' | 'aprovacao';
  origem: string;
  descricao: string;
  data: string;
}

const PROJETOS_EXEMPLO: Projeto[] = [
  {
    id: 'proj_001',
    nome: 'Outpost',
    descricao: 'Centro de comando pessoal de IA',
    diretorio: '/home/matheus/Outpost',
    estado: 'ativo',
    tarefas: 3,
    arquivos: 142,
    atualizadoEm: new Date().toISOString(),
  },
];

const ATIVIDADES_EXEMPLO: Atividade[] = [
  {
    id: 'ativ_001',
    tipo: 'tarefa',
    origem: 'Polaris',
    descricao: 'Tarefa "Integrar 9Router" criada',
    data: new Date().toISOString(),
  },
  {
    id: 'ativ_002',
    tipo: 'comando',
    origem: 'Terminal',
    descricao: 'Comando executado: cargo test',
    data: new Date(Date.now() - 3600000).toISOString(),
  },
];

export default function ProjetosAtividades() {
  const [abaAtiva, setAbaAtiva] = useState<AbaProjetos>('projetos');
  const [filtroTipo, setFiltroTipo] = useState<string>('');
  const [filtroData, setFiltroData] = useState<string>('');
  const [termoBusca, setTermoBusca] = useState('');

  const projetosFiltrados = PROJETOS_EXEMPLO.filter(
    (p) =>
      p.nome.toLowerCase().includes(termoBusca.toLowerCase()) ||
      p.descricao.toLowerCase().includes(termoBusca.toLowerCase())
  );

  const atividadesFiltradas = ATIVIDADES_EXEMPLO.filter((a) => {
    if (filtroTipo && a.tipo !== filtroTipo) return false;
    if (filtroData && !a.data.startsWith(filtroData)) return false;
    if (
      termoBusca &&
      !a.descricao.toLowerCase().includes(termoBusca.toLowerCase())
    )
      return false;
    return true;
  });

  const corEstadoProjeto = (estado: Projeto['estado']) => {
    switch (estado) {
      case 'ativo': return 'ok' as const;
      case 'erro': return 'error' as const;
      default: return 'default' as const;
    }
  };

  const rotuloEstadoProjeto = (estado: Projeto['estado']) => {
    switch (estado) {
      case 'ativo': return 'Ativo';
      case 'arquivado': return 'Arquivado';
      case 'erro': return 'Erro';
      default: return 'Desconhecido';
    }
  };

  const rotuloTipoAtividade = (tipo: Atividade['tipo']) => {
    switch (tipo) {
      case 'tarefa': return 'Tarefa';
      case 'comando': return 'Comando';
      case 'arquivo': return 'Arquivo';
      case 'aprovacao': return 'Aprovacao';
      default: return tipo;
    }
  };

  return (
    <div className="tela-projetos-atividades">
      <SectionHeader
        titulo="Projetos e atividades"
        descricao="Gerencie projetos e acompanhe o historico de eventos"
        acoes={
          <Button variante="default" onClick={() => {}} icone={<RefreshCw size={16} />}>
            Atualizar
          </Button>
        }
      />

      {/* Abas */}
      <div className="abas-projetos">
        {['projetos', 'atividades'].map((aba) => (
          <button
            key={aba}
            className={`botao-aba-projetos ${abaAtiva === aba ? 'ativa' : ''}`}
            onClick={() => setAbaAtiva(aba as AbaProjetos)}
          >
            {LABELS_ABA[aba as AbaProjetos]}
          </button>
        ))}
      </div>

      {/* Projetos */}
      {abaAtiva === 'projetos' && (
        <div className="secao-projetos">
          <div className="cabecala-secao">
            <Input
              id="busca-projetos"
              label="Buscar projeto"
              placeholder="Nome ou descricao..."
              valor={termoBusca}
              onChange={setTermoBusca}
              icone={<Folder size={16} />}
            />
          </div>
          {projetosFiltrados.length === 0 ? (
            <EmptyState
              mensagem="Nenhum projeto encontrado"
              icone={<Folder size={24} />}
            />
          ) : (
            <Table
              colunas={[
                { chave: 'nome', rotulo: 'Projeto', largura: '200px' },
                { chave: 'descricao', rotulo: 'Descricao', largura: '300px' },
                { chave: 'estado', rotulo: 'Estado', largura: '120px' },
                { chave: 'tarefas', rotulo: 'Tarefas', largura: '100px' },
                { chave: 'arquivos', rotulo: 'Arquivos', largura: '100px' },
                { chave: 'atualizado', rotulo: 'Atualizado em', largura: '180px' },
              ]}
              linhas={projetosFiltrados.map((p) => ({
                id: p.id,
                celulas: {
                  nome: p.nome,
                  descricao: p.descricao,
                  estado: (
                    <StatusBadge
                      variante={corEstadoProjeto(p.estado)}
                      rotulo={rotuloEstadoProjeto(p.estado)}
                    />
                  ),
                  tarefas: p.tarefas,
                  arquivos: p.arquivos,
                  atualizado: new Date(p.atualizadoEm).toLocaleString('pt-BR'),
                },
              }))}
            />
          )}
        </div>
      )}

      {/* Atividades */}
      {abaAtiva === 'atividades' && (
        <div className="secao-atividades">
          <div className="cabecala-filtros">
            <div className="grupo-filtro">
              <Input
                id="filtro-tipo"
                label="Filtrar por tipo"
                valor={filtroTipo}
                onChange={setFiltroTipo}
                placeholder="todos"
              />
            </div>
            <div className="grupo-filtro">
              <Input
                id="filtro-data"
                label="Filtrar por data (YYYY-MM-DD)"
                tipo="date"
                valor={filtroData}
                onChange={setFiltroData}
              />
            </div>
            <div className="grupo-filtro">
              <Input
                id="busca-atividades"
                label="Buscar descricao"
                valor={termoBusca}
                onChange={setTermoBusca}
                placeholder="descricao ou origem..."
              />
            </div>
          </div>
          {atividadesFiltradas.length === 0 ? (
            <EmptyState
              mensagem="Nenhuma atividade encontrada"
              icone={<Activity size={24} />}
            />
          ) : (
            <Table
              colunas={[
                { chave: 'tipo', rotulo: 'Tipo', largura: '100px' },
                { chave: 'origem', rotulo: 'Origem', largura: '120px' },
                { chave: 'descricao', rotulo: 'Descricao', largura: '400px' },
                { chave: 'data', rotulo: 'Data', largura: '180px' },
              ]}
              linhas={atividadesFiltradas.map((a) => ({
                id: a.id,
                celulas: {
                  tipo: (
                    <StatusBadge
                      variante="default"
                      rotulo={rotuloTipoAtividade(a.tipo)}
                    />
                  ),
                  origem: a.origem,
                  descricao: a.descricao,
                  data: new Date(a.data).toLocaleString('pt-BR'),
                },
              }))}
            />
          )}
        </div>
      )}
    </div>
  );
}
