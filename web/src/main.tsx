import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './estilos.css';
import { logErroFrontend } from './api';

// Captura erros não tratados do React/JavaScript e envia para o log do backend (Tauri).
function capturarErro(mensagem: string, fonte?: string, lineno?: number, colno?: number, erro?: Error) {
  const stack = erro?.stack ?? `${fonte}:${lineno}:${colno}`;
  logErroFrontend(mensagem, stack);
}

window.onerror = (mensagem, fonte, linha, coluna, erro) => {
  capturarErro(String(mensagem), fonte, linha, coluna, erro);
  return false;
};

window.addEventListener('unhandledrejection', (evento) => {
  const motivo = evento.reason;
  const mensagem = motivo instanceof Error ? motivo.message : String(motivo);
  const stack = motivo instanceof Error ? motivo.stack : undefined;
  capturarErro(mensagem, undefined, undefined, undefined, motivo);
  evento.preventDefault();
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
