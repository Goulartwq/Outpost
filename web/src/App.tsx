import { useState } from 'react';
import Inicio from './telas/Inicio';
import MeuPc from './telas/MeuPc';
import './estilos.css';

type Pagina = 'inicio' | 'meupc';

export default function App() {
  const [pagina, setPagina] = useState<Pagina>('inicio');

  return (
    <div className="app">
      <nav className="menu">
        <button
          className={`botao-nav ${pagina === 'inicio' ? 'ativo' : ''}`}
          onClick={() => setPagina('inicio')}
        >
          Início
        </button>
        <button
          className={`botao-nav ${pagina === 'meupc' ? 'ativo' : ''}`}
          onClick={() => setPagina('meupc')}
        >
          Meu PC
        </button>
      </nav>

      {pagina === 'inicio' ? <Inicio /> : <MeuPc />}
    </div>
  );
}
