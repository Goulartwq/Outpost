import { ReactNode } from 'react';

interface LoadingStateProps {
  mensagem?: string;
  classe?: string;
}

export default function LoadingState({
  mensagem = 'Carregando...',
  classe,
}: LoadingStateProps) {
  return (
    <div
      className={`loading-state ${classe ?? ''}`}
      role="status"
      aria-label={mensagem}
    >
      <div className="spinner-grande" aria-hidden="true" />
      <p>{mensagem}</p>
    </div>
  );
}
