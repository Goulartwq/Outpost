import { useState } from 'react';
import { LogIn, AlertCircle } from 'lucide-react';
import { login } from '../api';

export default function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);
    try {
      const { token } = await login();
      // Token fica apenas em memória (estado do React). Não é salvo em localStorage nem em arquivo.
      onLogin(token);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro ao fazer login');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="tela-login">
      <div className="login-card">
        <div className="login-header">
          <LogIn size={32} />
          <h1>Polaris — Monitor do PC</h1>
        </div>
        <p className="subtitulo">Acesso ao Polaris — sem senha, basta entrar</p>

        <form onSubmit={handleSubmit} className="login-form">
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
          O acesso é local ao aplicativo. Não há senha nem transmissão de credenciais pela rede.
        </p>
      </div>
    </main>
  );
}
