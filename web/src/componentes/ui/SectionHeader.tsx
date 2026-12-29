import { ReactNode } from 'react';

interface SectionHeaderProps {
  titulo: string;
  descricao?: string;
  acoes?: ReactNode;
  classe?: string;
}

export default function SectionHeader({
  titulo,
  descricao,
  acoes,
  classe,
}: SectionHeaderProps) {
  return (
    <header className={`section-header ${classe ?? ''}`}>
      <div>
        <h2>{titulo}</h2>
        {descricao && <p className="descricao">{descricao}</p>}
      </div>
      {acoes && <div className="acoes">{acoes}</div>}
    </header>
  );
}
