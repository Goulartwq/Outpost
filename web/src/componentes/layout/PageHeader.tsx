import { ReactNode } from 'react';

interface PageHeaderProps {
  titulo: string;
  descricao?: string;
  breadcrumbItens?: Array<{ label: string; link?: string }>;
  acoes?: ReactNode;
  classe?: string;
}

export default function PageHeader({
  titulo,
  descricao,
  breadcrumbItens,
  acoes,
  classe,
}: PageHeaderProps) {
  return (
    <header className={`page-header ${classe ?? ''}`}>
      <div className="conteudo-header">
        {breadcrumbItens && breadcrumbItens.length > 0 && (
          <div className="breadcrumb-wrapper">
            <nav aria-label="Localização">
              {breadcrumbItens.map((item, i) => {
                const ultimo = i === breadcrumbItens.length - 1;
                return (
                  <span key={item.label}>
                    {!ultimo && item.link ? (
                      <a href={item.link}>{item.label}</a>
                    ) : (
                      item.label
                    )}
                    {!ultimo && <span className="separador">/</span>}
                  </span>
                );
              })}
            </nav>
          </div>
        )}
        <div className="titulo-bloco">
          <h1>{titulo}</h1>
          {descricao && <p className="descricao">{descricao}</p>}
        </div>
      </div>
      {acoes && <div className="acoes-header">{acoes}</div>}
    </header>
  );
}
