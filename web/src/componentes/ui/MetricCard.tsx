import { ReactNode } from 'react';

interface MetricCardProps {
  rotulo: string;
  valor: string | number;
  detalhe?: string;
  classe?: string;
  filhos?: ReactNode;
}

export default function MetricCard({
  rotulo,
  valor,
  detalhe,
  classe,
  filhos,
}: MetricCardProps) {
  return (
    <section className={`metric-card ${classe ?? ''}`}>
      <div className="rotulo">{rotulo}</div>
      <div className="valor">{valor}</div>
      {detalhe && <div className="detalhe">{detalhe}</div>}
      {filhos && filhos}
    </section>
  );
}
