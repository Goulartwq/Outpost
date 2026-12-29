import { ReactNode } from 'react';

interface InputProps {
  id: string;
  label?: string;
  tipo?: string;
  valor?: string;
  placeholder?: string;
  desabilitado?: boolean;
  erro?: string;
  classe?: string;
  onChange?: (valor: string) => void;
  icone?: ReactNode;
}

export default function Input({
  id,
  label,
  tipo = 'text',
  valor,
  placeholder,
  desabilitado = false,
  erro,
  classe,
  onChange,
  icone,
}: InputProps) {
  return (
    <div className={`input-group ${classe ?? ''}`}>
      {label && (
        <label htmlFor={id} className="input-label">
          {label}
        </label>
      )}
      <div className="input-wrapper">
        {icone && <span className="input-icone">{icone}</span>}
        <input
          id={id}
          type={tipo}
          value={valor ?? ''}
          placeholder={placeholder}
          disabled={desabilitado}
          onChange={(e) => onChange?.(e.target.value)}
          className={`input ${erro ? 'com-erro' : ''}`}
        />
      </div>
      {erro && <span className="input-erro">{erro}</span>}
    </div>
  );
}
