//! Fazer por código (pedido do criador e do teste noturno de 28/11): a IA conectada manda o próprio
//! script Python do Blender, quando código é o melhor caminho (uma peça que as ferramentas prontas não
//! fazem, um ajuste fino na malha, um objeto paramétrico). Roda em segundo plano, em prioridade baixa,
//! com tempo-limite, dentro da pasta do projeto; o resultado sai em .glb com uma prévia para a IA
//! conferir, o código fica guardado ao lado e tudo entra nos recibos.

use std::path::{Component, Path, PathBuf};
use std::time::Duration;

use serde::Deserialize;
use serde_json::{json, Value};

use crate::erro::{Erro, Resultado};
use crate::servico::Fornalha;

/// Tamanho máximo do código (caracteres): um script, não um programa inteiro.
const CODIGO_MAX: usize = 200_000;
const TEMPO_PADRAO_S: u64 = 300;
const TEMPO_MAX_S: u64 = 1800;

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(default)]
pub struct ArgsCodigo {
    pub projeto: Option<String>,
    /// O script Python do Blender (bpy). Tem à mão: bpy, bmesh, Vector, Matrix, math, PROJETO (pasta do
    /// projeto), SAIDA (o .glb de saída), ENTRADA (o modelo de partida, se pedido) e exportar_glb(caminho).
    pub codigo: String,
    /// Onde sai o .glb, relativo ao projeto (padrão: ai/codigo/<nome>.glb).
    pub saida: Option<String>,
    /// Modelo do projeto para importar antes do código (para editar em vez de começar do zero).
    pub entrada: Option<String>,
    /// Nome curto do que o código faz (vira o nome do arquivo e vai no recibo).
    pub nome: Option<String>,
    /// O que o código faz, em palavras (vai no recibo).
    pub descricao: Option<String>,
    /// Tempo-limite em segundos (padrão 300, máximo 1800).
    pub segundos: Option<u64>,
    /// Prévia renderizada do resultado (padrão: sim).
    pub previa: Option<bool>,
    /// Passar as animações que o código criou ou mexeu pela régua do movimento (padrão: sim).
    pub conferir: Option<bool>,
    /// Corrigir sozinho o que a régua reprovar (padrão: sim).
    pub corrigir: Option<bool>,
}

/// O caminho fica dentro do projeto? (relativo, sem "..", ou absoluto dentro da raiz)
fn dentro_do_projeto(raiz: &Path, c: &str) -> Option<PathBuf> {
    let caminho = PathBuf::from(c.replace('\\', "/"));
    if caminho.components().any(|p| matches!(p, Component::ParentDir)) {
        return None;
    }
    // no Windows "/outro" não é absoluto (falta a letra), mas o join troca a raiz: vale como absoluto
    if caminho.is_absolute() || caminho.components().any(|p| matches!(p, Component::RootDir | Component::Prefix(_))) {
        return caminho.starts_with(raiz).then_some(caminho);
    }
    Some(raiz.join(caminho))
}

pub async fn rodar(f: &Fornalha, a: ArgsCodigo, quem: &str) -> Resultado<Value> {
    let p = f.projeto(a.projeto.as_deref())?;
    if a.codigo.trim().is_empty() {
        return Err(Erro::argumento("Mande o código em \"codigo\" (Python do Blender)."));
    }
    if a.codigo.chars().count() > CODIGO_MAX {
        return Err(Erro::argumento(format!("O código passa de {CODIGO_MAX} caracteres: divida em partes menores.")));
    }
    let nome = crate::projeto::nome_de_pasta(a.nome.as_deref().unwrap_or("codigo"));
    let nome = if nome.is_empty() { "codigo".to_string() } else { nome };
    let saida = match a.saida.as_deref() {
        Some(s) => dentro_do_projeto(&p.raiz, s)
            .filter(|c| c.extension().is_some_and(|e| e.eq_ignore_ascii_case("glb")))
            .ok_or_else(|| Erro::argumento("A saída precisa ser um .glb dentro da pasta do projeto."))?,
        None => p.raiz.join("ai/codigo").join(format!("{nome}.glb")),
    };
    let entrada = match a.entrada.as_deref() {
        Some(e) => Some(
            dentro_do_projeto(&p.raiz, e)
                .filter(|c| c.is_file())
                .ok_or_else(|| Erro::argumento(format!("O modelo de entrada {e} não existe no projeto.")))?,
        ),
        None => None,
    };
    if let Some(d) = saida.parent() {
        std::fs::create_dir_all(d).map_err(|e| Erro::io(d, e))?;
    }
    // o código fica guardado ao lado do resultado: dá para refazer, revisar e ele vai no recibo
    let arq_codigo = saida.with_extension("codigo.py");
    std::fs::write(&arq_codigo, &a.codigo).map_err(|e| Erro::io(&arq_codigo, e))?;
    let antes = std::fs::metadata(&saida).and_then(|m| m.modified()).ok();
    let previa = saida.with_extension("previa.png");
    let tempo = a.segundos.unwrap_or(TEMPO_PADRAO_S).clamp(10, TEMPO_MAX_S);
    let tarefa = json!({
        "tarefa": "codigo", "codigo": a.codigo, "projeto": p.raiz, "saida": saida, "entrada": entrada,
        "previa": a.previa.unwrap_or(true), "previa_arquivo": previa,
        "conferir": a.conferir.unwrap_or(true), "corrigir": a.corrigir.unwrap_or(true),
    });
    let r = crate::geracao::forjar_com_tempo(f, &tarefa, Duration::from_secs(tempo)).await?;
    let rel = |c: &Path| crate::geracao::rel(&p.raiz, c);
    if !r["erro_do_codigo"].is_null() {
        return Ok(json!({
            "ok": false,
            "erro_do_codigo": r["erro_do_codigo"],
            "saida_do_codigo": r["saida_do_codigo"],
            "codigo": rel(&arq_codigo),
            "dica": "O código parou com erro (a linha é a do seu código). Conserte e mande de novo; nada foi gravado em SAIDA.",
        }));
    }
    let mudou = std::fs::metadata(&saida).and_then(|m| m.modified()).ok();
    let mut arquivos = serde_json::Map::new();
    let parametros = json!({"codigo": rel(&arq_codigo), "linhas": a.codigo.lines().count(), "entrada": entrada.as_deref().map(rel)});
    if saida.is_file() && (antes.is_none() || mudou != antes) {
        crate::geracao::recibo(f, &p, &saida, "codigo-blender", a.descricao.clone(), None, parametros.clone(), quem).await?;
        arquivos.insert("modelo".into(), json!(rel(&saida)));
    }
    if previa.is_file() {
        arquivos.insert("previa".into(), json!(rel(&previa)));
    }
    if let Some(m) = r["arquivos"]["movimento"].as_str() {
        arquivos.insert("movimento".into(), json!(rel(Path::new(m))));
    }
    arquivos.insert("codigo".into(), json!(rel(&arq_codigo)));
    f.avisar_ponte(arquivos.values().filter_map(|v| v.as_str()).map(String::from).collect());
    let tem_modelo = arquivos.contains_key("modelo");
    Ok(json!({
        "ok": true,
        "arquivos": arquivos,
        "estatisticas": r["estatisticas"],
        "animacoes": r["animacoes"],
        // a régua do movimento nas animações que o código criou ou mexeu (null quando não mexeu em animação)
        "movimento": r["movimento"],
        "saida_do_codigo": r["saida_do_codigo"],
        "segundos_blender": r["segundos"],
        "dica": if tem_modelo {
            if r["movimento"].is_object() {
                "Olhe a prévia e a folha do movimento (a régua já conferiu e corrigiu o que deu). Se ainda reprovar, ajuste o código ou use show_motion/edit_motion. Para pôr no jogo: import_to_engine."
            } else {
                "Olhe a prévia antes de dar por pronto. Para limpar (tamanho real, pivô no chão, colisão) e pôr no jogo, use generate_3d com entrada = o modelo; para um personagem, create_skeleton e check_motion."
            }
        } else {
            "O código rodou, mas a cena terminou sem malha: nada foi gravado. Crie os objetos na cena (ou exporte você mesmo para SAIDA)."
        },
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn caminho_fica_dentro_do_projeto() {
        let raiz = Path::new("/jogos/meu");
        assert_eq!(dentro_do_projeto(raiz, "Items/cadeira.glb"), Some(PathBuf::from("/jogos/meu/Items/cadeira.glb")));
        assert_eq!(dentro_do_projeto(raiz, "../fora.glb"), None);
        assert_eq!(dentro_do_projeto(raiz, "Items/../../fora.glb"), None);
        assert_eq!(dentro_do_projeto(raiz, "/outro/lugar.glb"), None);
        assert_eq!(dentro_do_projeto(raiz, "/jogos/meu/World/x.glb"), Some(PathBuf::from("/jogos/meu/World/x.glb")));
    }
}
