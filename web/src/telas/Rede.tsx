import { useEffect, useState, useCallback } from 'react';
import { getRedeServicos, getRedeInterfaces } from '../api';
import type { RedeServico, RedeInterface, EstadoServico } from '../tipos';
import { Server, RefreshCw, Network } from 'lucide-react';

function corEstado(estado: EstadoServico): string {
  switch (estado) {
    case 'rodando':
      return '#16a34a';
    case 'parado':
      return '#dc2626';
    default:
      return '#a7abb2';
  }
}

function formatarBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const tamanhos = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const valor = parseFloat((bytes / Math.pow(k, i)).toFixed(2));
  return `${valor} ${tamanhos[i]}`;
}

export default function Rede() {
  const [servicos, setServicos] = useState<RedeServico[]>([]);
  const [interfaces, setInterfaces] = useState<RedeInterface[]>([]);
  const [ipPrincipal, setIpPrincipal] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [respostaServicos, respostaInterfaces] = await Promise.all([
        getRedeServicos(),
        getRedeInterfaces(),
      ]);
      setServicos(respostaServicos.servicos);
      setInterfaces(respostaInterfaces.interfaces);
      setIpPrincipal(respostaInterfaces.ip_principal);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar dados de rede');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  return (
    <main className="tela-rede">
      <h1>Rede</h1>
      <p className="subtitulo">
        Serviços e interfaces de rede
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

      {/* Serviços */}
      <section className="cartao">
        <div className="cabecale-processo">
          <h2>
            <Server size={20} /> Serviços
          </h2>
          <button className="botao" onClick={carregar} disabled={carregando}>
            {carregando ? 'Atualizando...' : (
              <>
                <RefreshCw size={16} /> Atualizar
              </>
            )}
          </button>
        </div>
        <table className="tabela-processos">
          <thead>
            <tr>
              <th>Serviço</th>
              <th>Endereço</th>
              <th>Estado</th>
              <th>Gerenciado pelo Outpost</th>
            </tr>
          </thead>
          <tbody>
            {servicos.length > 0 ? (
              servicos.map((s) => (
                <tr key={`${s.nome}:${s.porta}`}>
                  <td>{s.nome}</td>
                  <td>
                    {s.porta > 0 ? `${s.endereco}:${s.porta}` : 'não configurado'}
                  </td>
                  <td>
                    <span style={{ color: corEstado(s.estado), fontWeight: 600 }}>
                      {s.estado}
                    </span>
                  </td>
                  <td>{s.gerenciado_pelo_outpost ? 'Sim' : 'Não'}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="vazio">
                  Nenhum serviço encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <p className="detalhe">
          O estado vem de uma verificação real (conexão TCP), não do clique no
          botão. Serviços que o Outpost não iniciou só podem ser observados,
          não desligados.
        </p>
      </section>

      {/* Interfaces de rede */}
      <section className="cartao">
        <div className="cabecale-processo">
          <h2>
            <Network size={20} /> Interfaces de rede
          </h2>
        </div>
        {ipPrincipal && (
          <div className="detalhe" style={{ marginBottom: '0.75rem' }}>
            IP principal:{' '}
            <strong style={{ color: '#e6e7e9' }}>{ipPrincipal}</strong>
          </div>
        )}
        {interfaces.length > 0 ? (
          <table className="tabela-processos">
            <thead>
              <tr>
                <th>Interface</th>
                <th>IP</th>
                <th>Estado</th>
                <th>Recebido</th>
                <th>Enviado</th>
              </tr>
            </thead>
            <tbody>
              {interfaces.map((iface) => (
                <tr key={iface.nome}>
                  <td>{iface.nome}</td>
                  <td>{iface.ip ?? '—'}</td>
                  <td>
                    <span style={{ color: '#16a34a', fontWeight: 600 }}>
                      ativo
                    </span>
                  </td>
                  <td>{formatarBytes(iface.rx_bytes)}</td>
                  <td>{formatarBytes(iface.tx_bytes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="vazio">Nenhuma interface de rede encontrada.</p>
        )}
      </section>

      {!servicos.length && !interfaces.length && !erro && !carregando && (
        <section className="cartao vazio">
          <p>Nenhum dado de rede disponível.</p>
        </section>
      )}
    </main>
  );
}
