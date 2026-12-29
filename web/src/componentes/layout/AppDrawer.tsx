import { useEffect, useCallback } from 'react';
import { X } from 'lucide-react';

interface AppDrawerProps {
  aberto: boolean;
  onFechar: () => void;
  titulo?: string;
  classe?: string;
  filhos: React.ReactNode;
}

export default function AppDrawer({
  aberto,
  onFechar,
  titulo,
  classe,
  filhos,
}: AppDrawerProps) {
  const lidarTecla = useCallback(
    (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') {
        onFechar();
      }
    },
    [onFechar]
  );

  useEffect(() => {
    document.addEventListener('keydown', lidarTecla);
    return () => {
      document.removeEventListener('keydown', lidarTecla);
    };
  }, [lidarTecla]);

  if (!aberto) return null;

  return (
    <>
      <div
        className="drawer-overlay"
        onClick={onFechar}
        aria-hidden="true"
      />
      <aside
        className={`app-drawer ${classe ?? ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={titulo ?? 'Painel de detalhes'}
      >
        <div className="drawer-header">
          <h2 className="drawer-titulo">{titulo ?? 'Detalhes'}</h2>
          <button
            className="btn icon"
            onClick={onFechar}
            aria-label="Fechar painel"
            title="Fechar"
          >
            <X size={18} />
          </button>
        </div>
        <div className="drawer-conteudo" tabIndex={-1} autoFocus>
          {filhos}
        </div>
      </aside>
    </>
  );
}
