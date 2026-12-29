import { useState } from 'react';
import Inicio from './telas/Inicio';
import MeuPc from './telas/MeuPc';
import Sistema from './telas/Sistema';
import BarraLateral from './componentes/BarraLateral';
import './estilos.css';

type Pagina = 'inicio' | 'meupc' | 'sistema';

export default function App() {
  const [pagina, setPagina] = useState<Pagina>('inicio');

  return (
    <div className="app">
      <BarraLateral paginaAtual={pagina} onNavegar={setPagina} />
      <main className="conteudo">
        {pagina === 'inicio' ? <Inicio /> : pagina === 'meupc' ? <MeuPc /> : <Sistema />}
      </main>
    </div>
  );
}
