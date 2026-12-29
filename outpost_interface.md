# Outpost: nova interface e funções (depois da parte 1)

A parte 1 (monitor do PC) já está pronta. Este documento descreve o que vem agora. Onde houver conflito com `outpost_parte1.md` ou `outpost_parte2.md`, vale este.

## 0. Regras para o agente

1. Projeto em `/run/media/matheus/200gb/outpost`. Não alterar nada fora dele.
2. Antes de tudo, leia o código atual e reaproveite o que funciona.
3. Uma etapa por vez (seção 12): mostre o plano e espere aprovação.
4. Não invente rotas do 9Router. Confira o código ou a versão instalada.
5. O que não der para fazer, diga. Não simule dados nem botões.

## 1. Ideia geral

Um app único para cuidar do PC e das ferramentas de IA sem ficar abrindo outras janelas: provedores, uso, rede, sistema, terminal e navegador. Simples, leve e com cara de ferramenta de desenvolvimento.

## 2. Visual

- Tema escuro: conteúdo `#1e1f22`, barra lateral `#292b2f`, item atual `#3a3d43`, bordas `#3b3e44`, texto `#e6e7e9`, texto secundário `#a7abb2`.
- Sem gradientes, sombras fortes ou cores vibrantes. Cor só para estados e alertas, sempre com texto ou ícone junto.
- Ícones `lucide-react`, importados um a um.
- Barra lateral recolhível: 232 px aberta e 56 px fechada, com tooltips e estado salvo.

## 3. Menu

| Grupo | Tela |
|---|---|
| Geral | Início |
| IA | Provedores, Uso |
| Infraestrutura | Rede, Sistema |
| Ferramentas | Terminal, Navegador |
| Rodapé | Configurações |

Só mostrar no menu a tela que já foi implementada.

## 4. Provedores

- Lista dos provedores conectados no 9Router, com estado e modelos.
- Botão para testar a conexão.
- Nunca mostrar chaves ou tokens.

## 5. Uso

- Tokens de entrada e saída, pedidos e custo **estimado**.
- Filtros: hoje, 7 dias e 30 dias. Separar por provedor e modelo.
- Mostrar o horário da última atualização.

## 6. Rede

- Lista de serviços: 9Router e OpenCode, com endereço (IP e porta) e estado (rodando, parado ou desconhecido).
- IP do PC na rede local e interfaces ativas.
- Botão liga/desliga por serviço, com confirmação. O estado vem de uma verificação real, não do clique.
- **A confirmar:** o 9Router roda neste PC ou em outro aparelho? Se for em outro, mostrar só o estado até definir o acesso (por exemplo, SSH).
- O comando de iniciar fica na configuração local (provável: `9router`). Confirmar antes. A interface envia apenas o nome do serviço, nunca um comando.
- Só desligar processos que o Outpost iniciou ou serviços configurados.

## 7. Sistema

Duas abas:

- **Desempenho:** como o Gerenciador de Tarefas, com gráficos ao vivo de CPU, RAM, rede e disco, mais temperaturas.
- **Processos:** visual de `htop`, fonte monoespaçada, linhas compactas, busca e ordenação. Somente leitura.

## 8. Terminal

- Terminal real dentro do app, com `xterm.js` e `portable-pty`.
- **Somente no app desktop (Tauri)**, pelo IPC. Nunca por HTTP ou rede.
- Começar com um; depois abas, até 4. Fechar a aba encerra o processo.
- Rodar como usuário comum.

## 9. Navegador

- Barra de endereço, voltar, avançar e recarregar.
- Páginas salvas em **categorias pequenas** (ex.: IA, Estudo, Projeto). Clicar abre a página dentro do app.
- Somente no Tauri, com webview filho (recurso `unstable`). Testar no Linux antes de construir a tela. Se falhar, abrir no navegador do sistema e avisar.
- Uma página carregada por vez, para economizar RAM.
- A página aberta não recebe permissões do app.

## 10. Configurações

- Endereço do 9Router, login e comandos dos serviços.
- **Proxy de saída** do 9Router: ver, ligar e desligar, com confirmação.
- **Backup do 9Router:** pede a senha na hora, salva em `dados/backups/` com permissão 600. O arquivo contém chaves: avisar o usuário.
- Botão de tema aparece, mas o modo claro fica para depois (desativado, com "em breve").

## 11. Conexão com o 9Router e segurança

- O Rust é o único que fala com o 9Router. A interface fala só com o backend.
- Chave de API serve para `/v1`. O painel usa login com senha e cookie `auth_token`.
- Rotas prováveis, a confirmar: `/api/auth/login`, `/api/providers`, `/api/usage/*`, `/api/settings`, `/api/settings/database`.
- Senha só no backend, em `.env` fora do Git. Nunca em logs.
- Atualizar o 9Router e trocar a senha padrão. Não expor o painel na internet.
- Na versão web, toda ação que muda algo usa POST, confere `Host` e `Origin` e exige um token gerado ao iniciar o app.
- Se o 9Router estiver fora do ar, o resto do app continua funcionando.

## 12. Etapas

| Etapa | Entrega | Pronta quando |
|---|---|---|
| A | cores, barra lateral e menu | telas atuais continuam funcionando |
| B | Sistema com Desempenho e Processos | valores conferem com `htop` |
| C | login no 9Router, Uso e Provedores (leitura) | números iguais aos do painel dele |
| D | Rede e botões liga/desliga | estado real e confirmação |
| E | proxy de saída e backup | testado e com aviso de segurança |
| F | migrar para Tauri | tudo funciona como antes; medir RAM antes e depois |
| G | Terminal | roda `htop` sem deixar processo órfão |
| H | teste e depois tela do Navegador | página posicionada certo ao redimensionar |

## 13. Fora por enquanto

Modo claro, agentes, memória, celular e acesso pela internet.

## 14. Testes em toda etapa

`cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`, `npx tsc --noEmit` e `npm run build`. Informar o que não foi testado.
