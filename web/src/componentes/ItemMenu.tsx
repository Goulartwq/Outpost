import { LucideProps } from 'lucide-react';

interface ItemMenuProps {
  /** Ícone do Lucide (componente) */
  Icon?: React.ComponentType<LucideProps>;
  /** Texto exibido no item */
  label: string;
  /** Se o item está ativo */
  ativo: boolean;
  /** Se a barra lateral está recolhida */
  recolhida: boolean;
  /** Função chamada ao clicar */
  onClick: () => void;
}

export default function ItemMenu({
  Icon,
  label,
  ativo,
  recolhida,
  onClick,
}: ItemMenuProps) {
  return (
    <button
      className={`item-menu ${ativo ? 'ativo' : ''}`}
      onClick={onClick}
      title={recolhida ? label : undefined}
    >
      {Icon && <span className="icone-menu"><Icon size={20} /></span>}
      {!recolhida && <span className="texto-menu">{label}</span>}
    </button>
  );
}
