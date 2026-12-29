# Polaris — Monitor do PC (parte 1)

App web local para Linux que mostra o estado do PC em tempo real e avisa sobre uso alto.
Somente leitura. Leve, roda em notebook.

## Estrutura

```
outpost/
├── backend/          # Rust (axum, tokio, sysinfo, rusqlite)
│   ├── Cargo.toml
│   └── src/
│       ├── main.rs
│       ├── modelos.rs
│       ├── coletor.rs
│       ├── alertas.rs
│       ├── banco.rs
│       └── api.rs
├── web/              # React + TypeScript + Vite
│   ├── src/
│   │   ├── api.ts
│   │   ├── tipos.ts
│   │   ├── telas/
│   │   └── estilos.css
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
├── dados/            # SQLite (outpost.db) — ignorado pelo git
├── docs/
├── .gitignore
└── README.md
```

## Como rodar (um comando)

### Backend
```bash
cd backend
cargo run --release
```
O servidor sobe em `http://127.0.0.1:7878`.

### Frontend (desenvolvimento)
```bash
cd web
npm install
npm run dev
```
Abra `http://localhost:5173`. O Vite encaminha `/api` para o backend.

### Produção
O backend serve os arquivos estáticos de `web/dist/` (etapa 5).

## Segurança

- Escuta apenas em `127.0.0.1`.
- Aceita somente `Host` igual a `127.0.0.1:7878` ou `localhost:7878`.
- Sem CORS.
- Roda sem `sudo`.
