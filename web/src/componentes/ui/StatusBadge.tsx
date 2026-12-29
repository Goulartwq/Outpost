import { ReactNode } from 'react';

type StatusVariante = 'ok' | 'warn' | 'error' | 'default';

interface StatusBadgeProps {
  rotulo: string;
  variante?: StatusVariante;
  classe?: string;
}

export default function StatusBadge({
  rotulo,
  variante = 'default',
  classe,
}: StatusBadgeProps) {
  return (
    <span
      className={`status-badge ${variante} ${classe ?? ''}`}
      role="status"
      aria-label={rotulo}
    >
      <span className="ponto" aria-hidden="true" />
      {rotulo}
    </span>
  );
}
