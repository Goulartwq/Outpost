import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import StatusBadge from '../StatusBadge';

describe('StatusBadge', () => {
  it('renderiza o rotulo fornecido', () => {
    render(<StatusBadge rotulo="Conectado" variante="ok" />);
    expect(screen.getByText('Conectado')).toBeDefined();
  });

  it('aplica a variante ok', () => {
    const { container } = render(<StatusBadge rotulo="Conectado" variante="ok" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain('ok');
  });

  it('aplica a variante error', () => {
    const { container } = render(<StatusBadge rotulo="Erro" variante="error" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain('error');
  });

  it('usa a variante default quando nao especificada', () => {
    const { container } = render(<StatusBadge rotulo="Desconhecido" />);
    const badge = container.firstChild as HTMLElement;
    expect(badge.className).toContain('default');
  });
});
