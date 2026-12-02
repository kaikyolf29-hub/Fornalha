//! Ritmo do 3D pela IA no processador (só roda com FORNALHA_TESTE_RITMO=<porta>, como no CI "Ritmo do 3D"):
//! manda o conceito do templário para o TRELLIS.2, mede quanto cada passo da 1ª etapa (a estrutura) leva
//! e interrompe. O CI roda duas vezes: com as instruções do servidor (AVX-512) e imitando um Ryzen da
//! série 5000 (só AVX2), para separar "processador sem as instruções" de "memória trocando com o disco"
//! (teste noturno de 28/11: no Ryzen 5 5500 o 1º passo não fechou em 1 h 40 min).

use std::collections::HashSet;
use std::time::{Duration, Instant};

use fornalha_core::comfyui;
use serde_json::{json, Value};

async fn linhas(porta: u16) -> Vec<String> {
    let v: Value = match reqwest::get(format!("http://127.0.0.1:{porta}/internal/logs/raw")).await {
        Ok(r) => r.json().await.unwrap_or(Value::Null),
        Err(_) => return vec![],
    };
    v["entries"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(|e| e["m"].as_str())
        .flat_map(|m| m.split(['\r', '\n']))
        .map(String::from)
        .collect()
}

#[tokio::test]
async fn ritmo_do_primeiro_passo_no_processador() {
    let Some(porta) = std::env::var("FORNALHA_TESTE_RITMO").ok().and_then(|p| p.parse::<u16>().ok()) else {
        eprintln!("FORNALHA_TESTE_RITMO não definido: teste pulado");
        return;
    };
    let minutos: u64 = std::env::var("FORNALHA_TESTE_MINUTOS").ok().and_then(|m| m.parse().ok()).unwrap_or(40);
    let passos_alvo: u64 = 3;
    let saida = std::path::PathBuf::from(std::env::var("FORNALHA_TESTE_SAIDA").unwrap_or_else(|_| "ritmo-saida".into()));
    std::fs::create_dir_all(&saida).unwrap();
    let png = std::fs::read(concat!(env!("CARGO_MANIFEST_DIR"), "/tests/dados/templario_conceito.png")).unwrap();
    let antes: HashSet<String> = linhas(porta).await.into_iter().collect();
    let (total_mb, livre_mb) = fornalha_core::util::system_memory_mb();
    let inicio = Instant::now();
    let tarefa = tokio::spawn(async move { comfyui::gerar_3d(porta, png, "templario_conceito.png", 7, minutos * 60 + 900, false).await });
    // (segundos desde o pedido, passos feitos, total da barra) a cada mudança
    let mut marcas: Vec<(f64, u64, u64)> = vec![];
    loop {
        tokio::time::sleep(Duration::from_secs(10)).await;
        let novas: Vec<String> = linhas(porta).await.into_iter().filter(|l| !antes.contains(l)).collect();
        if let Some((feitos, total)) = comfyui::andamento_das_linhas(&novas) {
            if marcas.last().is_none_or(|m| (m.1, m.2) != (feitos, total)) {
                let t = inicio.elapsed().as_secs_f64();
                eprintln!("{:.0} s: {feitos}/{total}", t);
                marcas.push((t, feitos, total));
            }
            if feitos >= passos_alvo {
                break;
            }
        }
        if tarefa.is_finished() || inicio.elapsed() > Duration::from_secs(minutos * 60) {
            break;
        }
    }
    let _ = reqwest::Client::new().post(format!("http://127.0.0.1:{porta}/interrupt")).send().await;
    let resultado = match tarefa.await {
        Ok(Ok((glb, _))) => json!({"terminou": true, "bytes": glb.len()}),
        Ok(Err(e)) => json!({"terminou": false, "codigo": e.codigo, "mensagem": e.mensagem}),
        Err(e) => json!({"terminou": false, "mensagem": e.to_string()}),
    };
    // segundos por passo: do 1º passo fechado ao último medido (sem o tempo de carregar o modelo)
    let fechados: Vec<&(f64, u64, u64)> = marcas.iter().filter(|m| m.1 >= 1).collect();
    let por_passo = match (fechados.first(), fechados.last()) {
        (Some(a), Some(b)) if b.1 > a.1 => Some((b.0 - a.0) / (b.1 - a.1) as f64),
        _ => None,
    };
    let rel = json!({
        "aten_cpu_capability": std::env::var("ATEN_CPU_CAPABILITY").ok(),
        "onednn_max_cpu_isa": std::env::var("ONEDNN_MAX_CPU_ISA").ok(),
        "memoria_mb": {"total": total_mb, "livre_antes": livre_mb},
        "ate_o_primeiro_passo_s": fechados.first().map(|m| m.0),
        "segundos_por_passo": por_passo,
        "marcas": marcas.iter().map(|m| json!({"s": m.0, "feitos": m.1, "total": m.2})).collect::<Vec<_>>(),
        "resultado": resultado,
    });
    std::fs::write(saida.join("ritmo.json"), serde_json::to_string_pretty(&rel).unwrap()).unwrap();
    eprintln!("{}", serde_json::to_string_pretty(&rel).unwrap());
    assert!(!fechados.is_empty(), "nenhum passo da estrutura fechou em {minutos} min: {rel}");
}
