import { ReactNode } from 'react';

interface CardProps {
  children?: ReactNode;
  classe?: string;
  compacto?: boolean;
}

export default function Card({
  children,
  classe,
  compacto,
}: CardProps) {
  return (
    <section
      className={`card ${compacto ? 'compact' : ''} ${classe ?? ''}`}
    >
      {children}
    </section>
  );
}
