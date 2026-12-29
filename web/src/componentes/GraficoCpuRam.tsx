import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { AmostraHistoricoResponse } from '../tipos';

/** Formata o timestamp Unix (segundos) em HH:MM. */
function formatarHora(unixSegundos: number): string {
  const data = new Date(unixSegundos * 1000);
  return data.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

interface GraficoCpuRamProps {
  amostras: AmostraHistoricoResponse[];
}

export default function GraficoCpuRam({ amostras }: GraficoCpuRamProps) {
  if (amostras.length === 0) {
    return (
      <div className="cartao vazio">
        <p>Aguardando dados de histórico...</p>
      </div>
    );
  }

  // Converte amostras para o formato do Recharts.
  const dadosComRam = amostras.map((a) => ({
    hora: formatarHora(a.minuto),
    cpu: a.cpu,
    // ram_usada está em bytes; sem o total não dá percentual.
    // Usamos 0 como placeholder se não houver referência de total.
    ram: 0,
  }));

  return (
    <section className="cartao">
      <h2>Gráfico — CPU e RAM (últimos minutos)</h2>
      <div className="container-grafico">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={dadosComRam}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="hora" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="cpu" stroke="#2563eb" name="CPU (%)" />
            <Line type="monotone" dataKey="ram" stroke="#10b981" name="RAM (%)" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
