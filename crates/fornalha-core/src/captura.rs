//! Captura de movimento por vídeo (capture_motion): vídeo de uma pessoa → movimento no banco do
//! projeto e, se pedir, no personagem.
//!
//! Quem captura é o GEM-X + SOMA-X da NVIDIA (NVIDIA Open Model License), num trabalhador Python
//! separado, como o ComfyUI ([`crate::workers::Worker::GemX`]). O trabalhador acha a pessoa por
//! subtração de fundo (sem o detector YOLOX do HumanArt, que é de pesquisa) e devolve um BVH no
//! esqueleto SOMA mais os contatos de pé e mão que o próprio GEM-X prevê. A Fornalha guarda o BVH
//! em `Motion/video-gem-x/` com o recibo do modelo, passa para o esqueleto de jogo pelo banco
//! (apply_motion, com a régua do movimento) e trava pé e mão no chão com o Kimodo (fix_contact).
//!
//! Licença: o aceite da NVIDIA é só pela janela (a ferramenta recusa sem ele num projeto comercial,
//! e a instalação do trabalhador também pede o aceite).

use std::path::Path;
use std::time::Duration;

use serde::Deserialize;
use serde_json::{json, Value};

use crate::erro::{Erro, Resultado};
use crate::geracao::rel;
use crate::licencas::Situacao;
use crate::movimento::{self, MODELO_VIDEO_GEMX};
use crate::servico::Fornalha;
use crate::workers::{self, Worker};

/// Pasta do banco onde entram as capturas do GEM-X (`Motion/<pasta>/`).
pub const PASTA: &str = "video-gem-x";

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(default)]
pub struct ArgsCaptura {
    pub projeto: Option<String>,
    /// Vídeo de uma pessoa, câmera parada (mp4, mov, webm...). No máximo 60 s por captura.
    pub video: String,
    /// Nome do clipe no banco (padrão: o nome do vídeo).
    pub nome: Option<String>,
    /// Trecho do vídeo, em segundos.
    pub inicio: Option<f64>,
    pub duracao: Option<f64>,
    /// "auto" (padrão: placa NVIDIA se tiver), "cpu" ou "cuda".
    pub dispositivo: Option<String>,
    /// Foto do lugar vazio (ajuda a achar a pessoa quando ela fica quase parada).
    pub fundo: Option<String>,
    /// Caixa fixa onde a pessoa está [x1, y1, x2, y2], em pixels (quando o fundo se mexe).
    pub caixa: Option<[f64; 4]>,
    /// Personagem (glb com esqueleto de jogo) que recebe o movimento. Sem ele, só entra no banco.
    pub personagem: Option<String>,
    /// Nome da animação no personagem (padrão: o nome do clipe).
    pub como: Option<String>,
    pub laco: Option<bool>,
    pub no_lugar: Option<bool>,
    /// Travar pé e mão no chão com o Kimodo depois de aplicar (padrão: sim).
    pub corrigir_contato: Option<bool>,
}

fn nome_do_clipe(a: &ArgsCaptura, video: &Path) -> String {
    let base = a
        .nome
        .clone()
        .filter(|n| !n.trim().is_empty())
        .unwrap_or_else(|| video.file_stem().and_then(|s| s.to_str()).unwrap_or("captura").to_string());
    let limpo = crate::util::safe_file_name(base.trim());
    if limpo.is_empty() {
        "captura".into()
    } else {
        limpo
    }
}

/// Intervalos de contato do GEM-X (quadros do vídeo, a partir de 0) → intervalos do fix_contact
/// (quadros da animação, a partir de 1). A mão parada fica onde está (pode ser parede ou mesa).
pub fn intervalos_do_video(contatos: &Value) -> Vec<Value> {
    let mut out = Vec::new();
    for membro in crate::contato::MEMBROS {
        for par in contatos[membro].as_array().into_iter().flatten() {
            let (Some(ini), Some(fim)) = (par[0].as_i64(), par[1].as_i64()) else { continue };
            let mut c = json!({"membro": membro, "inicio": ini + 1, "fim": fim + 1});
            if membro.starts_with("mao") {
                c["no_chao"] = json!(false);
            }
            out.push(c);
        }
    }
    out
}

/// O vídeo fica junto da captura no projeto (o estúdio de movimento mostra ele ao lado do boneco).
fn copiar_video(video: &Path, pasta: &Path, nome: &str) -> Option<std::path::PathBuf> {
    let ext = video.extension().and_then(|e| e.to_str()).unwrap_or("mp4").to_lowercase();
    let destino = pasta.join(format!("{nome}.{ext}"));
    if video.canonicalize().ok() == destino.canonicalize().ok() {
        return Some(destino);
    }
    std::fs::copy(video, &destino).ok().map(|_| destino)
}

/// Índice das capturas (`Motion/video-gem-x/capturas.json`): clipe → BVH, contatos, vídeo, personagem e animação.
pub fn registrar_captura(pasta: &Path, nome: &str, campos: Value) {
    let arq = pasta.join("capturas.json");
    let mut todas: Value = std::fs::read(&arq).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_else(|| json!({}));
    if !todas.is_object() {
        todas = json!({});
    }
    let item = &mut todas[nome];
    if !item.is_object() {
        *item = json!({});
    }
    crate::util::merge_patch(item, &campos);
    let _ = std::fs::write(&arq, serde_json::to_vec_pretty(&todas).unwrap_or_default());
}

/// capture_motion.
pub async fn ferramenta(f: &Fornalha, a: ArgsCaptura, quem: &str) -> Resultado<Value> {
    let p = f.projeto(a.projeto.as_deref())?;
    if a.video.trim().is_empty() {
        return Err(Erro::argumento("Diga o vídeo (video): uma pessoa inteira no quadro, câmera parada, até 60 s."));
    }
    let video = f.resolver_no_projeto(&p, &a.video);
    if !video.is_file() {
        return Err(Erro::argumento(format!("Não achei o vídeo {}.", video.display())));
    }
    if let Some(d) = a.duracao {
        if !(d > 0.0 && d <= 60.0) {
            return Err(Erro::argumento("A duração vai de 0 a 60 segundos por captura."));
        }
    }
    // licença antes de tudo: o aceite da NVIDIA é só pela janela
    if let Some(m) = f.catalogo.modelo(MODELO_VIDEO_GEMX) {
        let ctx = f.contexto(Some(&p)).await;
        match crate::licencas::situacao_no_catalogo(&f.catalogo, m, &ctx) {
            Situacao::Liberado { .. } => {}
            Situacao::PrecisaAceite { texto, .. } => {
                return Err(Erro::novo("precisa_aceite", format!("{}: a pessoa precisa aceitar pela janela (Licenças). {texto}", m.nome)))
            }
            Situacao::Bloqueado { motivo } => return Err(Erro::novo("licenca_bloqueada", motivo)),
            Situacao::PrecisaReceita { .. } => {
                return Err(Erro::novo("precisa_receita", format!("{}: informe a receita na janela.", m.nome)))
            }
        }
    }
    let inst = workers::instalacao(&f.paths, Worker::GemX).ok_or_else(|| {
        Erro::novo(
            "worker_nao_instalado",
            "A captura por vídeo (GEM-X) não está instalada: a pessoa instala pela janela (Modelos de placa), depois de aceitar a licença da NVIDIA. Roda na placa NVIDIA ou, bem mais devagar, no processador.",
        )
    })?;
    let nome = nome_do_clipe(&a, &video);
    let pasta = p.raiz.join("Motion").join(PASTA);
    std::fs::create_dir_all(&pasta).map_err(|e| Erro::io(&pasta, e))?;
    let bvh = pasta.join(format!("{nome}.bvh"));
    let dispositivo = a.dispositivo.clone().unwrap_or_else(|| "auto".into());
    // no processador, ~10 s de vídeo levam muito tempo (ver ESTADO.md); na placa, minutos
    let tempo = if dispositivo == "cuda" { Duration::from_secs(3600) } else { Duration::from_secs(6 * 3600) };
    let tarefa = json!({
        "tarefa": "capturar", "video": video, "saida": bvh, "inicio": a.inicio, "duracao": a.duracao,
        "dispositivo": dispositivo, "fundo": a.fundo.as_deref().map(|x| f.resolver_no_projeto(&p, x)), "caixa": a.caixa,
        "pasta_temporaria": f.paths.data_dir.join("tmp").join(format!("gemx_{}", crate::util::id_aleatorio(4))),
    });
    let r = workers::rodar(&f.paths, Worker::GemX, &inst, &tarefa, tempo).await?;
    let bvh_rel = rel(&p.raiz, &bvh);
    let video_no_projeto = copiar_video(&video, &pasta, &nome);
    registrar_captura(
        &pasta,
        &nome,
        json!({"bvh": bvh_rel, "contatos": rel(&p.raiz, &pasta.join(format!("{nome}.contatos.json"))),
               "video": video_no_projeto.as_deref().map(|v| rel(&p.raiz, v)), "quando": crate::util::agora_iso()}),
    );
    movimento::recibo_do_video(&pasta, std::slice::from_ref(&bvh_rel), "gem-x (capture_motion)", MODELO_VIDEO_GEMX)?;
    crate::geracao::recibo(
        f,
        &p,
        &bvh,
        MODELO_VIDEO_GEMX,
        None,
        None,
        json!({"bancada": "movimento", "captura": "video", "video": rel(&p.raiz, &video), "dispositivo": r["estatisticas"]["dispositivo"],
               "detector": r["detector"], "quadros": r["estatisticas"]["quadros"]}),
        quem,
    )
    .await?;
    let mut out = json!({
        "clipe": format!("projeto/{PASTA}:{nome}.bvh:*"),
        "arquivo": bvh_rel,
        "contatos_do_video": r["contatos"],
        "estatisticas": r["estatisticas"],
        "etapas": r["etapas"],
        "creditos_obrigatorios": ["Captura por vídeo com GEM-X e SOMA-X - NVIDIA (NVIDIA Open Model License)", "Built with DINOv3"],
    });
    let Some(personagem) = a.personagem.clone().filter(|s| !s.trim().is_empty()) else {
        out["dica"] = json!("O clipe está no banco (list_motions, fonte projeto/video-gem-x). Para pôr no personagem: apply_motion com o id do clipe, e depois fix_contact.");
        f.avisar_ponte(vec![bvh_rel]);
        return Ok(out);
    };
    let como = a.como.clone().filter(|s| !s.trim().is_empty()).unwrap_or_else(|| nome.clone());
    let laco = a.laco.unwrap_or(false);
    let aplicado = movimento::aplicar(
        f,
        movimento::ArgsAplicar {
            projeto: a.projeto.clone(),
            arquivo: personagem.clone(),
            clipes: vec![movimento::Clipe {
                id: format!("projeto/{PASTA}:{nome}.bvh:*"),
                como: como.clone(),
                laco: Some(laco),
                no_lugar: a.no_lugar,
                ..Default::default()
            }],
            corrigir: Some(true),
            video: None,
        },
        quem,
    )
    .await?;
    out["aplicado"] = aplicado.clone();
    registrar_captura(&pasta, &nome, json!({"personagem": rel(&p.raiz, &f.resolver_no_projeto(&p, &personagem)), "animacao": como}));
    out["aprovado"] = aplicado["aprovado"].clone();
    if a.corrigir_contato.unwrap_or(true) {
        // o clipe inteiro, sem laço: os quadros do vídeo são os da animação; com laço o banco recorta o ciclo
        let contatos: Vec<crate::contato::Intervalo> =
            if laco { Vec::new() } else { serde_json::from_value(json!(intervalos_do_video(&r["contatos"]))).unwrap_or_default() };
        let pedido = crate::contato::ArgsContato {
            projeto: a.projeto.clone(),
            arquivo: personagem,
            animacoes: Some(vec![como]),
            contatos,
            original: Some(false),
            corrigir: Some(true),
            ..Default::default()
        };
        let mut corrigido = crate::contato::ferramenta(f, pedido.clone(), quem).await?;
        if corrigido["aprovado"] != true && escorrega(&corrigido) && !pedido.contatos.is_empty() {
            // os contatos que o GEM-X previu não bateram com o apoio do pé no personagem: de novo, da captura
            // original guardada, com os apoios achados pela própria régua
            let de_novo = crate::contato::ArgsContato { contatos: Vec::new(), original: Some(true), ..pedido };
            let segundo = crate::contato::ferramenta(f, de_novo, quem).await?;
            out["contato_pelos_contatos_do_video"] = corrigido;
            corrigido = segundo;
            out["contatos_usados"] = json!("achados no personagem (os do vídeo deixaram o pé escorregando)");
        }
        out["aprovado"] = corrigido["aprovado"].clone();
        out["contato"] = corrigido;
    }
    out["dica"] = json!(if out["aprovado"] == true {
        "Captura no personagem, aprovada pela régua do movimento. No estúdio de movimento dá para ajustar os contatos e aplicar a correção de novo sem capturar outra vez."
    } else {
        "A captura entrou mas a régua reprovou: veja a imagem; ajuste os contatos (fix_contact) ou recorte o trecho bom (apply_motion com inicio/fim)."
    });
    Ok(out)
}

/// A régua achou pé escorregando em alguma animação do resultado do fix_contact?
fn escorrega(r: &Value) -> bool {
    r["animacoes"]
        .as_array()
        .into_iter()
        .flatten()
        .flat_map(|a| a["problemas"].as_array().cloned().unwrap_or_default())
        .any(|p| p["tipo"] == "escorrega")
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn contatos_do_video_viram_intervalos_da_animacao() {
        let v = intervalos_do_video(&json!({"pe_e": [[0, 9]], "pe_d": [], "mao_e": [[20, 30]], "mao_d": []}));
        assert_eq!(v.len(), 2);
        assert_eq!(v[0], json!({"membro": "pe_e", "inicio": 1, "fim": 10}));
        assert_eq!(v[1]["membro"], "mao_e");
        assert_eq!(v[1]["no_chao"], false);
        let i: Vec<crate::contato::Intervalo> = serde_json::from_value(json!(v)).unwrap();
        assert_eq!(i[1].inicio, 21);
    }

    #[test]
    fn indice_das_capturas_junta_os_campos() {
        let tmp = tempfile::tempdir().unwrap();
        registrar_captura(tmp.path(), "andar", json!({"bvh": "Motion/video-gem-x/andar.bvh", "video": "Motion/video-gem-x/andar.mp4"}));
        registrar_captura(tmp.path(), "andar", json!({"personagem": "Characters/aren/aren.glb", "animacao": "andar"}));
        let v: Value = serde_json::from_slice(&std::fs::read(tmp.path().join("capturas.json")).unwrap()).unwrap();
        assert_eq!(v["andar"]["video"], "Motion/video-gem-x/andar.mp4");
        assert_eq!(v["andar"]["animacao"], "andar");
    }

    #[test]
    fn nome_do_clipe_vem_do_video() {
        let a = ArgsCaptura::default();
        assert_eq!(nome_do_clipe(&a, Path::new("/x/andar na praia.mp4")), crate::util::safe_file_name("andar na praia"));
        let a = ArgsCaptura { nome: Some("chute".into()), ..Default::default() };
        assert_eq!(nome_do_clipe(&a, Path::new("/x/v.mp4")), "chute");
    }
}
