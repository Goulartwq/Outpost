import { useEffect, useState, useCallback } from 'react';
import { nineProviders } from '../api';
import { Provedor } from '../tipos';
import { Server, RefreshCw } from 'lucide-react';

export default function Provedores({ token }: { token: string }) {
  const [provedores, setProvedores] = useState<Provedor[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await nineProviders(token);
      setProvedores(lista);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar provedores');
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  function corEstado(estado: Provedor['estado']): string {
    switch (estado) {
      case 'ativo':
        return '#16a34a';
      case 'erro':
        return '#dc2626';
      default:
        return '#a7abb2';
    }
  }

  return (
    <main className="tela-provedores">
      <h1>Provedores — 9Router</h1>
      <p className="subtitulo">
        Lista de provedores conectados, com estado e modelos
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

      <section className="cartao">
        <div className="cabecale-processo">
          <h2>
            <Server size={20} /> Provedores
          </h2>
          <button className="botao" onClick={carregar}>
            <RefreshCw size={16} /> Atualizar
          </button>
        </div>
        {provedores.length > 0 ? (
          <table className="tabela-processos">
            <thead>
              <tr>
                <th>Provedor</th>
                <th>Estado</th>
                <th>Modelos</th>
                <th>Habilitado</th>
              </tr>
            </thead>
            <tbody>
              {provedores.map((p) => (
                <tr key={p.id}>
                  <td>{p.nome}</td>
                  <td>
                    <span style={{ color: corEstado(p.estado), fontWeight: 600 }}>
                      {p.estado}
                    </span>
                  </td>
                  <td>{p.modelos.join(', ') || '—'}</td>
                  <td>{p.habilitado ? 'Sim' : 'Não'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="vazio">Nenhum provedor encontrado.</p>
        )}
      </section>

      {!provedores.length && !erro && !carregando && (
        <section className="cartao vazio">
          <p>Nenhum provedor disponível no 9Router.</p>
        </section>
      )}
    </main>
  );
}
