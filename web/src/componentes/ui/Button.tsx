import { ReactNode } from 'react';

type ButtonVariante = 'default' | 'primary' | 'danger' | 'icon';
type ButtonTamanho = 'pequeno' | 'medio' | 'grande';

interface ButtonProps {
  children?: ReactNode;
  variante?: ButtonVariante;
  tamanho?: ButtonTamanho;
  desabilitado?: boolean;
  carregando?: boolean;
  classe?: string;
  onClick?: () => void;
  tipo?: 'button' | 'submit' | 'reset';
  icone?: ReactNode;
}

export default function Button({
  children,
  variante = 'default',
  tamanho = 'medio',
  desabilitado = false,
  carregando = false,
  classe,
  onClick,
  tipo = 'button',
  icone,
}: ButtonProps) {
  if (carregando) {
    return (
      <button
        type={tipo}
        disabled
        className={`btn ${variante} ${tamanho} ${classe ?? ''} carregando`}
        aria-label="Processando"
      >
        <span className="spinner" aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type={tipo}
      disabled={desabilitado}
      onClick={onClick}
      className={`btn ${variante} ${tamanho} ${classe ?? ''}`}
    >
      {icone && <span className="icone-botao">{icone}</span>}
      {children}
    </button>
  );
}
