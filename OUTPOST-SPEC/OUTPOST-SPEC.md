# OUTPOST: Especificação de Design e Desenvolvimento (v2)

Centro de comando pessoal de IA para Linux. Acompanha o agente **POLARIS**, os provedores de IA e o computador.

**Visual:** grafite com cinza-azulado, inspirado no Linear, desktop primeiro.

---

## Como deve ser o Outpost

### A ideia em uma frase
Um lugar só para ver **o que o PC e o POLARIS estão fazendo** e agir sobre isso, sem abrir cinco sites e três terminais.

### Um dia de uso
1. Você abre o Outpost e a Visão geral mostra: PC bem, 9Router ligado, uma tarefa esperando aprovação.
2. Clica na tarefa. O POLARIS quer instalar uma dependência e mostra o comando exato.
3. Você aprova e acompanha a saída no terminal, ao vivo.
4. Um provedor falha. Ao clicar, o painel à direita explica o erro e o que conferir.
5. Em Meu PC, você vê qual processo está pesando.

### A sensação que deve passar
- **Calmo:** fundo escuro, poucas cores. Cor forte só quando algo precisa de atenção.
- **Denso, mas organizado:** listas e linhas finas no lugar de cards gigantes.
- **Rápido:** tudo responde na hora e os detalhes abrem sem trocar de página.
- **Honesto:** se não há dado, a tela diz isso.

**Não é:** painel administrativo cheio de gráficos coloridos, chat com um menu do lado ou tela "hacker" neon.

### Estrutura geral
```
┌────────────┬──────────────────────────────────┬──────────────┐
│ OUTPOST  « │ TRABALHO / VISÃO GERAL           │ Detalhes   × │
│            │ Visão geral          [Atualizar] │              │
│ Visão geral│                                  │ (só abre ao  │
│ Polaris    │ conteúdo da página               │  clicar em   │
│ Projetos   │                                  │  um item)    │
│ Provedores │                                  │              │
│ Meu PC     │                                  │              │
│ Atividades │                                  │              │
│ Config.    │                                  │              │
└────────────┴──────────────────────────────────┴──────────────┘
```

### Visão geral
![Referência: visao-geral](imagens/visao-geral.svg)

```
[ Sistema ] [ Provedores ] [ Tarefas ] [ CPU ] [ RAM ]

PRECISA DE ATENÇÃO
 ! Tarefa aguardando aprovação                    [Ver]

ATIVIDADE RECENTE              TAREFAS
 hora  origem  evento           nome  estado  etapa
```

### Polaris
![Referência: polaris](imagens/polaris.svg)

```
┌ Tarefas ──┬ Tarefa atual ────────────────┬ Contexto ─┐
│ em curso  │ Pedido                       │ modelo    │
│ anteriores│ Plano  ✓ ✓ ● ○ ○             │ provedor  │
│ [Nova]    │ Terminal (saída ao vivo)     │ tempo     │
│           │ [Aprovar] [Recusar] [Parar]  │ arquivos  │
└───────────┴──────────────────────────────┴───────────┘
```

### Provedores
![Referência: provedores](imagens/provedores.svg)

```
[Visão geral] Conexões  Modelos  Utilização  Diagnóstico
 Nome        Estado        Modelos   Verificado     ⋯
```
Uma linha por provedor. Clicar abre o painel de detalhes.

### Meu PC
```
Resumo  [Desempenho]  Armazenamento  Rede  Processos
[ gráfico CPU ]          [ gráfico RAM ]
[ gráfico rede ]         [ gráfico GPU ]
```

### O que pegar de cada referência
| Referência | Copiar a ideia de | Não copiar |
|---|---|---|
| Linear | barra lateral, densidade, painel de detalhes | marca e telas idênticas |
| Vercel | métricas limpas | visual preto puro |
| Raycast | menu de comandos e transparência | blur em tudo |
| Proxmox | organização de recursos e gráficos | aparência antiga e carregada |

---

## Situação atual

O Outpost **já roda em Tauri**, mas ainda com a interface antiga. A prioridade é **trocar a interface** (seções 2 e 3, depois cada tela), mantendo o backend, os comandos Tauri e o que já funciona. Não refazer a migração.

---

## 0. Regras para quem for implementar

1. **Audite antes de mudar.** Identifique framework, linguagem, estilos, estado, rotas, persistência e integrações. Não presuma tecnologias.
2. **Preserve o que funciona.**
3. **Nunca invente dados.** Sem dado, mostre "Indisponível". Zero e ausência são coisas diferentes.
4. **Nunca simule execução.** Terminal, tarefas e conexões são reais.
5. **Segredos nunca aparecem** em tela, log, histórico ou repositório.
6. **Ações destrutivas exigem confirmação.**
7. **Uma fase por vez.** Só avance quando o critério de aceite passar.
8. **"Concluído" significa testado.**

---

## 1. Escopo

### 1.1 MVP (primeira versão utilizável)

- Estrutura do app: barra lateral, cabeçalho, área principal e painel lateral
- Provedores, incluindo o 9Router: estado, teste de conexão, diagnóstico e modelos
- Meu PC: CPU, RAM, disco, rede e processos (somente leitura)
- POLARIS: criar tarefa, ver saída real, aprovar ou recusar, cancelar e consultar histórico

### 1.2 Depois do MVP

GPU e temperatura detalhadas, Projetos, filtros de Atividades, paleta de comandos, ações sobre processos, tema claro, layout mobile e navegador embutido.

---

## 2. Design System

### 2.1 Cores

| Token | Uso | Valor |
|---|---|---|
| `--bg` | Fundo principal | `#111923` |
| `--bg-2` | Fundo secundário | `#141E29` |
| `--sidebar` | Barra lateral | `#151F2B` |
| `--surface` | Superfícies | `#1B2835` |
| `--surface-2` | Cards elevados | `#202F3E` |
| `--hover` | Hover | `#26384A` |
| `--border` | Bordas | `#2C3B4B` |
| `--accent` | Azul-acinzentado | `#7896B3` |
| `--accent-light` | Destaque claro | `#A8BED3` |
| `--text` | Texto principal | `#E1EAF2` |
| `--text-2` | Texto secundário | `#8A9BAD` |
| `--text-off` | Desabilitado | `#596B7C` |
| `--ok` | Sucesso | `#75B99A` |
| `--warn` | Aviso | `#D7B47B` |
| `--error` | Erro | `#D78484` |

O texto secundário foi clareado de `#8293A5` para `#8A9BAD`, para melhorar a leitura sobre os cards.

Cor de estado nunca é decoração, e sempre vem acompanhada de ícone ou texto.

### 2.2 Medidas

- **Espaçamento:** 4, 8, 12, 16, 24 e 32 px
- **Raio:** 6 px (controles), 10 px (cards)
- **Texto:** 12, 13, 14, 16 e 20 px
- **Animações:** 120 a 200 ms, respeitando `prefers-reduced-motion`
- **Fontes:** Inter ou Geist; monoespaçada para PID, IP, IDs e logs
- **Ícones:** Lucide, com traço consistente

### 2.3 Profundidade

Transparência e blur só em menus, popovers e painéis sobrepostos. Cards são sólidos. Bordas finas e sombras suaves.

### 2.4 Componentes

- **Navegação:** AppSidebar, SidebarItem, PageHeader, Breadcrumb
- **Superfícies:** Card, MetricCard, SectionHeader
- **Interação:** Dropdown, Tooltip, Modal, Drawer
- **Dados:** DataTable, StatusBadge, ChartCard, EmptyState, ErrorState, LoadingState
- **POLARIS:** AgentStatus, TaskTimeline, TerminalOutput, ApprovalRequest, FileChangeList

Cada componente tem uma única implementação.

---

## 3. Estrutura do app

### 3.1 Barra lateral

| Estado | Largura | Conteúdo |
|---|---|---|
| Expandida | 248 px | Ícones, nomes e grupos |
| Recolhida | 68 px | Ícones centralizados e tooltips |

**Menu:**

- **Trabalho:** Visão geral, Polaris, Projetos
- **Infraestrutura:** Provedores, Meu PC
- **Registro:** Atividades
- **Rodapé:** Configurações, Ajuda

Modelos e Conexões ficam como abas de Provedores. Histórico fica em Polaris, e Logs em Atividades. Assim nada aparece em dois lugares.

**Aceite:**

- O conteúdo ocupa o espaço liberado, sem salto vertical
- A preferência continua após reiniciar
- O item ativo é visível nos dois estados
- Funciona pelo teclado

### 3.2 Páginas

- Cabeçalho com breadcrumb, título, descrição curta e ações
- Grid com `minmax`, sem larguras fixas desnecessárias
- Terceira coluna só quando houver conteúdo

### 3.3 Painel lateral

Abre pela direita (400 a 480 px), com rolagem própria, fecha no botão ou com `Esc` e preserva a página de trás. Em telas estreitas, ocupa tudo.

### 3.4 Estados obrigatórios

Toda área com dados trata: **carregando, vazio, erro, desatualizado e pronto**.

---

## 4. Visão geral

- **Indicadores:** saúde do sistema, provedores conectados, tarefas em andamento, CPU e RAM
- **Precisa de atenção:** aprovações pendentes e erros, no topo
- **Atividade recente:** eventos reais, com horário e origem
- Clicar em uma tarefa abre os detalhes

**Regra de saúde:** *Erro* se um serviço essencial estiver fora; *Atenção* se houver aviso ou dado desatualizado; *OK* nos demais casos.

---

## 5. POLARIS

Agente de desenvolvimento que trabalha no terminal: interpreta pedidos, analisa o projeto, planeja, edita, executa, testa e documenta. Ele **usa** provedores; não é um provedor.

### 5.1 Estados

| Estado | Significado | Próximos |
|---|---|---|
| Idle | Aguardando | Planning |
| Planning | Analisando | Running, Waiting, Failed |
| Running | Executando | Writing, Testing, Waiting |
| Writing | Editando arquivos | Running, Testing |
| Testing | Testando | Running, Reviewing |
| Waiting | Aguardando aprovação | Running, Cancelled |
| Reviewing | Revisando | Completed, Running |
| Completed | Concluído | Idle |
| Failed | Erro | Idle |
| Cancelled | Cancelado pelo usuário | Idle |

Qualquer estado ativo pode ir para Failed ou Cancelled.

### 5.2 Contrato de eventos

A interface só mostra o que o agente emite:

```json
{
  "id": "evt_0001",
  "task_id": "task_001",
  "time": "2026-12-29T14:32:00-03:00",
  "type": "command.finished",
  "data": { "command": "cargo test", "cwd": "/projeto", "exit_code": 0 }
}
```

**Tipos:** `task.created`, `plan.updated`, `state.changed`, `file.read`, `file.changed`, `command.started`, `command.output`, `command.finished`, `approval.requested`, `approval.resolved`, `task.finished`.

Os eventos são gravados antes de exibidos. Ao reabrir o app, o histórico é reconstruído a partir deles. O progresso mostra etapas, nunca porcentagem inventada.

### 5.3 Tela

- **Esquerda:** projeto, diretório e tarefas
- **Centro:** pedido, plano, etapa atual, terminal e alterações (diff)
- **Direita (recolhível):** modelo, provedor, tempo, tokens e arquivos

### 5.4 Terminal

PTY real, com saída ao vivo, cores ANSI, diretório, código de saída, horário e botão de interromper. A saída muito longa é paginada.

### 5.5 Permissões

| Ação | Padrão |
|---|---|
| Ler dentro do projeto | Permitido |
| Editar dentro do projeto | Permitido, com diff |
| Rodar comandos da lista aprovada | Permitido |
| Outros comandos | Pedir aprovação |
| Instalar dependências | Pedir aprovação |
| Apagar, sobrescrever fora do Git, `sudo` | Pedir aprovação sempre |
| Ler ou escrever fora do projeto | Bloqueado |

A aprovação mostra o comando exato, o diretório e o risco. As regras são aplicadas no **backend**, não só na tela.

**Atenção:** um comando aprovado, como um script de testes, pode acessar o resto do computador. Para o bloqueio de pasta valer de verdade, a execução precisa de isolamento (sandbox ou contêiner).

---

## 6. Provedores

**Abas:** Visão geral, Conexões, Modelos, Utilização, Diagnóstico.

**Card:** nome, tipo, estado, endpoint, quantidade de modelos, última verificação e ações (testar, configurar, detalhes).

| Erro | Mensagem | O que verificar |
|---|---|---|
| 401 | Autenticação rejeitada | Chave ausente, errada ou revogada |
| 403 | Sem permissão | Plano ou escopo da chave |
| 404 | Recurso não encontrado | URL base ou nome do modelo |
| 429 | Limite atingido | Cota e tempo de espera |
| 5xx | Falha no servidor | Tentar mais tarde |
| Rede | Sem comunicação | Serviço ligado, porta, DNS |
| Timeout | Tempo esgotado | Latência e limite configurado |

- Mostrar status, horário e detalhe técnico, sem a chave
- Guardar chaves no cofre do sistema (ex.: Secret Service / KWallet), nunca em texto puro
- Depois de salva, a chave só aparece mascarada
- Modelos: mostrar apenas o que o serviço informar, com busca e filtro

---

## 7. Meu PC

**Abas:** Resumo, Desempenho, Armazenamento, Rede, Processos.

- **Sistema:** nome, distribuição, kernel, arquitetura, tempo ligado
- **CPU:** modelo, núcleos, threads, uso, frequência, temperatura
- **RAM:** total, usada, disponível (usar `MemAvailable`), cache
- **GPU:** modelo, driver, uso, VRAM, temperatura, quando houver suporte
- **Discos:** partições, montagem, sistema de arquivos, uso
- **Rede:** interfaces, IP, taxa de envio e recebimento; MAC oculto por padrão
- **Processos:** nome, PID, CPU, RAM, estado, busca e ordenação

Coleta padrão a cada 2 s, pausando o que não estiver visível. Gráficos mostram lacunas quando faltar dado.

---

## 8. Projetos e Atividades

**Projeto:** nome, descrição, diretório, estado, datas, tarefas e arquivos.

**Atividades:** visão filtrável (tipo, data, origem) sobre o mesmo registro de eventos. Não criar um segundo histórico.

---

## 9. Configurações

Categorias à esquerda, conteúdo à direita: **Geral, Aparência, Provedores, POLARIS, Terminal, Monitoramento, Segurança, Avançado.**

Só incluir opções que realmente funcionem. Cada uma mostra alteração pendente, salvamento, erro e restauração do padrão.

---

## 10. Segurança do app

- O backend escuta apenas em `127.0.0.1` por padrão
- Toda ação exige autenticação local (token), mesmo em localhost
- Validar a origem das requisições e das conexões WebSocket
- Acesso pelo celular só depois de ter autenticação e conexão segura

---

## 11. Fases

| Fase | Entrega | Aceite |
|---|---|---|
| 0. Auditoria | Arquitetura, problemas e plano | Nada foi alterado |
| 1. Base visual | Tokens e componentes | Telas usam os mesmos componentes |
| 2. Estrutura | Barra lateral, cabeçalho, painel | Critérios da seção 3 |
| 3. Provedores | Conexões e diagnóstico | Erro real identificado corretamente |
| 4. Meu PC | Métricas e processos | Valores conferem com `htop` e `df` |
| 5. POLARIS | Eventos, terminal, permissões | Tarefa real do início ao fim |
| 6. Visão geral | Dados das fases 3 a 5 | Nenhum número fixo no código |
| 7. Configurações | Persistência | Sobrevive a reinício |
| 8. Projetos e atividades | Histórico | Filtros funcionam |
| 9. Refinamento | Testes e responsividade | Lista final completa |

A Visão geral vem depois porque depende dos dados das outras telas.

### Testes mínimos

- Classificação de erros de provedor
- Regras de permissão, incluindo fuga de diretório e links simbólicos
- Chaves ausentes dos logs
- Transições de estado do POLARIS
- Persistência das configurações
- Cancelamento encerra o processo e seus filhos

---

## 12. Relatório ao fim de cada fase

1. O que foi analisado
2. O que mudou e em quais arquivos
3. O que foi testado, e como
4. O que foi corrigido
5. O que continua pendente
6. Decisões de arquitetura

---

## 13. Decisões em aberto (responder na auditoria)

- O POLARIS será construído do zero ou usará um agente existente, como o OpenCode, como motor?
- Onde ficam os eventos e o histórico (ex.: SQLite)?
