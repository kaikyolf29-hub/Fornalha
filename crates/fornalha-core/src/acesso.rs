//! Acesso à Fornalha: versão de teste de 14 dias e chave de ativação (Fase 5, a venda).
//!
//! - A **versão de teste** começa no primeiro uso e vale 14 dias com tudo liberado. A data fica guardada
//!   neste computador (em dois lugares; vale a mais antiga) e o relógio voltando para trás não devolve dias.
//! - A **chave de ativação** é assinada pela loja (Ed25519) e conferida **aqui, sem internet** (regra "sem
//!   telemetria"): `FORNALHA-<dados>.<assinatura>`, as duas partes em base64url sem `=`. Os dados são um
//!   JSON pequeno (`{"p":"fornalha3d","v":1,"c":"<compra>","e":"<e-mail>","d":"<data>"}`) e a assinatura é
//!   sobre esses bytes. A chave **privada** fica só no banco da loja (Supabase, tabela privada); a **pública**
//!   está embutida abaixo (32 bytes em base64url).
//! - Depois dos 14 dias sem chave, só as ferramentas que **geram** param, com a mensagem e os botões
//!   "Comprar" e "Ativar"; abrir projetos, ver a galeria e exportar continua livre.
//!
//! Não é à prova de quem apaga arquivos ou compila o código: o criador aceitou isso (o código é público).

use std::path::PathBuf;

use base64::Engine;
use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::erro::{Erro, Resultado};
use crate::paths::{read_json, write_json, Paths};

/// Dias da versão de teste.
pub const DIAS_DE_TESTE: u64 = 14;
const DIA: u64 = 86_400;
/// Produto que a chave libera.
pub const PRODUTO: &str = "fornalha3d";
/// Site da loja (subdomínio grátis da Cloudflare por enquanto).
/// Termina em "/" para a lista de links permitidos da janela não aceitar outro domínio que comece igual.
pub const SITE: &str = "https://fornalha3d.trama-kaiky.workers.dev/";
/// Chave pública da loja (a privada fica só no banco da loja, no Supabase). Quem compila pode trocar por
/// `FORNALHA_CHAVE_PUBLICA`; o padrão é a da loja oficial (criada em 28/11/2026, rota /chave-publica).
pub const CHAVE_PUBLICA: &str = match option_env!("FORNALHA_CHAVE_PUBLICA") {
    Some(c) => c,
    None => "wk8jlLq5ac1DS8KPsRnDS8HQacFK1vITpYjOzWp-BuU",
};

/// Ferramentas que geram algo (param depois do teste sem chave). O resto (ver, abrir, organizar) segue livre.
pub const FERRAMENTAS_QUE_GERAM: &[&str] = &[
    "create_character",
    "generate_concept",
    "generate_3d",
    "create_material",
    "create_skeleton",
    "generate_animation",
    "apply_motion",
    "create_garment",
    "edit_motion",
    "fix_contact",
    "capture_motion",
    "edit_skeleton",
    "dress_character",
    "retarget_animation",
    "generate_sfx",
    "generate_music",
    "generate_voice",
    "generate_blockout",
    "generate_map",
    "create_cutscene",
    "generate_code",
    "run_brute_test",
    "plan_request",
    "queue_job",
    "run_blender_code",
];

pub fn url_comprar() -> String {
    format!("{SITE}#comprar")
}
pub fn url_atualizacao() -> String {
    format!("{SITE}conta.html?versao={}", crate::consts::APP_VERSION)
}
pub fn url_apoiar() -> String {
    format!("{SITE}#apoiar")
}

#[derive(Debug, Default, Clone, Serialize, Deserialize)]
struct Guardado {
    /// Primeiro uso (segundos desde 1970).
    primeiro_uso: u64,
    /// Maior hora já vista (o relógio voltando não devolve dias).
    ultimo_visto: u64,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    chave: Option<String>,
}

/// O que a chave diz (já conferida).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DadosDaChave {
    /// Produto (`fornalha3d`).
    pub p: String,
    /// Versão do formato.
    pub v: u32,
    /// Código da compra.
    pub c: String,
    /// E-mail de quem comprou.
    #[serde(default)]
    pub e: String,
    /// Data da compra (AAAA-MM-DD).
    #[serde(default)]
    pub d: String,
}

fn arquivo(paths: &Paths) -> PathBuf {
    paths.config_dir.join("acesso.json")
}
fn marca(paths: &Paths) -> PathBuf {
    paths.data_dir.join(".fornalha-inicio")
}

fn b64(s: &str) -> Option<Vec<u8>> {
    base64::engine::general_purpose::URL_SAFE_NO_PAD.decode(s.trim().trim_end_matches('=')).ok()
}

/// Lê a chave pública (32 bytes em base64url).
pub fn ler_chave_publica(texto: &str) -> Option<VerifyingKey> {
    let bytes: [u8; 32] = b64(texto)?.try_into().ok()?;
    VerifyingKey::from_bytes(&bytes).ok()
}

/// Confere uma chave com a chave pública dada.
pub fn conferir_chave(chave: &str, publica: &VerifyingKey) -> Resultado<DadosDaChave> {
    let invalida = || Erro::novo("chave_invalida", "Esta chave não é válida. Confira se copiou inteira (começa com FORNALHA-).");
    let limpa: String = chave.chars().filter(|c| !c.is_whitespace()).collect();
    let corpo = limpa.strip_prefix("FORNALHA-").ok_or_else(invalida)?;
    let (dados_b64, assinatura_b64) = corpo.split_once('.').ok_or_else(invalida)?;
    let dados = b64(dados_b64).ok_or_else(invalida)?;
    let assinatura: [u8; 64] = b64(assinatura_b64).and_then(|a| a.try_into().ok()).ok_or_else(invalida)?;
    publica.verify(&dados, &Signature::from_bytes(&assinatura)).map_err(|_| invalida())?;
    let d: DadosDaChave = serde_json::from_slice(&dados).map_err(|_| invalida())?;
    if d.p != PRODUTO || d.v != 1 {
        return Err(Erro::novo("chave_invalida", "Esta chave é de outro produto."));
    }
    Ok(d)
}

fn agora() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

/// Lê (e cria no primeiro uso) o que está guardado, já com a hora de agora registrada.
fn carregar(paths: &Paths, agora: u64) -> Guardado {
    let mut g: Guardado = read_json(&arquivo(paths)).unwrap_or_default();
    let da_marca = std::fs::read_to_string(marca(paths)).ok().and_then(|s| s.trim().parse::<u64>().ok());
    let mut inicio = [Some(g.primeiro_uso).filter(|v| *v > 0), da_marca].into_iter().flatten().min().unwrap_or(agora);
    if inicio > agora.max(g.ultimo_visto) {
        inicio = agora;
    }
    let mudou = g.primeiro_uso != inicio || agora > g.ultimo_visto || da_marca != Some(inicio);
    g.primeiro_uso = inicio;
    g.ultimo_visto = g.ultimo_visto.max(agora);
    if mudou {
        let _ = std::fs::create_dir_all(&paths.config_dir);
        let _ = std::fs::create_dir_all(&paths.data_dir);
        let _ = write_json(&arquivo(paths), &g);
        let _ = crate::paths::write_atomic(&marca(paths), inicio.to_string().as_bytes());
    }
    g
}

fn montar(g: &Guardado, publica: Option<&VerifyingKey>) -> Value {
    let ativada = match (&g.chave, publica) {
        (Some(c), Some(p)) => conferir_chave(c, p).ok(),
        _ => None,
    };
    let usados = g.ultimo_visto.saturating_sub(g.primeiro_uso);
    let restantes_seg = (DIAS_DE_TESTE * DIA).saturating_sub(usados);
    let dias_restantes = restantes_seg.div_ceil(DIA);
    let estado = if ativada.is_some() {
        "ativada"
    } else if restantes_seg > 0 {
        "teste"
    } else {
        "teste_acabou"
    };
    json!({
        "estado": estado,
        "liberado": estado != "teste_acabou",
        "dias_de_teste": DIAS_DE_TESTE,
        "dias_restantes": if ativada.is_some() { Value::Null } else { json!(dias_restantes) },
        "primeiro_uso": g.primeiro_uso,
        "email": ativada.as_ref().map(|d| d.e.clone()),
        "compra": ativada.as_ref().map(|d| d.c.clone()),
        "data_da_compra": ativada.as_ref().map(|d| d.d.clone()),
        "chave_publica_embutida": publica.is_some(),
        "comprar": url_comprar(),
        "atualizacao": url_atualizacao(),
        "apoiar": url_apoiar(),
    })
}

/// Situação com uma chave pública dada (testes) e a hora dada.
pub fn situacao_com(paths: &Paths, publica: Option<&VerifyingKey>, agora: u64) -> Value {
    montar(&carregar(paths, agora), publica)
}

/// Situação deste computador (teste, dias restantes, ativada).
pub fn situacao(paths: &Paths) -> Value {
    situacao_com(paths, ler_chave_publica(CHAVE_PUBLICA).as_ref(), agora())
}

/// Ativa com a chave (conferida aqui, sem internet) e guarda.
pub fn ativar_com(paths: &Paths, chave: &str, publica: Option<&VerifyingKey>, agora: u64) -> Resultado<Value> {
    let publica = publica.ok_or_else(|| {
        Erro::novo(
            "sem_chave_publica",
            "Esta compilação da Fornalha não tem a chave pública da loja (foi compilada à mão?). Baixe o instalador pelo site.",
        )
    })?;
    let limpa: String = chave.chars().filter(|c| !c.is_whitespace()).collect();
    conferir_chave(&limpa, publica)?;
    let mut g = carregar(paths, agora);
    g.chave = Some(limpa);
    write_json(&arquivo(paths), &g).map_err(|e| Erro::io(&arquivo(paths), e))?;
    Ok(montar(&g, Some(publica)))
}

pub fn ativar(paths: &Paths, chave: &str) -> Resultado<Value> {
    ativar_com(paths, chave, ler_chave_publica(CHAVE_PUBLICA).as_ref(), agora())
}

/// Tira a chave deste computador (para passar para outro PC, por exemplo).
pub fn desativar(paths: &Paths) -> Resultado<Value> {
    let mut g = carregar(paths, agora());
    g.chave = None;
    write_json(&arquivo(paths), &g).map_err(|e| Erro::io(&arquivo(paths), e))?;
    Ok(situacao(paths))
}

/// Erro de "teste acabou" para uma ferramenta que gera, se for o caso.
pub fn conferir_liberado_com(paths: &Paths, nome: &str, publica: Option<&VerifyingKey>, agora: u64) -> Resultado<()> {
    if !FERRAMENTAS_QUE_GERAM.contains(&nome) {
        return Ok(());
    }
    let s = situacao_com(paths, publica, agora);
    if s["liberado"].as_bool().unwrap_or(true) {
        return Ok(());
    }
    Err(Erro::novo(
        "teste_acabou",
        format!(
            "Os {DIAS_DE_TESTE} dias da versão de teste acabaram. Para continuar gerando, compre a Fornalha 3D \
             (pagamento único de acesso antecipado, com as atualizações) em {} ou cole a sua chave em Ajustes → Ativar. \
             Seus projetos continuam abertos e seus.",
            url_comprar()
        ),
    ))
}

pub fn conferir_liberado(paths: &Paths, nome: &str) -> Resultado<()> {
    conferir_liberado_com(paths, nome, ler_chave_publica(CHAVE_PUBLICA).as_ref(), agora())
}

/// Caminho do arquivo guardado (para mensagens e testes).
pub fn arquivo_do_acesso(paths: &Paths) -> PathBuf {
    arquivo(paths)
}

#[cfg(test)]
mod testes {
    use super::*;
    use ed25519_dalek::{Signer, SigningKey};

    fn chaves() -> (SigningKey, VerifyingKey) {
        let s = SigningKey::from_bytes(&[7u8; 32]);
        let p = s.verifying_key();
        (s, p)
    }

    fn assinar(s: &SigningKey, dados: &str) -> String {
        let e = base64::engine::general_purpose::URL_SAFE_NO_PAD;
        let a = s.sign(dados.as_bytes());
        format!("FORNALHA-{}.{}", e.encode(dados), e.encode(a.to_bytes()))
    }

    const DADOS: &str = r#"{"p":"fornalha3d","v":1,"c":"cs_test_1","e":"pessoa@exemplo.com","d":"2026-11-28"}"#;
    const T0: u64 = 1_800_000_000;

    #[test]
    fn chave_assinada_pela_loja_vale_e_mostra_a_compra() {
        let (s, p) = chaves();
        let d = conferir_chave(&assinar(&s, DADOS), &p).unwrap();
        assert_eq!(d.c, "cs_test_1");
        assert_eq!(d.e, "pessoa@exemplo.com");
    }

    #[test]
    fn chave_com_espacos_e_quebras_de_linha_ainda_vale() {
        let (s, p) = chaves();
        let k = assinar(&s, DADOS);
        let (a, b) = k.split_at(20);
        assert!(conferir_chave(&format!("  {a}\n {b}  "), &p).is_ok());
    }

    #[test]
    fn chave_alterada_ou_de_outra_loja_nao_vale() {
        let (s, p) = chaves();
        let k = assinar(&s, DADOS);
        // troca um caractere dos dados
        let mut ruim = k.clone().into_bytes();
        ruim[12] = if ruim[12] == b'A' { b'B' } else { b'A' };
        assert_eq!(conferir_chave(&String::from_utf8(ruim).unwrap(), &p).unwrap_err().codigo, "chave_invalida");
        // assinada por outra chave
        let outra = SigningKey::from_bytes(&[9u8; 32]);
        assert!(conferir_chave(&assinar(&outra, DADOS), &p).is_err());
        // outro produto
        let outro = r#"{"p":"outro","v":1,"c":"x","e":"","d":""}"#;
        assert!(conferir_chave(&assinar(&s, outro), &p).is_err());
        // lixo
        assert!(conferir_chave("FORNALHA-abc", &p).is_err());
        assert!(conferir_chave("", &p).is_err());
    }

    #[test]
    fn a_chave_publica_da_loja_embutida_e_valida() {
        assert!(ler_chave_publica(CHAVE_PUBLICA).is_some());
    }

    #[test]
    fn chave_publica_em_base64url_e_lida() {
        let (_, p) = chaves();
        let txt = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(p.to_bytes());
        assert_eq!(ler_chave_publica(&txt), Some(p));
        assert_eq!(ler_chave_publica(""), None);
        assert_eq!(ler_chave_publica("curta"), None);
    }

    #[test]
    fn teste_de_14_dias_conta_do_primeiro_uso() {
        let dir = tempfile::tempdir().unwrap();
        let paths = Paths::under(dir.path());
        let (_, p) = chaves();
        let s = situacao_com(&paths, Some(&p), T0);
        assert_eq!(s["estado"], "teste");
        assert_eq!(s["dias_restantes"], 14);
        let s = situacao_com(&paths, Some(&p), T0 + 3 * DIA + 10);
        assert_eq!(s["dias_restantes"], 11);
        let s = situacao_com(&paths, Some(&p), T0 + 14 * DIA - 1);
        assert_eq!(s["estado"], "teste");
        assert_eq!(s["dias_restantes"], 1);
        let s = situacao_com(&paths, Some(&p), T0 + 14 * DIA);
        assert_eq!(s["estado"], "teste_acabou");
        assert_eq!(s["liberado"], false);
    }

    #[test]
    fn relogio_para_tras_nao_devolve_dias_e_apagar_um_arquivo_nao_zera() {
        let dir = tempfile::tempdir().unwrap();
        let paths = Paths::under(dir.path());
        situacao_com(&paths, None, T0);
        situacao_com(&paths, None, T0 + 15 * DIA);
        // relógio voltou
        assert_eq!(situacao_com(&paths, None, T0 + DIA)["estado"], "teste_acabou");
        // apagou o acesso.json: a marca na pasta de dados guarda o primeiro uso
        std::fs::remove_file(arquivo(&paths)).unwrap();
        assert_eq!(situacao_com(&paths, None, T0 + 16 * DIA)["estado"], "teste_acabou");
    }

    #[test]
    fn depois_do_teste_so_as_ferramentas_que_geram_param() {
        let dir = tempfile::tempdir().unwrap();
        let paths = Paths::under(dir.path());
        let (_, p) = chaves();
        assert!(conferir_liberado_com(&paths, "generate_3d", Some(&p), T0).is_ok());
        let fim = T0 + 20 * DIA;
        let e = conferir_liberado_com(&paths, "generate_3d", Some(&p), fim).unwrap_err();
        assert_eq!(e.codigo, "teste_acabou");
        assert!(e.mensagem.contains("compre") && e.mensagem.contains("Ativar"));
        assert!(conferir_liberado_com(&paths, "list_projects", Some(&p), fim).is_ok());
        assert!(conferir_liberado_com(&paths, "get_status", Some(&p), fim).is_ok());
    }

    #[test]
    fn ativar_libera_de_novo_e_desativar_tira_a_chave() {
        let dir = tempfile::tempdir().unwrap();
        let paths = Paths::under(dir.path());
        let (s, p) = chaves();
        situacao_com(&paths, Some(&p), T0);
        let fim = T0 + 30 * DIA;
        assert!(ativar_com(&paths, "FORNALHA-lixo.lixo", Some(&p), fim).is_err());
        let r = ativar_com(&paths, &assinar(&s, DADOS), Some(&p), fim).unwrap();
        assert_eq!(r["estado"], "ativada");
        assert_eq!(r["email"], "pessoa@exemplo.com");
        assert!(conferir_liberado_com(&paths, "generate_3d", Some(&p), fim + DIA).is_ok());
        // a chave guardada continua valendo numa nova abertura
        assert_eq!(situacao_com(&paths, Some(&p), fim + 2 * DIA)["estado"], "ativada");
        // sem a chave pública embutida, ativar avisa
        assert_eq!(ativar_com(&paths, &assinar(&s, DADOS), None, fim).unwrap_err().codigo, "sem_chave_publica");
        // o arquivo não guarda nada além do necessário
        let txt = std::fs::read_to_string(arquivo(&paths)).unwrap();
        assert!(txt.contains("primeiro_uso") && txt.contains("FORNALHA-"));
    }
}
