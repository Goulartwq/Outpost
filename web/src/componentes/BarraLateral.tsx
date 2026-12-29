import {
  LayoutDashboard,
  Monitor,
  Terminal,
  Menu,
  X,
  LogOut,
  Banknote,
  Server,
  Network,
  Settings,
} from 'lucide-react';
import { useMenuState } from '../hooks/useMenuState';
import ItemMenu from './ItemMenu';
import type { Pagina } from '../tipos';

/** Itens de navegação disponíveis (só telas já implementadas). */
const ITENS_MENU_BASE = [
  { label: 'Início', id: 'inicio' as Pagina, Icon: LayoutDashboard },
  { label: 'Meu PC', id: 'meupc' as Pagina, Icon: Monitor },
  { label: 'Sistema', id: 'sistema' as Pagina, Icon: Terminal },
  { label: 'Rede', id: 'rede' as Pagina, Icon: Network },
] as const;

/** Itens que aparecem somente após autenticação no 9Router. */
const ITENS_MENU_IA = [
  { label: 'Uso', id: 'uso' as Pagina, Icon: Banknote },
  { label: 'Provedores', id: 'provedores' as Pagina, Icon: Server },
] as const;

/** Itens do rodapé (sempre visíveis quando autenticado). */
const ITENS_MENU_RODA_PE = [
  { label: 'Configurações', id: 'configuracoes' as Pagina, Icon: Settings },
] as const;

export default function BarraLateral({
  paginaAtual,
  onNavegar,
  autenticado,
  onLogout,
}: {
  paginaAtual: Pagina;
  onNavegar: (pagina: Pagina) => void;
  autenticado: boolean;
  onLogout: () => void;
}) {
  const { aberta, alternar } = useMenuState();

  const itens = autenticado ? [...ITENS_MENU_BASE, ...ITENS_MENU_IA] : ITENS_MENU_BASE;

  return (
    <aside className={`barra-lateral ${aberta ? 'aberta' : 'fechada'}`}>
      {/* Botão de toggle (sempre visível) */}
      <button
        className="botao-toggle"
        onClick={alternar}
        title={aberta ? 'Ocultar menu' : 'Mostrar menu'}
      >
        {aberta ? <X size={18} /> : <Menu size={18} />}
      </button>

      {/* Lista de itens do menu */}
      <nav className="menu-lista">
        {itens.map((item) => (
          <ItemMenu
            key={item.id}
            Icon={item.Icon}
            label={item.label}
            ativo={paginaAtual === item.id}
            recolhida={!aberta}
            onClick={() => onNavegar(item.id)}
          />
        ))}
      </nav>

      {/* Itens do rodapé (só quando autenticado) */}
      {autenticado && (
        <>
          <nav className="menu-lista" style={{ marginTop: 'auto' }}>
            {ITENS_MENU_RODA_PE.map((item) => (
              <ItemMenu
                key={item.id}
                Icon={item.Icon}
                label={item.label}
                ativo={paginaAtual === item.id}
                recolhida={!aberta}
                onClick={() => onNavegar(item.id)}
              />
            ))}
          </nav>

          {/* Botão de sair */}
          <button
            className="item-menu"
            onClick={onLogout}
            title="Sair do 9Router"
          >
            <span className="icone-menu"><LogOut size={20} /></span>
            {!aberta && <span className="texto-menu">Sair</span>}
          </button>
        </>
      )}
    </aside>
  );
}
