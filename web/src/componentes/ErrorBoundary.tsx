import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  filhos: ReactNode;
}

interface State {
  temErro: boolean;
  erro: Error | null;
  info: string | null;
}

/**
 * Error Boundary: captura erros de renderização nos componentes filhos
 * e exibe uma mensagem na tela em vez de ficar em branco/cinza.
 */
export default class ErrorBoundary extends Component<Props, State> {
  estado: State = {
    temErro: false,
    erro: null,
    info: null,
  };

  static getDerivedStateFromError(erro: Error): State {
    return { temErro: true, erro };
  }

  componentDidCatch(erro: Error, info: ErrorInfo) {
    this.setState({ info: info.componentStack ?? null });
    console.error('Erro capturado pelo ErrorBoundary:', erro, info);
  }

  render() {
    if (this.estado.temErro) {
      return (
        <main className="tela-erro">
          <h1>Erro na tela</h1>
          <p className="subtitulo">Ocorreu um erro ao renderizar esta página.</p>
          <section className="cartao alertas">
            <h2>Detalhes</h2>
            <p className="erro">{this.estado.erro?.message ?? 'Erro desconhecido'}</p>
            {this.estado.info && (
              <details style={{ marginTop: '0.5rem' }}>
                <summary>Stack trace</summary>
                <pre style={{ whiteSpace: 'pre-wrap', fontSize: '0.75rem', color: '#a7abb2' }}>
                  {this.estado.info}
                </pre>
              </details>
            )}
          </section>
          <button className="botao" onClick={() => window.location.reload()}>
            Recarregar aplicativo
          </button>
        </main>
      );
    }
    return this.props.filhos;
  }
}
