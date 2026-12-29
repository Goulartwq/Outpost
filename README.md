# Outpost — Polaris

Monitor local, somente leitura, de estado do PC em tempo real para Linux (CachyOS).
Backend em Rust (axum + sysinfo + SQLite) e frontend em React/TypeScript (Vite + Recharts).

## Arquitetura

| Camada | Tecnologia | Responsabilidade |
|--------|-----------|------------------|
| Backend | Rust, axum, tokio | Coleta de métricas, alertas, banco SQLite, API REST + SSE, serve arquivos estáticos |
| Frontend | React, TypeScript, Vite, Recharts | Telas, gráficos, consumo da API via fetch e SSE |
| Banco | SQLite (`dados/outpost.db`) | Tabelas `historico` e `alertas`, segundos Unix UTC |
| Estilos | CSS puro com variáveis | Tema claro/escuro pelo sistema, layout responsivo |

## Endereço

O backend escuta apenas em `http://127.0.0.1:7878`.
Somente requisições com `Host: 127.0.0.1:7878` ou `Host: localhost:7878` são aceitas.

## Rotas da API

| Rota | Retorno |
|------|---------|
| `GET /api/health` | Versão, tempo ligado, hora da última coleta |
| `GET /api/metrics` | Última amostra de métricas (CPU, RAM, swap, carga, etc.) |
| `GET /api/processes` | Lista de processos (PID, nome, usuário, estado, CPU, RAM) |
| `GET /api/alerts` | Alertas ativos e os últimos 50 |
| `GET /api/history?minutos=N` | Médias por minuto (1 a 10080, padrão 60) |
| `GET /api/stream` | SSE com eventos `metrics` e `alert` |

## Limites de alerta

| Tipo | Dispara | Encerra |
|------|---------|---------|
| RAM | acima de 90% por 30 s | abaixo de 80% |
| Disco | acima de 90% | abaixo de 85% |
| Temperatura | acima de 85 °C por 30 s | abaixo de 75 °C |

## Instalação e execução

### Pré-requisitos

- Rust estável (via rustup)
- Node.js e npm
- GCC / make (para compilar `rusqlite` com SQLite bundled)

### 1. Clonar o repositório

```bash
git clone git@github.com:Goulartwq/Outpost.git
cd Outpost
```

### 2. Build do frontend

```bash
cd web
npm install
npm run build
cd ..
```

Isso gera a pasta `web/dist/` com os arquivos estáticos.

### 3. Build e execução do backend

```bash
cd backend
cargo build --release
cargo run --release
```

O servidor sobe em `http://127.0.0.1:7878`.

Abra o navegador em `http://127.0.0.1:7878` para usar a interface.

### Desenvolvimento (frontend com hot-reload)

```bash
cd web
npm install
npm run dev
```

O Vite encaminha `/api` para o backend em `127.0.0.1:7878` via proxy.
O backend precisa estar rodando separadamente (`cargo run --release`).

## Estrutura do projeto

```
outpost/
├── backend/
│   ├── Cargo.toml
│   ├── Cargo.lock
│   ├── src/
│   │   ├── main.rs       # inicia tarefas e servidor, serve arquivos estáticos
│   │   ├── modelos.rs    # structs enviadas em JSON
│   │   ├── coletor.rs    # leitura com sysinfo (processos só se houver cliente)
│   │   ├── alertas.rs    # regras de alerta, testáveis sem esperar
│   │   ├── banco.rs      # SQLite (historico e alertas)
│   │   └── api.rs        # rotas, SSE, validação do Host
│   └── target/
├── web/
│   ├── package.json
│   ├── vite.config.ts    # proxy /api para o backend
│   ├── src/
│   │   ├── api.ts        # fetch e EventSource
│   │   ├── tipos.ts      # espelho de modelos.rs
│   │   ├── telas/
│   │   │   ├── Inicio.tsx
│   │   │   └── MeuPc.tsx
│   │   ├── componentes/
│   │   │   └── GraficoCpuRam.tsx (carregado via React.lazy)
│   │   ├── estilos.css
│   │   └── App.tsx
│   ├── dist/             # gerado por npm run build
│   └── node_modules/
├── docs/                 # documentação adicional
├── dados/
│   └── outpost.db        # SQLite (criado automaticamente)
├── .gitignore
└── README.md
```

## Segurança

- Escuta apenas em `127.0.0.1` (não exposto à rede).
- Validação do cabeçalho `Host`.
- Sem CORS.
- Sem coleta de linha de comando nem variáveis de ambiente dos processos.
- Roda sem `sudo`.

## Leveza

- Compilado com `cargo build --release`, `lto = true` e `strip = true`.
- Gráficos carregam somente ao abrir Meu PC (`React.lazy`).
- Processos só são coletados quando há pelo menos um cliente conectado ao SSE.
- Sem biblioteca de componentes nem gerenciador de estado desnecessários.

## Testes e checagens

Backend:
```bash
cd backend
cargo fmt --check
cargo clippy -- -D warnings
cargo test
```

Frontend:
```bash
cd web
npx tsc --noEmit
npm run build
npm audit
```

## Licença

Uso local e pessoal.