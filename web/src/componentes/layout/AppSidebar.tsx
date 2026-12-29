import { useState, useCallback } from 'react';
import { Menu, ChevronLeft, LayoutDashboard, Terminal, Folder, Server, Monitor, Activity, Settings, HelpCircle, LogOut } from 'lucide-react';
import type { Pagina } from '../../tipos';

interface SidebarItem {
  label: string;
  id: Pagina;
  icon: React.ComponentType<{ size?: number }>;
  grupo?: 'trabalho' | 'infraestrutura' | 'registro' | 'rodape';
}

const ITENS_MENU: SidebarItem[] = [
  { label: 'Visão geral', id: 'inicio', icon: LayoutDashboard, grupo: 'trabalho' },
  { label: 'Polaris', id: 'polaris', icon: Terminal, grupo: 'trabalho' },
  { label: 'Projetos', id: 'projetos', icon: Folder, grupo: 'trabalho' },
  { label: 'Provedores', id: 'provedores', icon: Server, grupo: 'infraestrutura' },
  { label: 'Meu PC', id: 'meupc', icon: Monitor, grupo: 'infraestrutura' },
  { label: 'Atividades', id: 'atividades', icon: Activity, grupo: 'registro' },
  { label: 'Configurações', id: 'configuracoes', icon: Settings, grupo: 'rodape' },
  { label: 'Ajuda', id: 'ajuda', icon: HelpCircle, grupo: 'rodape' },
];

interface AppSidebarProps {
  paginaAtual: Pagina;
  onNavegar: (pagina: Pagina) => void;
  aberta: boolean;
  alternar: () => void;
}

export default function AppSidebar({
  paginaAtual,
  onNavegar,
  aberta,
  alternar,
}: AppSidebarProps) {
  const [recolhida, setRecolhida] = useState(!aberta);

  const grupos = {
    trabalho: ITENS_MENU.filter((i) => i.grupo === 'trabalho'),
    infraestrutura: ITENS_MENU.filter((i) => i.grupo === 'infraestrutura'),
    registro: ITENS_MENU.filter((i) => i.grupo === 'registro'),
    rodape: ITENS_MENU.filter((i) => i.grupo === 'rodape'),
  };

  const lidarClique = useCallback((id: Pagina) => {
    onNavegar(id);
    setRecolhida(false);
  }, [onNavegar]);

  return (
    <aside
      className={`app-sidebar ${recolhida ? 'collapsed' : ''}`}
      aria-label="Navegação principal"
    >
      <div className="sidebar-brand">
        <Menu size={20} />
        <span className="nome">OUTPOST</span>
        {!recolhida && (
          <button
            className="btn icon"
            onClick={alternar}
            aria-label="Recolher barra lateral"
            title="Recolher barra lateral"
          >
            <ChevronLeft size={16} />
          </button>
        )}
      </div>

      <div className="sidebar-menu">
        {Object.entries(grupos).map(([nomeGrupo, itens]) => {
          if (itens.length === 0) return null;

          const labelsGrupo: Record<string, string> = {
            trabalho: 'Trabalho',
            infraestrutura: 'Infraestrutura',
            registro: 'Registro',
            rodape: 'Configurações',
          };

          return (
            <div key={nomeGrupo}>
              <div className="sidebar-group-label">
                {labelsGrupo[nomeGrupo]}
              </div>
              {itens.map((item) => {
                const ativo = paginaAtual === item.id;
                return (
                  <button
                    key={item.id}
                    className={`sidebar-item ${ativo ? 'active' : ''}`}
                    onClick={() => lidarClique(item.id)}
                    title={recolhida ? item.label : undefined}
                  >
                    <item.icon className="icone" size={18} />
                    <span className="texto">{item.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      <div className="sidebar-footer">
        {!recolhida && (
          <button
            className="btn default"
            onClick={alternar}
            aria-label="Expandir barra lateral"
            title="Expandir barra lateral"
          >
            <Menu size={16} />
          </button>
        )}
      </div>
    </aside>
  );
}
