import { useState } from 'react';
import VisaoGeral from './telas/VisaoGeral';
import MeuPc from './telas/MeuPc';
import Sistema from './telas/Sistema';
import Uso from './telas/Uso';
import Provedores from './telas/Provedores';
import Rede from './telas/Rede';
import Configuracoes from './telas/Configuracoes';
import Polaris from './telas/Polaris';
import ProjetosAtividades from './telas/ProjetosAtividades';
import Login from './telas/Login';
import BarraLateral from './componentes/BarraLateral';
import ErrorBoundary from './componentes/ErrorBoundary';
import type { Pagina } from './tipos';
import './estilos.css';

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
        <ErrorBoundary>
          {pagina === 'inicio' ? (
            <VisaoGeral />
          ) : pagina === 'meupc' ? (
            <MeuPc />
          ) : pagina === 'sistema' ? (
            <Sistema />
          ) : pagina === 'uso' ? (
            <Uso token={token} />
          ) : pagina === 'provedores' ? (
            <Provedores token={token} />
          ) : pagina === 'rede' ? (
            <Rede />
          ) : pagina === 'polaris' ? (
            <Polaris />
          ) : pagina === 'projetos' || pagina === 'atividades' ? (
            <ProjetosAtividades />
          ) : (
            <Configuracoes />
          )}
        </ErrorBoundary>
      </main>
    </div>
  );
}
