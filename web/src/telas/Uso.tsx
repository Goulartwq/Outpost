import { useEffect, useState, useCallback } from 'react';
import {
  nineUsageSummary,
  nineUsageDaily,
  nineUsageModels,
} from '../api';
import { UsoResumo, UsoDiario, UsoModelo } from '../tipos';
import { RefreshCw, BarChart3, LayoutList, Clock } from 'lucide-react';

function formatarNumero(valor: number): string {
  return valor.toLocaleString('pt-BR');
}

function formatarMoeda(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export default function Uso({ token }: { token: string }) {
  const [resumo, setResumo] = useState<UsoResumo | null>(null);
  const [diario, setDiario] = useState<UsoDiario[]>([]);
  const [modelos, setModelos] = useState<UsoModelo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [r, d, m] = await Promise.all([
        nineUsageSummary(token),
        nineUsageDaily(token),
        nineUsageModels(token),
      ]);
      setResumo(r);
      setDiario(d);
      setModelos(m);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar dados de uso');
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <main className="tela-uso">
      <h1>Uso — 9Router</h1>
      <p className="subtitulo">
        Tokens de entrada e saída, pedidos e custo estimado
      </p>

      {erro && (
        <section className="cartao alertas">
          <h2>Erro</h2>
          <p className="erro">{erro}</p>
          <button className="botao" onClick={carregar}>
            Tentar novamente
          </button>
        </section>
      )}

      {resumo && (
        <>
          <section className="grade-metricas">
            <section className="cartao metrica">
              <h2>
                <BarChart3 size={20} /> Tokens entrada
              </h2>
              <div className="valor-grande">{formatarNumero(resumo.total_tokens_entrada)}</div>
              <div className="detalhe">Total de tokens de entrada</div>
            </section>
            <section className="cartao metrica">
              <h2>
                <BarChart3 size={20} /> Tokens saída
              </h2>
              <div className="valor-grande">{formatarNumero(resumo.total_tokens_saida)}</div>
              <div className="detalhe">Total de tokens de saída</div>
            </section>
            <section className="cartao metrica">
              <h2>
                <LayoutList size={20} /> Pedidos
              </h2>
              <div className="valor-grande">{formatarNumero(resumo.total_pedidos)}</div>
              <div className="detalhe">Total de requisições</div>
            </section>
            <section className="cartao metrica">
              <h2>
                <Clock size={20} /> Custo estimado
              </h2>
              <div className="valor-grande">{formatarMoeda(resumo.custo_estimado_total)}</div>
              <div className="detalhe">Estimado, não é fatura oficial</div>
            </section>
          </section>

          <section className="cartao">
            <div className="cabecale-processo">
              <h2>Uso diário</h2>
              <button className="botao" onClick={carregar} disabled={carregando}>
                {carregando ? 'Atualizando...' : (
                  <>
                    <RefreshCw size={16} /> Atualizar
                  </>
                )}
              </button>
            </div>
            {diario.length > 0 ? (
              <table className="tabela-processos">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Entrada</th>
                    <th>Saída</th>
                    <th>Pedidos</th>
                    <th>Custo est.</th>
                  </tr>
                </thead>
                <tbody>
                  {diario.map((d) => (
                    <tr key={d.data}>
                      <td>{d.data}</td>
                      <td>{formatarNumero(d.tokens_entrada)}</td>
                      <td>{formatarNumero(d.tokens_saida)}</td>
                      <td>{formatarNumero(d.pedidos)}</td>
                      <td>{formatarMoeda(d.custo_estimado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="vazio">Sem dados de uso diário.</p>
            )}
            <p className="detalhe">
              Última atualização:{' '}
              {new Date(resumo.atualizado_em).toLocaleString('pt-BR')}
            </p>
          </section>

          <section className="cartao">
            <div className="cabecale-processo">
              <h2>Por modelo</h2>
            </div>
            {modelos.length > 0 ? (
              <table className="tabela-processos">
                <thead>
                  <tr>
                    <th>Modelo</th>
                    <th>Provedor</th>
                    <th>Entrada</th>
                    <th>Saída</th>
                    <th>Pedidos</th>
                    <th>Custo est.</th>
                  </tr>
                </thead>
                <tbody>
                  {modelos.map((m) => (
                    <tr key={`${m.provedor}|${m.modelo}`}>
                      <td>{m.modelo}</td>
                      <td>{m.provedor}</td>
                      <td>{formatarNumero(m.tokens_entrada)}</td>
                      <td>{formatarNumero(m.tokens_saida)}</td>
                      <td>{formatarNumero(m.pedidos)}</td>
                      <td>{formatarMoeda(m.custo_estimado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="vazio">Sem dados de uso por modelo.</p>
            )}
          </section>

          <section className="cartao">
            <div className="cabecale-processo">
              <h2>Por provedor</h2>
            </div>
            {resumo.por_provedor.length > 0 ? (
              <table className="tabela-processos">
                <thead>
                  <tr>
                    <th>Provedor</th>
                    <th>Entrada</th>
                    <th>Saída</th>
                    <th>Pedidos</th>
                    <th>Custo est.</th>
                  </tr>
                </thead>
                <tbody>
                  {resumo.por_provedor.map((p) => (
                    <tr key={p.provedor_id}>
                      <td>{p.provedor_nome}</td>
                      <td>{formatarNumero(p.tokens_entrada)}</td>
                      <td>{formatarNumero(p.tokens_saida)}</td>
                      <td>{formatarNumero(p.pedidos)}</td>
                      <td>{formatarMoeda(p.custo_estimado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="vazio">Sem dados por provedor.</p>
            )}
          </section>
        </>
      )}

      {!resumo && !erro && (
        <section className="cartao vazio">
          <p>Carregando dados de uso...</p>
        </section>
      )}
    </main>
  );
}
