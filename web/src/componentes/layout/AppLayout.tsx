import { useState, useCallback } from 'react';
import AppSidebar from './AppSidebar';
import PageHeader from './PageHeader';
import AppDrawer from './AppDrawer';

interface AppLayoutProps {
  paginaAtual: string;
  onNavegar: (pagina: string) => void;
  filhos: React.ReactNode;
  drawerAberto?: boolean;
  onFecharDrawer?: () => void;
  drawerTitulo?: string;
  drawerFilhos?: React.ReactNode;
  paginaLabel?: string;
  paginaDescricao?: string;
  paginaBreadcrumb?: Array<{ label: string; link?: string }>;
}

export default function AppLayout({
  paginaAtual,
  onNavegar,
  filhos,
  drawerAberto = false,
  onFecharDrawer,
  drawerTitulo,
  drawerFilhos,
  paginaLabel,
  paginaDescricao,
  paginaBreadcrumb,
}: AppLayoutProps) {
  const [aberta, setAberta] = useState(true);

  const alternarSidebar = useCallback(() => {
    setAberta((a) => !a);
  }, []);

  const lidarNavegar = useCallback(
    (pagina: string) => {
      onNavegar(pagina);
    },
    [onNavegar]
  );

  return (
    <div className="app-layout">
      <AppSidebar
        paginaAtual={paginaAtual as any}
        onNavegar={lidarNavegar}
        aberta={aberta}
        alternar={alternarSidebar}
      />

      <div className="app-conteudo">
        <PageHeader
          titulo={paginaLabel ?? 'Página'}
          descricao={paginaDescricao}
          breadcrumbItens={paginaBreadcrumb}
        />
        <main className="page-content">{filhos}</main>
      </div>

      {drawerAberto && drawerFilhos && (
        <AppDrawer
          aberto={drawerAberto}
          onFechar={onFecharDrawer ?? (() => {})}
          titulo={drawerTitulo}
        >
          {drawerFilhos}
        </AppDrawer>
      )}
    </div>
  );
}
