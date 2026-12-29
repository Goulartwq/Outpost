import { useState } from 'react';
import Inicio from './telas/Inicio';
import MeuPc from './telas/MeuPc';
import Sistema from './telas/Sistema';
import Uso from './telas/Uso';
import Provedores from './telas/Provedores';
import Login from './telas/Login';
import BarraLateral from './componentes/BarraLateral';
import './estilos.css';

type Pagina = 'inicio' | 'meupc' | 'sistema' | 'uso' | 'provedores';

export default function App() {
  const [pagina, setPagina] = useState<Pagina>('inicio');
  // Token de autenticação do 9Router fica apenas em memória (estado do React).
  // Não é persistido em localStorage nem em qualquer arquivo.
  const [token, setToken] = useState<string | null>(null);

  const autenticado = token !== null;

  // Quando não autenticado, mostra apenas a tela de login (sem barra lateral).
  if (!autenticado) {
    return <div className="app"><Login onLogin={setToken} /></div>;
  }

  return (
    <div className="app">
      <BarraLateral
        paginaAtual={pagina}
        onNavegar={setPagina}
        autenticado={true}
        onLogout={() => setToken(null)}
      />
      <main className="conteudo">
        {pagina === 'inicio' ? (
          <Inicio />
        ) : pagina === 'meupc' ? (
          <MeuPc />
        ) : pagina === 'sistema' ? (
          <Sistema />
        ) : pagina === 'uso' ? (
          <Uso token={token} />
        ) : (
          <Provedores token={token} />
        )}
      </main>
    </div>
  );
}
