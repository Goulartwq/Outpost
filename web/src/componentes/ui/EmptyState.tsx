import { ReactNode } from 'react';

interface EmptyStateProps {
  mensagem: string;
  icone?: ReactNode;
  acao?: ReactNode;
  classe?: string;
}

export default function EmptyState({
  mensagem,
  icone,
  acao,
  classe,
}: EmptyStateProps) {
  return (
    <div
      className={`empty-state ${classe ?? ''}`}
      role="status"
      aria-label={mensagem}
    >
      {icone && <div className="icone-vazio">{icone}</div>}
      <p>{mensagem}</p>
      {acao && <div className="acao-vazio">{acao}</div>}
    </div>
  );
}
