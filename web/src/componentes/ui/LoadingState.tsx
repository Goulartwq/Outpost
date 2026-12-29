import { ReactNode } from 'react';

interface LoadingStateProps {
  mensagem?: string;
  classe?: string;
  children?: ReactNode;
}

export default function LoadingState({
  mensagem = 'Carregando...',
  classe,
  children,
}: LoadingStateProps) {
  return (
    <div
      className={`loading-state ${classe ?? ''}`}
      role="status"
      aria-label={mensagem}
    >
      <div className="spinner-grande" aria-hidden="true" />
      <p>{mensagem}</p>
      {children && <div className="filhos-loading">{children}</div>}
    </div>
  );
}
