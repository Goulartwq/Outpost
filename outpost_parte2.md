# Outpost, parte 2: área de trabalho (workspace)

**Não começar antes de a parte 1 estar pronta.**

## 1. Objetivo

Uma tela com painéis lado a lado: terminais e um navegador embutido, dentro do app.

## 2. Tecnologia

| Item | Escolha |
|---|---|
| App desktop | Tauri 2, reaproveitando a interface React e a lógica em Rust |
| Terminal | `xterm.js` na tela e `portable-pty` no Rust, ligados pelo IPC do Tauri |
| Navegador | webview filho do Tauri (recurso `unstable`) |
| Layout | painéis divisíveis em CSS, sem biblioteca pesada |

Não usar Electron. Não usar `iframe` como navegador, pois muitos sites bloqueiam.

## 3. Etapas

| Etapa | Entrega | Pronta quando |
|---|---|---|
| 2.0 | teste isolado do webview filho no Linux | ele fica na posição certa ao redimensionar |
| 2.1 | parte 1 dentro do Tauri | funciona como na web |
| 2.2 | um terminal | roda `htop`, redimensiona e encerra o processo ao fechar |
| 2.3 | dividir painéis, até 4 terminais | nenhum processo fica órfão |
| 2.4 | um navegador | endereço, voltar, avançar e recarregar |
| 2.5 | salvar o layout | reabre como estava |

Se a etapa 2.0 falhar, o botão do navegador abre o navegador padrão do sistema.

## 4. Limitações

- O webview filho fica por cima da interface: menus e janelas do app não podem sobrepô-lo.
- No Linux o Tauri usa WebKitGTK, e alguns sites podem se comportar diferente.
- Sites pesados consomem muita RAM, mesmo com o app leve.

## 5. Segurança

- O terminal só existe no app desktop. Nunca expor por HTTP ou pela rede.
- O webview do navegador não recebe nenhuma permissão nem comando do Tauri.
- Rodar o terminal como usuário comum.

## 6. Leveza

- Terminal e navegador só são criados quando abertos e são destruídos ao fechar.
- Um navegador por vez.
- Limitar o histórico do terminal a 2.000 linhas.
- Medir a RAM com tudo fechado, com 1 terminal e com o navegador aberto.
