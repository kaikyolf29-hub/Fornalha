//! A chave gerada pela loja (site/lib/loja.js, Web Crypto) é aceita pelo app (Rust), sem internet.
//! O par de chaves do exemplo é só de teste; a privada foi descartada.

use fornalha_core::acesso;
use fornalha_core::paths::Paths;

fn exemplo() -> serde_json::Value {
    serde_json::from_str(include_str!("fixtures/chave_da_loja.json")).unwrap()
}

#[test]
fn chave_feita_pela_loja_em_javascript_vale_no_app() {
    let f = exemplo();
    let publica = acesso::ler_chave_publica(f["publica"].as_str().unwrap()).expect("chave pública");
    let d = acesso::conferir_chave(f["chave"].as_str().unwrap(), &publica).unwrap();
    assert_eq!(d.c, "cs_test_exemplo");
    assert_eq!(d.e, "exemplo@exemplo.com");
    assert_eq!(d.d, "2026-11-28");
}

#[test]
fn ativar_com_a_chave_da_loja_libera_depois_do_teste() {
    let f = exemplo();
    let dir = tempfile::tempdir().unwrap();
    let paths = Paths::under(dir.path());
    let publica = acesso::ler_chave_publica(f["publica"].as_str().unwrap()).unwrap();
    let t0 = 1_800_000_000;
    acesso::situacao_com(&paths, Some(&publica), t0);
    let fim = t0 + 40 * 86_400;
    assert_eq!(acesso::conferir_liberado_com(&paths, "generate_concept", Some(&publica), fim).unwrap_err().codigo, "teste_acabou");
    let s = acesso::ativar_com(&paths, f["chave"].as_str().unwrap(), Some(&publica), fim).unwrap();
    assert_eq!(s["estado"], "ativada");
    assert!(acesso::conferir_liberado_com(&paths, "generate_concept", Some(&publica), fim).is_ok());
}
