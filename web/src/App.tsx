import { useState } from 'react';
import Inicio from './telas/Inicio';
import MeuPc from './telas/MeuPc';
import BarraLateral from './componentes/BarraLateral';
import './estilos.css';

type Pagina = 'inicio' | 'meupc';

export default function App() {
  const [pagina, setPagina] = useState<Pagina>('inicio');

  return (
    <div className="app">
      <BarraLateral paginaAtual={pagina} onNavegar={setPagina} />
      <main className="conteudo">
        {pagina === 'inicio' ? <Inicio /> : <MeuPc />}
      </main>
    </div>
  );
}
