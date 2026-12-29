use rusqlite::{Connection, OptionalExtension, params};
use std::path::Path;
use tracing::info;

/// Caminho do arquivo SQLite (conforme especificacao).
pub const CAMINHO_BANCO: &str = "dados/outpost.db";

/// Uma amostra de historico (uma linha da tabela historico).
#[derive(Debug, Clone)]
pub struct AmostraHistorico {
    pub minuto: i64,
    pub cpu: f64,
    pub ram_usada: i64,
    pub swap_usada: i64,
    pub temp_max: Option<f64>,
}

/// Um alerta (uma linha da tabela alertas).
#[derive(Debug, Clone)]
pub struct AlertaBanco {
    pub id: i64,
    pub tipo: String,
    pub alvo: String,
    pub valor: f64,
    pub inicio: i64,
    pub fim: Option<i64>,
}

/// Abre (ou cria) o banco de dados SQLite e garante que as tabelas existam.
pub fn abrir_banco(caminho: &str) -> rusqlite::Result<Connection> {
    // Garante que o diretorio exista.
    if let Some(pai) = Path::new(caminho).parent() {
        std::fs::create_dir_all(pai).ok();
    }

    let conn = Connection::open(caminho)?;
    criar_tabelas(&conn)?;
    info!("Banco SQLite aberto em {}", caminho);
    Ok(conn)
}

/// Cria as tabelas historico e alertas se ainda nao existirem.
fn criar_tabelas(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute(
        "CREATE TABLE IF NOT EXISTS historico (
          minuto INTEGER PRIMARY KEY,
          cpu REAL NOT NULL,
          ram_usada INTEGER NOT NULL,
          swap_usada INTEGER NOT NULL,
          temp_max REAL
        )",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS alertas (
          id INTEGER PRIMARY KEY,
          tipo TEXT NOT NULL,
          alvo TEXT NOT NULL,
          valor REAL NOT NULL,
          inicio INTEGER NOT NULL,
          fim INTEGER
        )",
        [],
    )?;

    Ok(())
}

/// Insere uma amostra de historico no banco.
/// Usa sempre parametros na consulta (previne SQL injection).
pub fn inserir_historico(
    conn: &Connection,
    minuto: i64,
    cpu: f64,
    ram_usada: i64,
    swap_usada: i64,
    temp_max: Option<f64>,
) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT OR REPLACE INTO historico (minuto, cpu, ram_usada, swap_usada, temp_max)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![minuto, cpu, ram_usada, swap_usada, temp_max],
    )?;
    Ok(())
}

/// Busca as amostras de historico para os ultimos `minutos` minutos.
/// `minutos` deve estar entre 1 e 10080 (validado pelo chamador).
pub fn buscar_historico(
    conn: &Connection,
    minutos: i64,
    agora: i64,
) -> rusqlite::Result<Vec<AmostraHistorico>> {
    let inicio = agora - (minutos * 60);
    let mut stmt = conn.prepare(
        "SELECT minuto, cpu, ram_usada, swap_usada, temp_max
         FROM historico
         WHERE minuto >= ?1 AND minuto <= ?2
         ORDER BY minuto ASC",
    )?;
    let rows = stmt.query_map(params![inicio, agora], |r| {
        Ok(AmostraHistorico {
            minuto: r.get(0)?,
            cpu: r.get(1)?,
            ram_usada: r.get(2)?,
            swap_usada: r.get(3)?,
            temp_max: r.get(4)?,
        })
    })?;
    let mut resultado = Vec::new();
    for row in rows {
        resultado.push(row?);
    }
    Ok(resultado)
}

/// Apaga registros de historico com mais de 7 dias (604800 segundos).
pub fn limpar_historico_antigo(conn: &Connection, agora: i64) -> rusqlite::Result<usize> {
    let limite = agora - 604800; // 7 dias em segundos
    let linhas = conn.execute("DELETE FROM historico WHERE minuto < ?1", params![limite])?;
    if linhas > 0 {
        info!(
            "Limpeza de historico: {} registros apagados (mais de 7 dias)",
            linhas
        );
    }
    Ok(linhas)
}

/// Insere ou atualiza um alerta ativo.
/// Se ja existe um alerta ativo (fim IS NULL) para o mesmo tipo e alvo,
/// nao duplica. Caso contrario, insere um novo.
pub fn inserir_alerta(
    conn: &Connection,
    tipo: &str,
    alvo: &str,
    valor: f64,
    inicio: i64,
) -> rusqlite::Result<()> {
    // Verifica se ja existe alerta ativo para este tipo+alvo.
    let mut stmt = conn
        .prepare("SELECT id FROM alertas WHERE tipo = ?1 AND alvo = ?2 AND fim IS NULL LIMIT 1")?;
    let existe: Option<i64> = stmt
        .query_row(params![tipo, alvo], |r| r.get(0))
        .optional()?;
    drop(stmt);

    if existe.is_some() {
        // Alerta ja ativo: nao faz nada (nao duplica).
        return Ok(());
    }

    conn.execute(
        "INSERT INTO alertas (tipo, alvo, valor, inicio, fim)
         VALUES (?1, ?2, ?3, ?4, NULL)",
        params![tipo, alvo, valor, inicio],
    )?;
    Ok(())
}

/// Encerra um alerta ativo definindo o campo `fim`.
/// Busca o alerta mais recente (maior id) ativo para o tipo+alvo.
pub fn encerrar_alerta(
    conn: &Connection,
    tipo: &str,
    alvo: &str,
    fim: i64,
) -> rusqlite::Result<usize> {
    let linhas = conn.execute(
        "UPDATE alertas
         SET fim = ?1
         WHERE tipo = ?2 AND alvo = ?3 AND fim IS NULL
         AND id = (SELECT MAX(id) FROM alertas WHERE tipo = ?4 AND alvo = ?5 AND fim IS NULL)",
        params![fim, tipo, alvo, tipo, alvo],
    )?;
    if linhas > 0 {
        info!("Alerta encerrado: tipo={} alvo={} fim={}", tipo, alvo, fim);
    }
    Ok(linhas)
}

/// Busca alertas ativos (fim IS NULL) e os ultimos 50 alertas no total.
pub fn buscar_alertas(conn: &Connection) -> rusqlite::Result<Vec<AlertaBanco>> {
    let mut stmt = conn.prepare(
        "SELECT id, tipo, alvo, valor, inicio, fim
         FROM alertas
         ORDER BY inicio DESC
         LIMIT 50",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(AlertaBanco {
            id: r.get(0)?,
            tipo: r.get(1)?,
            alvo: r.get(2)?,
            valor: r.get(3)?,
            inicio: r.get(4)?,
            fim: r.get(5)?,
        })
    })?;
    let mut resultado = Vec::new();
    for row in rows {
        resultado.push(row?);
    }
    Ok(resultado)
}

/// Recarrega alertas com fim IS NULL como ativos ao iniciar o servidor.
/// Isso evita duplicar alertas ja existentes no banco.
pub fn carregar_alertas_ativos(conn: &Connection) -> rusqlite::Result<Vec<AlertaBanco>> {
    let mut stmt = conn.prepare(
        "SELECT id, tipo, alvo, valor, inicio, fim
         FROM alertas
         WHERE fim IS NULL
         ORDER BY inicio DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(AlertaBanco {
            id: r.get(0)?,
            tipo: r.get(1)?,
            alvo: r.get(2)?,
            valor: r.get(3)?,
            inicio: r.get(4)?,
            fim: r.get(5)?,
        })
    })?;
    let mut resultado = Vec::new();
    for row in rows {
        resultado.push(row?);
    }
    Ok(resultado)
}
