import { ReactNode } from 'react';

interface SectionHeaderProps {
  titulo: string;
  descricao?: string;
  acoes?: ReactNode;
  classe?: string;
  children?: ReactNode;
}

export default function SectionHeader({
  titulo,
  descricao,
  acoes,
  classe,
  children,
}: SectionHeaderProps) {
  return (
    <header className={`section-header ${classe ?? ''}`}>
      <div>
        <h2>{titulo}</h2>
        {descricao && <p className="descricao">{descricao}</p>}
        {children && <div className="filhos-section">{children}</div>}
      </div>
      {acoes && <div className="acoes">{acoes}</div>}
    </header>
  );
}
