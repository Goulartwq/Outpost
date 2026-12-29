#![allow(
    clippy::too_many_arguments,
    clippy::collapsible_if,
    clippy::empty_line_after_doc_comments
)]

use crate::modelos::Metricas;
use std::collections::HashMap;

/// =========================================================================
/// Limites de alerta (constantes em um único lugar, conforme especificado).
/// =========================================================================

/// RAM: dispara acima de 90% por 30 s, encerra abaixo de 80%.
pub const LIMITE_RAM_DISPARA: f64 = 90.0;
pub const LIMITE_RAM_ENCERRA: f64 = 80.0;
pub const TEMPO_RAM_SEGUNDOS: u64 = 30;

/// Disco: dispara acima de 90%, encerra abaixo de 85% (sem tempo de espera).
pub const LIMITE_DISCO_DISPARA: f64 = 90.0;
pub const LIMITE_DISCO_ENCERRA: f64 = 85.0;

/// Temperatura: dispara acima de 85 °C por 30 s, encerra abaixo de 75 °C.
pub const LIMITE_TEMP_DISPARA: f64 = 85.0;
pub const LIMITE_TEMP_ENCERRA: f64 = 75.0;
pub const TEMPO_TEMP_SEGUNDOS: u64 = 30;

/// =========================================================================
/// Alvos.
/// =========================================================================

pub const ALVO_RAM: &str = "ram";

pub fn alvo_disco(montagem: &str) -> String {
    format!("disco:{}", montagem)
}

pub const ALVO_TEMPERATURA: &str = "temperatura";

/// =========================================================================
/// Ações.
/// =========================================================================

#[derive(Debug, Clone)]
pub enum AcaoAlerta {
    Iniciar {
        tipo: String,
        alvo: String,
        valor: f64,
        inicio: i64,
    },
    Encerrar {
        tipo: String,
        alvo: String,
        fim: i64,
    },
}

#[derive(Debug, Clone)]
pub struct EstadoAlerta {
    pub tipo: String,
    pub alvo: String,
    pub inicio: i64,
    pub disparado: bool,
}

#[derive(Debug, Clone, Default)]
pub struct GerenciadorAlertas {
    pub alertas_ativos: HashMap<(String, String), EstadoAlerta>,
}

impl GerenciadorAlertas {
    pub fn novo() -> Self {
        Self {
            alertas_ativos: HashMap::new(),
        }
    }

    pub fn avaliar(&mut self, metricas: &Metricas, agora: i64) -> Vec<AcaoAlerta> {
        let mut acoes: Vec<AcaoAlerta> = Vec::new();

        // ----- RAM -----
        let ram_pct = if metricas.ram.total > 0 {
            (metricas.ram.usado as f64 / metricas.ram.total as f64) * 100.0
        } else {
            0.0
        };
        self.avaliar_com_tempo(
            &mut acoes,
            "ram".to_string(),
            ALVO_RAM.to_string(),
            ram_pct,
            LIMITE_RAM_DISPARA,
            LIMITE_RAM_ENCERRA,
            TEMPO_RAM_SEGUNDOS,
            agora,
        );

        // ----- Discos -----
        for disco in &metricas.discos {
            let disco_pct = if disco.total > 0 {
                (disco.usado as f64 / disco.total as f64) * 100.0
            } else {
                0.0
            };
            self.avaliar_sem_tempo(
                &mut acoes,
                "disco".to_string(),
                alvo_disco(&disco.montagem),
                disco_pct,
                LIMITE_DISCO_DISPARA,
                LIMITE_DISCO_ENCERRA,
                agora,
            );
        }

        // ----- Temperatura -----
        if let Some(temps) = &metricas.temperaturas {
            if let Some(temp_max) = temps
                .iter()
                .fold(None::<f32>, |acc, &t| Some(acc.map_or(t, |a| a.max(t))))
            {
                self.avaliar_com_tempo(
                    &mut acoes,
                    "temperatura".to_string(),
                    ALVO_TEMPERATURA.to_string(),
                    temp_max as f64,
                    LIMITE_TEMP_DISPARA,
                    LIMITE_TEMP_ENCERRA,
                    TEMPO_TEMP_SEGUNDOS,
                    agora,
                );
            }
        }

        acoes
    }

    /// Limite com tempo mínimo (RAM, temperatura: 30s).
    fn avaliar_com_tempo(
        &mut self,
        acoes: &mut Vec<AcaoAlerta>,
        tipo: String,
        alvo: String,
        valor: f64,
        dispara_acima: f64,
        encerra_abaixo: f64,
        tempo_minimo_segundos: u64,
        agora: i64,
    ) {
        let chave = (tipo.clone(), alvo.clone());
        let excedendo = valor > dispara_acima;

        if excedendo {
            let estado = self
                .alertas_ativos
                .entry(chave)
                .or_insert(EstadoAlerta {
                    tipo: tipo.clone(),
                    alvo: alvo.clone(),
                    inicio: agora,
                    disparado: false,
                });
            let duracao = agora.saturating_sub(estado.inicio);
            if duracao >= tempo_minimo_segundos as i64 && !estado.disparado {
                estado.disparado = true;
                acoes.push(AcaoAlerta::Iniciar {
                    tipo: estado.tipo.clone(),
                    alvo: estado.alvo.clone(),
                    valor,
                    inicio: agora,
                });
            }
        } else if valor < encerra_abaixo {
            if let Some(estado) = self.alertas_ativos.remove(&chave) {
                acoes.push(AcaoAlerta::Encerrar {
                    tipo: estado.tipo,
                    alvo: estado.alvo,
                    fim: agora,
                });
            }
        }
    }

    /// Limite sem tempo mínimo (disco).
    fn avaliar_sem_tempo(
        &mut self,
        acoes: &mut Vec<AcaoAlerta>,
        tipo: String,
        alvo: String,
        valor: f64,
        dispara_acima: f64,
        encerra_abaixo: f64,
        agora: i64,
    ) {
        let chave = (tipo.clone(), alvo.clone());

        if valor > dispara_acima {
            if !self.alertas_ativos.contains_key(&chave) {
                self.alertas_ativos.insert(
                    chave.clone(),
                    EstadoAlerta {
                        tipo: tipo.clone(),
                        alvo: alvo.clone(),
                        inicio: agora,
                        disparado: false,
                    },
                );
                acoes.push(AcaoAlerta::Iniciar {
                    tipo,
                    alvo,
                    valor,
                    inicio: agora,
                });
            }
        } else if valor < encerra_abaixo {
            if let Some(estado) = self.alertas_ativos.remove(&chave) {
                acoes.push(AcaoAlerta::Encerrar {
                    tipo: estado.tipo,
                    alvo: estado.alvo,
                    fim: agora,
                });
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modelos::{MetricaCpu, MetricaMemoria, MetricaSwap};

    fn metrica_ram(usado: u64, total: u64) -> Metricas {
        Metricas {
            coletado_em: chrono::Utc::now(),
            cpu: MetricaCpu {
                total: 0.0,
                nucleos: vec![],
            },
            carga: [0.0, 0.0, 0.0],
            ram: MetricaMemoria { total, usado },
            swap: MetricaSwap { total: 0, usado: 0 },
            discos: vec![],
            rede: vec![],
            processos: vec![],
            temperaturas: None,
        }
    }

    #[test]
    fn alerta_ram_dispara_acima_de_limite_por_tempo_suficiente() {
        let mut g = GerenciadorAlertas::novo();
        let m = metrica_ram(950, 1000); // 95% > 90%

        let acoes = g.avaliar(&m, 1000);
        assert!(acoes.is_empty(), "não deve disparar antes de 30s");

        let acoes = g.avaliar(&m, 1030);
        assert_eq!(acoes.len(), 1);
        match &acoes[0] {
            AcaoAlerta::Iniciar { tipo, alvo, .. } => {
                assert_eq!(tipo, "ram");
                assert_eq!(alvo, "ram");
            }
            _ => panic!("esperava iniciar alerta"),
        }
    }

    #[test]
    fn alerta_ram_nao_repete_se_ja_ativo() {
        let mut g = GerenciadorAlertas::novo();
        let m = metrica_ram(950, 1000);

        // Primeira chamada: inicia o rastreamento (t=1000), ainda não passou 30s.
        let acoes = g.avaliar(&m, 1000);
        assert!(acoes.is_empty(), "não deve disparar antes de 30s");

        // Segunda chamada: t=1030 (30s depois), deve disparar.
        let acoes = g.avaliar(&m, 1030);
        assert_eq!(acoes.len(), 1);

        // Terceira chamada: ainda acima do limite, não deve repetir.
        let acoes = g.avaliar(&m, 1060);
        assert!(acoes.is_empty(), "não deve repetir alerta já ativo");
    }

    #[test]
    fn alerta_ram_encerra_abaixo_de_limite() {
        let mut g = GerenciadorAlertas::novo();
        let m_alta = metrica_ram(950, 1000);
        let m_baixa = metrica_ram(700, 1000); // 70% < 80%

        g.avaliar(&m_alta, 1030);

        let acoes = g.avaliar(&m_baixa, 1100);
        assert_eq!(acoes.len(), 1);
        match &acoes[0] {
            AcaoAlerta::Encerrar { tipo, alvo, .. } => {
                assert_eq!(tipo, "ram");
                assert_eq!(alvo, "ram");
            }
            _ => panic!("esperava encerrar alerta"),
        }

        assert!(g.alertas_ativos.is_empty());
    }

    #[test]
    fn alerta_ram_nao_encerra_se_entre_limiares() {
        let mut g = GerenciadorAlertas::novo();
        let m_alta = metrica_ram(950, 1000);
        let m_media = metrica_ram(850, 1000); // 85% (entre 80 e 90)

        g.avaliar(&m_alta, 1030);

        let acoes = g.avaliar(&m_media, 1100);
        assert!(
            acoes.is_empty(),
            "não deve encerrar entre os limiares (histerese)"
        );
    }

    #[test]
    fn alerta_disco_dispara_immediatamente_acima_de_90() {
        let mut g = GerenciadorAlertas::novo();
        let mut m = metrica_ram(0, 1000);
        m.discos = vec![crate::modelos::MetricaDisco {
            montagem: "/".to_string(),
            total: 1000,
            usado: 950,
        }];

        let acoes = g.avaliar(&m, 1000);
        assert_eq!(acoes.len(), 1);
        match &acoes[0] {
            AcaoAlerta::Iniciar { tipo, alvo, .. } => {
                assert_eq!(tipo, "disco");
                assert_eq!(alvo, "disco:/");
            }
            _ => panic!("esperava iniciar alerta de disco"),
        }
    }

    #[test]
    fn alerta_disco_encerra_abaixo_de_85() {
        let mut g = GerenciadorAlertas::novo();
        let mut m_alta = metrica_ram(0, 1000);
        m_alta.discos = vec![crate::modelos::MetricaDisco {
            montagem: "/".to_string(),
            total: 1000,
            usado: 950,
        }];
        let mut m_baixa = metrica_ram(0, 1000);
        m_baixa.discos = vec![crate::modelos::MetricaDisco {
            montagem: "/".to_string(),
            total: 1000,
            usado: 800,
        }];

        g.avaliar(&m_alta, 1000);
        let acoes = g.avaliar(&m_baixa, 1100);
        assert_eq!(acoes.len(), 1);
        match &acoes[0] {
            AcaoAlerta::Encerrar { tipo, .. } => assert_eq!(tipo, "disco"),
            _ => panic!("esperava encerrar alerta de disco"),
        }
    }

    #[test]
    fn alerta_temperatura_dispara_acima_de_85_por_30s() {
        let mut g = GerenciadorAlertas::novo();
        let mut m = metrica_ram(0, 1000);
        m.temperaturas = Some(vec![90.0]);

        let acoes = g.avaliar(&m, 1000);
        assert!(acoes.is_empty());

        let acoes = g.avaliar(&m, 1030);
        assert_eq!(acoes.len(), 1);
        match &acoes[0] {
            AcaoAlerta::Iniciar { tipo, alvo, .. } => {
                assert_eq!(tipo, "temperatura");
                assert_eq!(alvo, "temperatura");
            }
            _ => panic!("esperava iniciar alerta de temperatura"),
        }
    }

    #[test]
    fn alerta_temperatura_encerra_abaixo_de_75() {
        let mut g = GerenciadorAlertas::novo();
        let mut m_alta = metrica_ram(0, 1000);
        m_alta.temperaturas = Some(vec![90.0]);
        let mut m_baixa = metrica_ram(0, 1000);
        m_baixa.temperaturas = Some(vec![70.0]);

        g.avaliar(&m_alta, 1030);
        let acoes = g.avaliar(&m_baixa, 1100);
        assert_eq!(acoes.len(), 1);
        match &acoes[0] {
            AcaoAlerta::Encerrar { tipo, .. } => assert_eq!(tipo, "temperatura"),
            _ => panic!("esperava encerrar alerta de temperatura"),
        }
    }

    #[test]
    fn alerta_sem_sensor_temperatura_nao_dispara() {
        let mut g = GerenciadorAlertas::novo();
        let m = metrica_ram(0, 1000);

        let acoes = g.avaliar(&m, 1000);
        assert!(acoes.is_empty(), "sem sensor, não deve disparar");
    }

    #[test]
    fn varios_alertas_independentes() {
        let mut g = GerenciadorAlertas::novo();
        let mut m = metrica_ram(950, 1000);
        m.discos = vec![crate::modelos::MetricaDisco {
            montagem: "/".to_string(),
            total: 1000,
            usado: 950,
        }];

        let acoes = g.avaliar(&m, 1030);
        let tipos: Vec<&str> = acoes
            .iter()
            .map(|a| match a {
                AcaoAlerta::Iniciar { tipo, .. } => tipo.as_str(),
                AcaoAlerta::Encerrar { tipo, .. } => tipo.as_str(),
            })
            .collect();
        assert!(
            tipos.contains(&"disco"),
            "disco deve disparar imediatamente"
        );
    }
}
