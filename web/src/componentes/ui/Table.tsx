import { ReactNode } from 'react';

interface Coluna {
  chave: string;
  rotulo: string;
  largura?: string;
  alinhar?: 'esquerda' | 'centro' | 'direita';
  classe?: string;
}

interface Linha {
  id: string | number;
  celulas: Record<string, ReactNode>;
}

interface TableProps {
  colunas: Coluna[];
  linhas: Linha[];
  classe?: string;
  linhaVazia?: string;
}

export default function Table({
  colunas,
  linhas,
  classe,
  linhaVazia = 'Nenhum dado disponível',
}: TableProps) {
  if (linhas.length === 0) {
    return (
      <div className="table-wrapper">
        <table className={`table ${classe ?? ''}`}>
          <tbody>
            <tr>
              <td
                colSpan={colunas.length}
                className="vazio-table"
              >
                {linhaVazia}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="table-wrapper">
      <table className={`table ${classe ?? ''}`}>
        <thead>
          <tr>
            {colunas.map((c) => (
              <th key={c.chave} style={{ width: c.largura }} className={c.classe ?? ''}>
                {c.rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.id}>
              {colunas.map((c) => (
                <td key={c.chave} className={c.classe ?? ''}>
                  {l.celulas[c.chave]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
