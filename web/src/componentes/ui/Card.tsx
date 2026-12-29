import { ReactNode } from 'react';

interface CardProps {
  filhos?: ReactNode;
  classe?: string;
  compacto?: boolean;
}

export default function Card({
  filhos,
  classe,
  compacto,
}: CardProps) {
  return (
    <section
      className={`card ${compacto ? 'compact' : ''} ${classe ?? ''}`}
    >
      {filhos}
    </section>
  );
}
