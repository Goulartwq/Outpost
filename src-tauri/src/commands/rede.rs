use crate::modelos::{RedeInterfacesResponse, RedeServicosResponse, ServicoEstado};
use crate::state::AppStateTauri;
use std::io::BufRead;
use std::net::{TcpStream, UdpSocket};
use tauri::State;

/// Serviços monitorados (nome, endereço, porta).
const SERVICOS_MONITORADOS: &[(&str, &str, u16, bool)] = &[
    ("9Router", "127.0.0.1", 49374, false),
    ("OpenCode", "127.0.0.1", 0, false),
];

/// Verifica se um serviço está rodando tentando conectar TCP na porta.
/// Porta 0 significa "endereço desconhecido" → estado Desconhecido.
fn verificar_servico(endereco: &str, porta: u16) -> ServicoEstado {
    if porta == 0 {
        return ServicoEstado::Desconhecido;
    }
    let endereco_completo = format!("{}:{}", endereco, porta);
    match TcpStream::connect(&endereco_completo) {
        Ok(_) => ServicoEstado::Rodando,
        Err(_) => ServicoEstado::Parado,
    }
}

/// Descobre o IP principal usado para sair para a internet.
fn ip_principal() -> Option<String> {
    let socket = UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("8.8.8.8:80").ok()?;
    socket.local_addr().ok().map(|a| a.ip().to_string())
}

/// Lista interfaces de rede lendo /proc/net/dev (Linux) e, quando possível,
/// obtendo o IP via `ip -brief addr show`.
fn listar_interfaces() -> RedeInterfacesResponse {
    let mut interfaces: Vec<crate::modelos::RedeInterface> = Vec::new();

    let ips_por_interface = obter_ips_por_interface();

    if let Ok(arquivo) = std::fs::File::open("/proc/net/dev") {
        let leitor = std::io::BufReader::new(arquivo);
        for linha in leitor.lines().map_while(Result::ok) {
            let partes: Vec<&str> = linha.splitn(2, ':').collect();
            if partes.len() != 2 {
                continue;
            }
            let nome = partes[0].trim();
            if nome.is_empty() {
                continue;
            }
            let campos: Vec<&str> = partes[1].split_whitespace().collect();
            if campos.len() < 9 {
                continue;
            }
            let rx_bytes: u64 = campos[0].parse().unwrap_or(0);
            let tx_bytes: u64 = campos[8].parse().unwrap_or(0);

            let ip = ips_por_interface.get(nome).cloned();

            interfaces.push(crate::modelos::RedeInterface {
                nome: nome.to_string(),
                ip,
                ativo: true,
                rx_bytes,
                tx_bytes,
            });
        }
    }

    interfaces.sort_by(|a, b| {
        let a_lo = a.nome == "lo";
        let b_lo = b.nome == "lo";
        match (a_lo, b_lo) {
            (true, false) => std::cmp::Ordering::Less,
            (false, true) => std::cmp::Ordering::Greater,
            _ => a.nome.cmp(&b.nome),
        }
    });

    RedeInterfacesResponse {
        interfaces,
        ip_principal: ip_principal(),
    }
}

/// Obtém o mapeamento nome da interface → IPv4 executando `ip -brief addr show`.
fn obter_ips_por_interface() -> std::collections::HashMap<String, String> {
    let mut mapa = std::collections::HashMap::new();
    let saida = std::process::Command::new("ip")
        .args(["-brief", "-4", "addr", "show"])
        .output();

    if let Ok(saida) = saida
        && saida.status.success()
    {
        let texto = String::from_utf8_lossy(&saida.stdout);
        for linha in texto.lines() {
            let campos: Vec<&str> = linha.split_whitespace().collect();
            if campos.len() < 3 {
                continue;
            }
            let nome = campos[0];
            if let Some(ip_com_mascara) = campos.get(2)
                && let Some(ip) = ip_com_mascara.split('/').next()
                && !ip.is_empty()
            {
                mapa.insert(nome.to_string(), ip.to_string());
            }
        }
    }
    mapa
}

/// Comando: rede_servicos — retorna estado dos serviços de rede.
#[tauri::command]
pub async fn rede_servicos(
    _state: State<'_, AppStateTauri>,
) -> Result<RedeServicosResponse, String> {
    let servicos: Vec<crate::modelos::RedeServico> = SERVICOS_MONITORADOS
        .iter()
        .map(|(nome, endereco, porta, gerenciado)| crate::modelos::RedeServico {
            nome: nome.to_string(),
            endereco: endereco.to_string(),
            porta: *porta,
            estado: verificar_servico(endereco, *porta),
            gerenciado_pelo_outpost: *gerenciado,
        })
        .collect();

    Ok(RedeServicosResponse { servicos })
}

/// Comando: rede_interfaces — retorna interfaces de rede.
#[tauri::command]
pub async fn rede_interfaces(
    _state: State<'_, AppStateTauri>,
) -> Result<RedeInterfacesResponse, String> {
    Ok(listar_interfaces())
}
