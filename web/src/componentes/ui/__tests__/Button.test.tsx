import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Button from '../Button';

describe('Button', () => {
  it('renderiza o texto do botao', () => {
    render(<Button>Clique aqui</Button>);
    const btn = screen.getByRole('button');
    expect(btn).toBeDefined();
    expect(btn.textContent).toContain('Clique aqui');
  });

  it('chama onClick ao ser clicado', () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Clique aqui</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('desabilita o botao quando desabilitado=true', () => {
    render(<Button desabilitado>Clique aqui</Button>);
    const btn = screen.getByRole('button');
    expect(btn.disabled).toBe(true);
  });

  it('aplica a variante primary', () => {
    render(<Button variante="primary">Primario</Button>);
    const btn = screen.getByRole('button') as HTMLElement;
    expect(btn.className).toContain('primary');
  });

  it('mostra spinner quando carregando', () => {
    render(<Button carregando>Carregando</Button>);
    const btn = screen.getByRole('button');
    expect(btn.disabled).toBe(true);
    expect((btn as HTMLElement).className).toContain('carregando');
  });
});
