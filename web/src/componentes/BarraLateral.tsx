import { LayoutDashboard, Monitor, Terminal, Menu, X } from 'lucide-react';
import { useMenuState } from '../hooks/useMenuState';
import ItemMenu from './ItemMenu';

/** Itens de navegação disponíveis (só telas já implementadas). */
const ITENS_MENU = [
  { label: 'Início', id: 'inicio', Icon: LayoutDashboard },
  { label: 'Meu PC', id: 'meupc', Icon: Monitor },
  { label: 'Sistema', id: 'sistema', Icon: Terminal },
] as const;

/** Barra lateral recolhível com menu de navegação. */
export default function BarraLateral({
  paginaAtual,
  onNavegar,
}: {
  paginaAtual: 'inicio' | 'meupc' | 'sistema';
  onNavegar: (pagina: 'inicio' | 'meupc' | 'sistema') => void;
}) {
  const { aberta, alternar } = useMenuState();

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
        {ITENS_MENU.map((item) => (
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
    </aside>
  );
}
