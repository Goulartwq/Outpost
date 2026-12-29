import { ReactNode } from 'react';

interface ErrorStateProps {
  mensagem: string;
  detalhe?: string;
  onTentarNovamente?: () => void;
  classe?: string;
}

export default function ErrorState({
  mensagem,
  detalhe,
  onTentarNovamente,
  classe,
}: ErrorStateProps) {
  return (
    <div
      className={`error-state ${classe ?? ''}`}
      role="alert"
      aria-label={mensagem}
    >
      <p className="mensagem-erro">{mensagem}</p>
      {detalhe && <p className="detalhe-erro">{detalhe}</p>}
      {onTentarNovamente && (
        <button
          className="btn default"
          onClick={onTentarNovamente}
          aria-label="Tentar novamente"
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}
