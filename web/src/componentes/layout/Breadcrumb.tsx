import { ChevronRight } from 'lucide-react';

interface ItemBreadcrumb {
  label: string;
  link?: string;
}

interface BreadcrumbProps {
  itens: ItemBreadcrumb[];
  classe?: string;
}

export default function Breadcrumb({
  itens,
  classe,
}: BreadcrumbProps) {
  return (
    <nav className={`breadcrumb ${classe ?? ''}`} aria-label="Localização">
      {itens.map((item, i) => {
        const ultimo = i === itens.length - 1;
        return (
          <span key={item.label} className="item-breadcrumb">
            {!ultimo && item.link ? (
              <a href={item.link}>{item.label}</a>
            ) : (
              <span>{item.label}</span>
            )}
            {!ultimo && <ChevronRight size={12} className="separador" />}
          </span>
        );
      })}
    </nav>
  );
}
