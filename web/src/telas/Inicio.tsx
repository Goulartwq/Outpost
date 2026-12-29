import { useEffect, useState, useRef, useCallback } from 'react';
import { getHealth, conectarSSE } from '../api';
import {
  HealthResponse,
  Metricas,
  MetricaCpu,
} from '../tipos';

type EstadoConexao = 'conectando' | 'conectado' | 'desconectado' | 'erro';

/** Formata bytes em KiB, MiB, GiB (apenas na interface, conforme especificação). */
function formatarBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const tamanhos = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const valor = parseFloat((bytes / Math.pow(k, i)).toFixed(2));
  return `${valor} ${tamanhos[i]}`;
}

/** Cartão de uma métrica simples (RAM, swap, disco). */
function CartaoMetrica({
  titulo,
  valor,
  total,
  subtitulo,
}: {
  titulo: string;
  valor: string;
  total?: string;
  subtitulo?: string;
}) {
  const percentual = total && Number(total) > 0 ? (Number(valor.replace(/[^0-9.]/g, '')) / Number(total.replace(/[^0-9.]/g, ''))) * 100 : 0;
  return (
    <section className="cartao metrica">
      <h2>{titulo}</h2>
      <div className="valor-grande">{valor}</div>
      {total && (
        <div className="detalhe">
          Usado: {formatarBytes(Number(valor.replace(/[^0-9.]/g, '')))} de{' '}
          {formatarBytes(Number(total.replace(/[^0-9.]/g, '')))}
          ({percentual.toFixed(1)}%)
        </div>
      )}
      {subtitulo && <p className="subtitulo">{subtitulo}</p>}
    </section>
  );
}

/** Cartão de CPU com uso por núcleo. */
function CartaoCpu({ cpu }: { cpu: MetricaCpu }) {
  return (
    <section className="cartao metrica cpu">
      <h2>CPU</h2>
      <div className="valor-grande">{cpu.total.toFixed(1)}%</div>
      <div className="nucleos">
        {cpu.nucleos.map((uso, i) => (
          <div key={i} className="nucleo">
            <span className="rotulo-nucleo">Núcleo {i}</span>
            <span className="uso-nucleo">{uso.toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Inicio() {
  const [conexao, setConexao] = useState<EstadoConexao>('conectando');
  const [saude, setSaude] = useState<HealthResponse | null>(null);
  const [metricas, setMetricas] = useState<Metricas | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const fonteRef = useRef<EventSource | null>(null);

  useEffect(() => {
    let cancelado = false;

    async function carregarSaude() {
      try {
        const resposta = await getHealth();
        if (!cancelado) {
          setSaude(resposta);
          setConexao('conectado');
          setErro(null);
        }
      } catch (e) {
        if (!cancelado) {
          setConexao('erro');
          setErro(e instanceof Error ? e.message : 'Erro desconhecido');
        }
      }
    }

    carregarSaude();

    // Conecta ao SSE para receber métricas em tempo real.
    const fonte = conectarSSE((m: Metricas) => {
      if (!cancelado) {
        setMetricas(m);
        setConexao('conectado');
        setErro(null);
      }
    });
    fonteRef.current = fonte;

    return () => {
      cancelado = true;
      if (fonteRef.current) {
        fonteRef.current.close();
      }
    };
  }, []);

  const reconectar = useCallback(() => {
    setConexao('conectando');
    const fonte = conectarSSE((m: Metricas) => {
      setMetricas(m);
      setConexao('conectado');
      setErro(null);
    });
    fonteRef.current = fonte;
  }, []);

  return (
    <main className="tela-inicio">
      <h1>Polaris</h1>
      <p className="subtitulo">Monitor do PC — somente leitura</p>

      <section className="cartao conexao">
        <h2>Conexão</h2>
        <p className={`status ${conexao}`}>{conexao}</p>
        {erro && <p className="erro">{erro}</p>}
        {conexao === 'desconectado' && (
          <button className="botao" onClick={reconectar}>
            Reconectar
          </button>
        )}
      </section>

      {saude && (
        <section className="cartao saude">
          <h2>Estado do servidor</h2>
          <dl>
            <dt>Versão</dt>
            <dd>{saude.versao}</dd>
            <dt>Tempo ligado</dt>
            <dd>{saude.tempo_ligado_segundos} segundos</dd>
            <dt>Última coleta</dt>
            <dd>{saude.ultima_coleta ?? '—'}</dd>
          </dl>
        </section>
      )}

      {metricas && (
        <section className="grade-metricas">
          <CartaoCpu cpu={metricas.cpu} />
          <CartaoMetrica
            titulo="RAM"
            valor={formatarBytes(metricas.ram.usado)}
            total={formatarBytes(metricas.ram.total)}
            subtitulo={`Carga média: ${metricas.carga.map((c) => c.toFixed(2)).join(', ')}`}
          />
          <CartaoMetrica
            titulo="Swap"
            valor={formatarBytes(metricas.swap.usado)}
            total={formatarBytes(metricas.swap.total)}
          />
          {metricas.discos.map((d) => (
            <CartaoMetrica
              key={d.montagem}
              titulo={`Disco — ${d.montagem}`}
              valor={formatarBytes(d.usado)}
              total={formatarBytes(d.total)}
            />
          ))}
        </section>
      )}

      {!metricas && conexao !== 'erro' && (
        <section className="cartao vazio">
          <p>Aguardando métricas do servidor...</p>
        </section>
      )}
    </main>
  );
}
