import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import Card from '../Card';

describe('Card', () => {
  it('renderiza os filhos fornecidos', () => {
    render(<Card>Conteudo do card</Card>);
    expect(screen.getByText('Conteudo do card')).toBeDefined();
  });

  it('aplica a classe compacta quando solicitado', () => {
    const { container } = render(<Card compacto>Conteudo</Card>);
    const card = container.firstChild as HTMLElement;
    expect(card.className).toContain('compact');
  });

  it('aceita classe personalizada', () => {
    const { container } = render(<Card classe="minha-classe">Conteudo</Card>);
    const card = container.firstChild as HTMLElement;
    expect(card.className).toContain('minha-classe');
  });
});
