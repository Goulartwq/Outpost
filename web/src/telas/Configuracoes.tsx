import { useState, useEffect, useCallback } from 'react';
import {
  getProxySaida,
  ligarProxySaida,
  desligarProxySaida,
  listarBackups,
  criarBackup,
  deletarBackup,
} from '../api';
import type { ProxySaidaResponse, BackupInfo } from '../tipos';
import { Server, RefreshCw, Save, Lock, ShieldAlert, Moon } from 'lucide-react';

function formatarBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const tamanhos = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const valor = parseFloat((bytes / Math.pow(k, i)).toFixed(2));
  return `${valor} ${tamanhos[i]}`;
}

function formatarData(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleString('pt-BR');
}

export default function Configuracoes() {
  const [proxy, setProxy] = useState<ProxySaidaResponse | null>(null);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  // Estados de confirmação para proxy de saída
  const [confirmandoLigar, setConfirmandoLigar] = useState(false);
  const [confirmandoDesligar, setConfirmandoDesligar] = useState(false);

  // Estados para backup
  const [criandoBackup, setCriandoBackup] = useState(false);
  const [senhaBackup, setSenhaBackup] = useState('');
  const [resultadoBackup, setResultadoBackup] = useState<{ arquivo: string; aviso: string } | null>(null);
  const [deletandoBackup, setDeletandoBackup] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [proxyResp, backupsResp] = await Promise.all([
        getProxySaida(),
        listarBackups(),
      ]);
      setProxy(proxyResp);
      setBackups(backupsResp.backups);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao carregar configurações');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function handleLigarProxy() {
    if (!confirmandoLigar) {
      setConfirmandoLigar(true);
      return;
    }
    try {
      const resultado = await ligarProxySaida(true);
      setProxy(resultado);
      setConfirmandoLigar(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao ligar proxy de saída');
      setConfirmandoLigar(false);
    }
  }

  async function handleDesligarProxy() {
    if (!confirmandoDesligar) {
      setConfirmandoDesligar(true);
      return;
    }
    try {
      const resultado = await desligarProxySaida(true);
      setProxy(resultado);
      setConfirmandoDesligar(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao desligar proxy de saída');
      setConfirmandoDesligar(false);
    }
  }

  function cancelarLigar() {
    setConfirmandoLigar(false);
  }

  function cancelarDesligar() {
    setConfirmandoDesligar(false);
  }

  async function handleCriarBackup() {
    if (!senhaBackup) {
      setErro('Digite a senha para criar o backup');
      return;
    }
    setCriandoBackup(true);
    setErro(null);
    try {
      const resultado = await criarBackup(senhaBackup);
      setResultadoBackup(resultado);
      setSenhaBackup('');
      // Recarrega a lista de backups
      const backupsResp = await listarBackups();
      setBackups(backupsResp.backups);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao criar backup');
    } finally {
      setCriandoBackup(false);
    }
  }

  async function handleDeletarBackup(arquivo: string) {
    if (!window.confirm(`Tem certeza que deseja deletar o backup "${arquivo}"?`)) {
      return;
    }
    setDeletandoBackup(arquivo);
    try {
      await deletarBackup(arquivo);
      setDeletandoBackup(null);
      const backupsResp = await listarBackups();
      setBackups(backupsResp.backups);
    } catch (e) {
      setDeletandoBackup(null);
      setErro(e instanceof Error ? e.message : 'Erro ao deletar backup');
    }
  }

  const estiloAvisoSeguranca = {
    backgroundColor: 'rgba(220, 38, 38, 0.05)',
    border: '1px solid #dc2626',
    borderRadius: 6,
    padding: 16,
    marginBottom: 16,
  } as React.CSSProperties;

  const estiloAvisoSucesso = {
    backgroundColor: 'rgba(22, 163, 74, 0.05)',
    border: '1px solid #16a34a',
    borderRadius: 6,
    padding: 16,
    marginBottom: 16,
  } as React.CSSProperties;

  const estiloDestaque = {
    marginTop: 16,
    fontSize: '0.875rem',
    color: '#a7abb2',
  } as React.CSSProperties;

  const estiloBotaoPequeno = {
    fontSize: '0.85rem',
    padding: '0.375rem 0.75rem',
  } as React.CSSProperties;

  return (
    <main className="tela-configuracoes">
      <h1>Configurações</h1>
      <p className="subtitulo">Proxy de saída, backup e preferências do 9Router</p>

      {erro && (
        <section className="cartao alertas">
          <h2>Erro</h2>
          <p className="erro">{erro}</p>
          <button className="botao" onClick={carregar}>
            Tentar novamente
          </button>
        </section>
      )}

      {/* Proxy de saída */}
      <section className="cartao">
        <div className="cabecale-processo">
          <h2>
            <Server size={20} /> Proxy de saída do 9Router
          </h2>
          <button className="botao" onClick={carregar} disabled={carregando}>
            {carregando ? 'Atualizando...' : (
              <>
                <RefreshCw size={16} /> Atualizar
              </>
            )}
          </button>
        </div>

        <p className="detalhe">
          O proxy de saída encaminha requisições do 9Router para provedores de IA.
          Somente o Outpost pode ligar/desligar este proxy.
        </p>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                backgroundColor: proxy?.ativo ? '#16a34a' : '#a7abb2',
                display: 'inline-block',
              }}
            />
            <span style={{ fontWeight: 600 }}>
              Estado: {proxy?.ativo ? 'Ativo' : 'Inativo'}
            </span>
          </div>
          <span style={{ fontSize: '0.875rem', color: '#a7abb2' }}>
            Gerenciado pelo Outpost: Sim
          </span>
        </div>

        {proxy && proxy.gerenciado_pelo_outpost ? (
          <>
            {proxy.ativo ? (
              <>
                <p className="detalhe" style={estiloDestaque}>
                  O proxy de saída está ativo. Desligar interromperá as requisições
                  de saída do 9Router.
                </p>
                {confirmandoDesligar ? (
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    <button
                      className="botao"
                      onClick={handleDesligarProxy}
                      disabled={deletandoBackup !== null}
                    >
                      Confirmar desligar
                    </button>
                    <button className="botao" onClick={cancelarDesligar}>
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button className="botao" onClick={handleDesligarProxy}>
                    Desligar proxy de saída
                  </button>
                )}
              </>
            ) : (
              <>
                <p className="detalhe" style={estiloDestaque}>
                  O proxy de saída está inativo. Ligar permitirá que o 9Router
                  encaminhe requisições para provedores de IA.
                </p>
                {confirmandoLigar ? (
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    <button
                      className="botao"
                      onClick={handleLigarProxy}
                      disabled={deletandoBackup !== null}
                    >
                      Confirmar ligar
                    </button>
                    <button className="botao" onClick={cancelarLigar}>
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button className="botao" onClick={handleLigarProxy}>
                    Ligar proxy de saída
                  </button>
                )}
              </>
            )}
          </>
        ) : (
          <p className="detalhe" style={estiloDestaque}>
            Este proxy não é gerenciado pelo Outpost. Não é possível ligar ou desligar.
          </p>
        )}
      </section>

      {/* Backup */}
      <section className="cartao">
        <div className="cabecale-processo">
          <h2>
            <Save size={20} /> Backup do 9Router
          </h2>
          <button className="botao" onClick={carregar} disabled={carregando}>
            {carregando ? 'Atualizando...' : (
              <>
                <RefreshCw size={16} /> Atualizar
              </>
            )}
          </button>
        </div>

        <div style={estiloAvisoSeguranca}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <ShieldAlert size={18} style={{ color: '#dc2626', marginTop: 2 }} />
            <div>
              <p style={{ margin: 0, fontWeight: 600, color: '#e6e7e9' }}>
                Aviso de segurança
              </p>
              <p style={{ margin: 0, fontSize: '0.875rem', color: '#a7abb2' }}>
                O arquivo de backup contém chaves e dados sensíveis do 9Router.
                Guarde-o em local seguro e não o compartilhe. A senha é usada
                apenas na hora de criar o backup e não é salva.
              </p>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 16, alignItems: 'center' }}>
          <input
            type="password"
            value={senhaBackup}
            onChange={(e) => setSenhaBackup(e.target.value)}
            placeholder="Senha para backup (não será salva)"
            className="input-busca"
            autoComplete="off"
            disabled={criandoBackup}
          />
          <button
            className="botao"
            onClick={handleCriarBackup}
            disabled={criandoBackup || !senhaBackup}
          >
            {criandoBackup ? 'Criando...' : (
              <>
                <Save size={16} /> Criar backup
              </>
            )}
          </button>
        </div>

        {resultadoBackup && (
          <div style={estiloAvisoSucesso}>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#e6e7e9' }}>
              Backup criado: <strong>{resultadoBackup.arquivo}</strong>
            </p>
            <p style={{ margin: 0, fontSize: '0.875rem', color: '#a7abb2' }}>
              {resultadoBackup.aviso}
            </p>
            <button
              className="botao"
              onClick={() => setResultadoBackup(null)}
              style={{ marginTop: 8, fontSize: '0.875rem' }}
            >
              Dispensar
            </button>
          </div>
        )}

        <p className="detalhe" style={{ marginBottom: 12 }}>
          Backups salvos em <code style={{ color: '#a7abb2' }}>dados/backups/</code>
          com permissão 600 (apenas o proprietário pode ler/escrever).
        </p>

        {backups.length > 0 ? (
          <table className="tabela-processos">
            <thead>
              <tr>
                <th>Arquivo</th>
                <th>Tamanho</th>
                <th>Criado em</th>
                <th>Ação</th>
              </tr>
            </thead>
            <tbody>
              {backups.map((b) => (
                <tr key={b.nome}>
                  <td>{b.nome}</td>
                  <td>{formatarBytes(b.tamanho_bytes)}</td>
                  <td>{formatarData(b.criado_em)}</td>
                  <td>
                    <button
                      className="botao"
                      onClick={() => handleDeletarBackup(b.nome)}
                      disabled={deletandoBackup === b.nome}
                      style={estiloBotaoPequeno}
                    >
                      {deletandoBackup === b.nome ? 'Deletando...' : 'Deletar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="vazio">Nenhum backup encontrado.</p>
        )}
      </section>

      {/* Preferências */}
      <section className="cartao">
        <div className="cabecale-processo">
          <h2>
            <Moon size={20} /> Preferências
          </h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Moon size={18} style={{ color: '#a7abb2' }} />
            <span>Tema escuro</span>
          </div>
          <span style={{ fontSize: '0.875rem', color: '#a7abb2' }}>Ativo</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', opacity: 0.5 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Moon size={18} style={{ color: '#a7abb2' }} />
            <span>Tema claro</span>
          </div>
          <span style={{ fontSize: '0.875rem', color: '#a7abb2' }}>Em breve</span>
        </div>

        <p className="detalhe" style={{ marginTop: 12 }}>
          O modo claro será disponibilizado em uma versão futura.
        </p>
      </section>

      {/* Informações do 9Router */}
      <section className="cartao">
        <div className="cabecale-processo">
          <h2>
            <Lock size={20} /> 9Router
          </h2>
        </div>

        <dl style={{ marginTop: 16, display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 8 }}>
          <dt>Endereço</dt>
          <dd>http://127.0.0.1:49374</dd>
          <dt>Porta</dt>
          <dd>49374</dd>
          <dt>Senha</dt>
          <dd>
            <span style={{ color: '#a7abb2', fontSize: '0.875rem' }}>
              Não salva em nenhum arquivo. Usada apenas em memória durante a sessão.
            </span>
          </dd>
        </dl>

        <p className="detalhe" style={{ marginTop: 16, gridColumn: '1 / -1' }}>
          Toda ação que altera algo usa POST, confere Host e Origin, e exige
          token de autenticação. Se o 9Router estiver fora do ar, o restante
          do app continua funcionando.
        </p>
      </section>
    </main>
  );
}
