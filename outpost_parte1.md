# Outpost, parte 1: monitor do PC

Especificação para o agente de programação. Construa **somente** o que está aqui.

## 0. Regras para o agente

**Pasta do projeto:** `/run/media/matheus/200gb/outpost`. Todo o projeto fica nela. Não crie nem altere arquivos fora dela. Antes de começar, confirme com `pwd` e veja o que já existe, sem sobrescrever.

As dependências do sistema já foram instaladas. Se faltar algo, avise e não use `sudo`. As bibliotecas da seção 2 podem ser adicionadas com `cargo add` e `npm install`. As skills estão em `.opencode/skills/`.

1. Trabalhe uma etapa por vez (seção 11). Mostre o plano e espere aprovação.
2. Não adicione função, biblioteca ou tela fora deste documento sem perguntar.
3. O desenvolvedor está aprendendo Rust: explique o código em português simples.
4. Não diga que algo funciona sem ter rodado. Informe o que não testou.
5. Ao fim de cada etapa, rode as checagens (seção 10) e sugira um commit.

## 1. Objetivo

App web local para Linux (CachyOS) que mostra o estado do PC em tempo real e avisa sobre uso alto. Somente leitura. Precisa ser leve, pois roda em um notebook.

**Fora de escopo (fica para depois, não preparar nada):** agentes, 9Router, memória, MCP, skills e plugins dentro do app, login, acesso remoto, celular, Tauri, encerrar processos e executar comandos.

## 2. Linguagens

| Linguagem | Responsável por | Não faz |
|---|---|---|
| Rust | coleta, cálculos, alertas, banco, API e servir a página | interface |
| TypeScript (React) | telas, gráficos e consumo da API | ler o sistema ou calcular alertas |
| CSS | tema, layout e responsividade | |
| HTML | só o `index.html` do Vite | |
| SQL | tabelas e consultas, dentro de `banco.rs` | |

**Rust:** `tokio`, `axum`, `tower-http` (arquivos estáticos), `sysinfo`, `serde`, `serde_json`, `rusqlite` (recurso `bundled`), `chrono`, `tracing`, `tracing-subscriber`, `anyhow`.

**Web:** Vite, React, TypeScript em modo `strict`, Recharts e CSS puro com variáveis.

Usar versões estáveis atuais, conferir a documentação da versão instalada e versionar `Cargo.lock` e `package-lock.json`.

## 3. Estrutura

```text
outpost/
├── backend/
│   ├── Cargo.toml
│   └── src/
│       ├── main.rs       # inicia tarefas e servidor
│       ├── modelos.rs    # structs enviadas em JSON
│       ├── coletor.rs    # leitura com sysinfo
│       ├── alertas.rs    # regras, sem acesso ao sistema
│       ├── banco.rs      # SQLite
│       └── api.rs        # rotas, SSE e validação do Host
├── web/src/
│   ├── api.ts            # fetch e EventSource
│   ├── tipos.ts          # espelho de modelos.rs
│   ├── telas/            # Inicio.tsx, MeuPc.tsx
│   ├── componentes/
│   └── estilos.css
├── docs/
├── .gitignore
└── README.md
```

## 4. Coleta (Rust)

| Dado | Intervalo | Detalhes |
|---|---|---|
| CPU total e por núcleo | 2 s | manter o mesmo objeto `System`; a primeira leitura não vale |
| Carga média | 2 s | 1, 5 e 15 minutos |
| RAM e swap | 2 s | bytes; usado = total menos disponível |
| Rede | 2 s | bytes por segundo por interface, ignorar `lo` |
| Discos | 30 s | não somar o mesmo dispositivo duas vezes (subvolumes Btrfs) |
| Temperaturas | 5 s | sem sensor, devolver `null` |
| Processos | 5 s | PID, nome, usuário, estado, CPU, RAM |

Uma única tarefa faz a coleta e publica o resultado em um canal `tokio::sync::watch`. Os pedidos HTTP só leem esse resultado. Trabalho que bloqueia (coleta e SQLite) não deve travar o runtime.

## 5. API

Endereço: `http://127.0.0.1:7878`.

| Rota | Retorno |
|---|---|
| `GET /api/health` | versão, tempo ligado, hora da última coleta |
| `GET /api/metrics` | última amostra |
| `GET /api/processes` | lista de processos |
| `GET /api/alerts` | alertas ativos e os últimos 50 |
| `GET /api/history?minutos=60` | médias por minuto (1 a 10080) |
| `GET /api/stream` | SSE com eventos `metrics` e `alert` |

Exemplo de `/api/metrics`:

```json
{
  "coletado_em": "2026-12-28T18:00:00Z",
  "cpu": { "total": 23.5, "nucleos": [20.1, 26.9], "carga": [0.8, 0.7, 0.5] },
  "ram": { "total": 8589934592, "usado": 4294967296 },
  "swap": { "total": 4294967296, "usado": 0 },
  "discos": [{ "montagem": "/", "total": 256000000000, "usado": 90000000000 }],
  "rede": [{ "nome": "wlan0", "rx_bps": 1200, "tx_bps": 300 }],
  "temperaturas": null
}
```

Os campos `rx_bps` e `tx_bps` são em **bytes** por segundo. Erros seguem o formato `{ "erro": "mensagem" }`. CPU por processo pode passar de 100%.

## 6. Banco (SQL)

Arquivo em `/run/media/matheus/200gb/outpost/dados/outpost.db`.

```sql
CREATE TABLE IF NOT EXISTS historico (
  minuto INTEGER PRIMARY KEY,
  cpu REAL NOT NULL,
  ram_usada INTEGER NOT NULL,
  swap_usada INTEGER NOT NULL,
  temp_max REAL
);
CREATE TABLE IF NOT EXISTS alertas (
  id INTEGER PRIMARY KEY,
  tipo TEXT NOT NULL,
  alvo TEXT NOT NULL,
  valor REAL NOT NULL,
  inicio INTEGER NOT NULL,
  fim INTEGER
);
```

Datas em segundos Unix (UTC). Apagar histórico com mais de 7 dias. Usar sempre parâmetros nas consultas.

## 7. Alertas

| Tipo | Dispara | Encerra |
|---|---|---|
| RAM | acima de 90% por 30 s | abaixo de 80% |
| Disco | acima de 90% | abaixo de 85% |
| Temperatura | acima de 85 °C por 30 s | abaixo de 75 °C |

Um alerta ativo por tipo e alvo. Limites como constantes em um único lugar. A lógica recebe valores e horário como parâmetros, para ser testada sem esperar.

## 8. Telas

**Início:** estado da conexão, cartões de CPU, RAM, disco e temperatura, e alertas ativos.

**Meu PC:** uso por núcleo, gráfico de CPU e RAM (5 minutos), rede, discos e tabela de processos com busca e ordenação por CPU ou RAM.

- Estados: carregando, sem dados, desconectado e erro.
- Mostrar o horário da última leitura e reconectar o SSE.
- Tema claro e escuro pelo sistema. Textos em português.
- Formatar bytes em KiB, MiB e GiB só na interface.

## 9. Segurança

- Escutar apenas em `127.0.0.1`.
- Aceitar somente `Host` igual a `127.0.0.1:7878` ou `localhost:7878`.
- Não liberar CORS. No desenvolvimento, usar o proxy do Vite para `/api` com `changeOrigin: true`.
- Rodar sem sudo.
- Não coletar linha de comando nem variáveis de ambiente dos processos.

## 10. Testes e checagens

- Testes de `alertas.rs` (dispara, não repete, encerra), da validação do `Host` e do limite de `minutos`.
- Rust: `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`.
- Web: `npx tsc --noEmit`, `npm run build`, `npm audit`.
- Comparar os valores com `htop`, `free -b` e `df`.

## 11. Etapas

| Etapa | Entrega | Pronta quando |
|---|---|---|
| 1 | projetos criados e `/api/health` na tela | os dois sobem sem erro |
| 2 | CPU, RAM, swap e discos via SSE | valores atualizam e conferem |
| 3 | processos, rede e temperaturas | busca e ordenação funcionam |
| 4 | gráfico, histórico e alertas | testes de alerta passam |
| 5 | backend serve `web/dist`, README | instala do zero e roda com um comando |

## 12. Metas

Backend com menos de 2% de CPU em média e menos de 100 MB de RAM. Medir na etapa 5 e relatar o resultado real.

**.gitignore:** `backend/target/`, `web/node_modules/`, `web/dist/`, `dados/`, `.env`.

## 13. Leveza (obrigatório)

- Sem biblioteca de componentes nem gerenciador de estado sem necessidade comprovada.
- Gráficos só carregam ao abrir Meu PC (`React.lazy`).
- Sem cliente conectado, não coletar a lista de processos.
- Compilar com `cargo build --release` e, no `Cargo.toml`, `lto = true` e `strip = true`.
- A cada etapa, medir CPU e RAM e informar os valores.
