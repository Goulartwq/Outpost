import { useState } from 'react';
import { Lock, LogIn, AlertCircle } from 'lucide-react';
import { nineLogin } from '../api';

export default function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);
    try {
      const { token } = await nineLogin(senha);
      // Token fica apenas em memora (estado do React). Nao e salvo em localStorage nem em arquivo.
      onLogin(token);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao fazer login no 9Router');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="tela-login">
      <div className="login-card">
        <div className="login-header">
          <Lock size={32} />
          <h1>Polaris — 9Router</h1>
        </div>
        <p className="subtitulo">Acesso ao 9Router — somente leitura</p>

        <form onSubmit={handleSubmit} className="login-form">
          <label className="label">Senha do 9Router</label>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            placeholder="••••••••"
            className="input-senha"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          {erro && (
            <div className="erro">
              <AlertCircle size={16} /> {erro}
            </div>
          )}
          <button type="submit" className="botao-login" disabled={carregando}>
            {carregando ? (
              <span>Entrando...</span>
            ) : (
              <>
                <LogIn size={16} /> Entrar
              </>
            )}
          </button>
        </form>

        <p className="aviso">
          A senha fica apenas em memora deste navegador. Nao e salva em arquivo, no banco de dados nem em localStorage.
        </p>
      </div>
    </main>
  );
}
