//! Captura por vídeo com o GEM-X de verdade (só roda com FORNALHA_TESTE_GEMX=1, como no CI "Captura por
//! vídeo"; o criador pediu esta medição na issue #4). O personagem da Forja anda no lugar por 10 s num
//! vídeo renderizado pelo Blender; o GEM-X (instalado pelo instalador da Fornalha, FORNALHA_WORKER_GEM_X)
//! captura o vídeo no processador, o banco passa o movimento para o esqueleto de jogo, o Kimodo trava o
//! pé e a régua confere. Mede o tempo de cada etapa e grava tudo em FORNALHA_TESTE_SAIDA.

mod comum;

use std::path::{Path, PathBuf};
use std::time::Instant;

use fornalha_core::externas::{self, Programa};
use fornalha_core::paths::Paths;
use fornalha_core::servico::Fornalha;
use serde_json::{json, Value};

/// Andar no lugar (esteira), 30 qps, nomes do ACCAD: a mesma conta por IK do teste da correção de contato.
fn bvh_andar_no_lugar(quadros: usize) -> String {
    let mut h =
        String::from("HIERARCHY\nROOT Hips\n{\n OFFSET 0 94 0\n CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation\n");
    fn junta(nome: &str, off: (f64, f64, f64), filhos: &[String]) -> String {
        let mut s = format!("JOINT {nome}\n{{\n OFFSET {} {} {}\n CHANNELS 3 Zrotation Xrotation Yrotation\n", off.0, off.1, off.2);
        if filhos.is_empty() {
            s += " End Site\n {\n  OFFSET 0 5 0\n }\n";
        }
        for f in filhos {
            s += f;
        }
        s + "}\n"
    }
    let cabeca = junta("Neck", (0.0, 20.0, 0.0), &[junta("Head", (0.0, 10.0, 0.0), &[])]);
    let mut bracos = Vec::new();
    for (lado, x) in [("Left", 1.0), ("Right", -1.0)] {
        let mao = junta(&format!("{lado}Hand"), (x * 25.0, 0.0, 0.0), &[]);
        let ante = junta(&format!("{lado}ForeArm"), (x * 27.0, 0.0, 0.0), &[mao]);
        let braco = junta(&format!("{lado}Arm"), (x * 15.0, 0.0, 0.0), &[ante]);
        bracos.push(junta(&format!("{lado}Shoulder"), (x * 3.0, 18.0, 0.0), &[braco]));
    }
    let mut filhos_peito = vec![cabeca];
    filhos_peito.extend(bracos);
    let peito = junta("Spine1", (0.0, 12.0, 0.0), &filhos_peito);
    h += &junta("ToSpine", (0.0, 6.0, 0.0), &[junta("Spine", (0.0, 10.0, 0.0), &[peito])]);
    for (lado, x) in [("Left", 1.0), ("Right", -1.0)] {
        let dedo = junta(&format!("{lado}ToeBase"), (0.0, -4.0, 12.0), &[]);
        let pe = junta(&format!("{lado}Foot"), (0.0, -42.0, 0.0), &[dedo]);
        let canela = junta(&format!("{lado}Leg"), (0.0, -43.0, 0.0), &[pe]);
        h += &junta(&format!("{lado}UpLeg"), (x * 9.0, -2.0, 0.0), &[canela]);
    }
    h += "}\n";
    let (ciclo, v, altura, l1, l2) = (40.0f64, 80.0f64, 84.0f64, 43.0f64, 42.0f64);
    h += &format!("MOTION\nFrames: {quadros}\nFrame Time: 0.0333333\n");
    for q in 0..quadros {
        // o corpo anda e o "chão" volta: o quadril fica parado em z = 0
        let andou = v * q as f64 / 30.0;
        let mut rot = vec![0.0f64; 21];
        for (coxa, fase0) in [(13usize, 0.0f64), (17usize, 20.0f64)] {
            let c = (q as f64 + fase0) % ciclo;
            let passo = ((q as f64 + fase0) / ciclo).floor();
            let plantado = v * (passo * ciclo + 12.0 - fase0) / 30.0;
            let (pz, py) = if c < 24.0 {
                (plantado, 7.0)
            } else {
                let s = (c - 24.0) / 16.0;
                (plantado + v * ciclo / 30.0 * s, 7.0 + 10.0 * (std::f64::consts::PI * s).sin())
            };
            let (dz, dy) = (pz - andou, py - (altura - 2.0));
            let d = (dz * dz + dy * dy).sqrt().min(l1 + l2 - 0.1);
            let theta = (-dz).atan2(-dy);
            let alfa = ((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d)).clamp(-1.0, 1.0).acos();
            let t1 = theta - alfa;
            let (kz, ky) = (andou - l1 * t1.sin(), (altura - 2.0) - l1 * t1.cos());
            let t2 = (-(pz - kz)).atan2(-(py - ky));
            rot[coxa] = t1.to_degrees();
            rot[coxa + 1] = (t2 - t1).to_degrees();
            rot[coxa + 2] = -t2.to_degrees();
        }
        // braços balançam ao contrário das pernas (fica mais parecido com gente andando)
        let balanco = 18.0 * (2.0 * std::f64::consts::PI * q as f64 / ciclo).sin();
        let mut linha = vec![0.0, altura, 0.0, 0.0, 0.0, 0.0];
        for (i, x) in rot.into_iter().enumerate() {
            // braço (6 esquerdo, 10 direito): desce 70° e balança para a frente e para trás (canal Y)
            match i {
                6 => linha.extend([-70.0, 0.0, balanco]),
                10 => linha.extend([70.0, 0.0, balanco]),
                _ => linha.extend([0.0, x, 0.0]),
            }
        }
        h += &linha.iter().map(|x| format!("{x:.4}")).collect::<Vec<_>>().join(" ");
        h += "\n";
    }
    h
}

/// Script do Blender que renderiza o vídeo de referência (10 s, 30 qps) do personagem andando.
const CODIGO_DO_VIDEO: &str = r#"
import os
cena = bpy.context.scene
arm = ARMADURA
acao = bpy.data.actions["andar_referencia"]
ad = arm.animation_data or arm.animation_data_create()
ad.action = acao
if hasattr(ad, "action_slot") and ad.action_slot is None and getattr(acao, "slots", None):
    ad.action_slot = acao.slots[0]
cena.frame_start, cena.frame_end = 1, 300
cena.render.fps = 30
cena.render.engine = "BLENDER_WORKBENCH"
sh = cena.display.shading
sh.light = "STUDIO"
sh.color_type = "MATERIAL"
sh.show_shadows = True
sh.show_cavity = True
cena.render.resolution_x, cena.render.resolution_y, cena.render.resolution_percentage = 480, 640, 100
mundo = cena.world or bpy.data.worlds.new("mundo")
cena.world = mundo
mundo.color = (0.42, 0.44, 0.47)
chao = bpy.data.meshes.new("chao_video")
chao.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)])
mat = bpy.data.materials.new("chao_video")
mat.diffuse_color = (0.30, 0.27, 0.23, 1.0)
chao.materials.append(mat)
o = bpy.data.objects.new("chao_video", chao)
cena.collection.objects.link(o)
cam = bpy.data.objects.new("camera_video", bpy.data.cameras.new("camera_video"))
cena.collection.objects.link(cam)
cam.location = Vector((1.6, -3.9, 1.15))
cam.rotation_euler = (Vector((0.0, 0.0, 0.85)) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 50
cena.camera = cam
s = cena.render.image_settings
try:
    s.media_type = "VIDEO"
except Exception:
    pass
s.file_format = "FFMPEG"
cena.render.ffmpeg.format = "MPEG4"
cena.render.ffmpeg.codec = "H264"
cena.render.ffmpeg.constant_rate_factor = "HIGH"
os.makedirs(os.path.join(PROJETO, "Referencias"), exist_ok=True)
cena.render.filepath = os.path.join(PROJETO, "Referencias", "andar_referencia.mp4")
bpy.ops.render.render(animation=True)
try:
    s.media_type = "IMAGE"
except Exception:
    pass
s.file_format = "PNG"
# a foto do lugar vazio (o personagem anda no lugar: o corpo quase não sai da mediana dos quadros)
escondidos = [x for x in cena.objects if x not in (o, cam) and x.type not in ("LIGHT", "CAMERA") and not x.hide_render]
for x in escondidos:
    x.hide_render = True
cena.frame_set(1)
cena.render.filepath = os.path.join(PROJETO, "Referencias", "fundo.png")
bpy.ops.render.render(write_still=True)
for x in escondidos:
    x.hide_render = False
bpy.data.objects.remove(o, do_unlink=True)
bpy.data.objects.remove(cam, do_unlink=True)
try:
    s.media_type = "IMAGE"
except Exception:
    pass
s.file_format = "PNG"
"#;

async fn chamar(f: &Fornalha, nome: &str, args: Value) -> Value {
    match f.chamar(nome, args, "claude-code").await {
        Ok(v) => v,
        Err(e) => panic!("{nome} falhou: {} ({})", e.mensagem, e.codigo),
    }
}

fn guardar(saida: &Path, nome: &str, v: &Value) {
    std::fs::write(saida.join(nome), serde_json::to_string_pretty(v).unwrap()).unwrap();
}

#[tokio::test]
async fn gemx_captura_um_video_de_10_s_no_processador() {
    if std::env::var("FORNALHA_TESTE_GEMX").ok().as_deref() != Some("1") {
        eprintln!("FORNALHA_TESTE_GEMX não definido: teste pulado");
        return;
    }
    let saida = PathBuf::from(std::env::var("FORNALHA_TESTE_SAIDA").unwrap_or_else(|_| "captura-video-saida".into()));
    std::fs::create_dir_all(&saida).unwrap();
    let tmp = tempfile::tempdir().unwrap();
    let blender = externas::achar_para_teste(Programa::Blender).await.expect("Blender (FORNALHA_TESTE_BLENDER)");
    let f = Fornalha::para_testes(Paths::under(tmp.path()), comum::detection("rtx4060ti16-windows"));
    f.definir_programa(Programa::Blender, Some(blender.caminho)).await.unwrap();
    f.definir_porta_ignis(1).unwrap();
    // o criador pediu a medição (issue #4); na máquina da pessoa o aceite é só pela janela
    f.definir_estudio(fornalha_core::config::Estudio { receita_anual_usd: None, licencas_aceitas: vec!["nvidia-gem-x".into()] }).unwrap();
    let p = chamar(&f, "create_project", json!({"nome": "Captura por video"})).await;
    let raiz = PathBuf::from(p["raiz"].as_str().unwrap());

    let t = Instant::now();
    chamar(&f, "create_character", json!({"nome": "Aren", "conceito": false})).await;
    std::fs::create_dir_all(raiz.join("Referencias")).unwrap();
    std::fs::write(raiz.join("Referencias/andar_no_lugar.bvh"), bvh_andar_no_lugar(300)).unwrap();
    chamar(
        &f,
        "apply_motion",
        json!({"arquivo": "Characters/aren/aren.glb", "corrigir": false,
               "clipes": [{"id": "Referencias/andar_no_lugar.bvh", "como": "andar_referencia", "laco": false, "no_lugar": true}]}),
    )
    .await;
    // o vídeo só do andar (o vídeo do apply_motion passa todas as animações do personagem e estoura o tempo no
    // processador): Workbench com as cores dos materiais, chão e fundo parados, câmera de frente em 3/4
    let r = chamar(
        &f,
        "run_blender_code",
        json!({"entrada": "Characters/aren/aren.glb", "saida": "ai/codigo/video_referencia.glb", "segundos": 1800, "codigo": CODIGO_DO_VIDEO}),
    )
    .await;
    eprintln!("run_blender_code: {}", r["segundos_blender"]);
    let video = raiz.join("Referencias/andar_referencia.mp4");
    assert!(video.is_file(), "o Blender renderizou o vídeo: {r}");
    let s_video = t.elapsed().as_secs_f64();
    eprintln!("vídeo de referência ({s_video:.0} s): {}", video.display());
    let _ = std::fs::copy(&video, saida.join("andar_referencia.mp4"));
    let _ = std::fs::copy(raiz.join("Referencias/fundo.png"), saida.join("fundo.png"));

    let t = Instant::now();
    let c = f
        .chamar(
            "capture_motion",
            json!({"video": video, "nome": "andar_capturado", "personagem": "Characters/aren/aren.glb", "como": "andar_do_video", "dispositivo": "cpu",
                   "fundo": "Referencias/fundo.png"}),
            "claude-code",
        )
        .await;
    let s_captura = t.elapsed().as_secs_f64();
    let medida = json!({"segundos_renderizar_video": s_video, "segundos_captura_total": s_captura, "quadros_do_video": 300});
    eprintln!("medida: {medida}");
    guardar(&saida, "medida.json", &medida);
    let c = match c {
        Ok(v) => v,
        Err(e) => {
            guardar(&saida, "erro.json", &json!({"codigo": e.codigo, "mensagem": e.mensagem}));
            panic!("capture_motion falhou depois de {s_captura:.0} s: {} ({})", e.mensagem, e.codigo);
        }
    };
    guardar(&saida, "capture_motion.json", &c);
    for (de, para) in [
        ("Motion/video-gem-x/andar_capturado.bvh", "andar_capturado.bvh"),
        ("Motion/video-gem-x/andar_capturado.contatos.json", "andar_capturado.contatos.json"),
        ("Characters/aren/aren.glb", "aren_com_captura.glb"),
    ] {
        let _ = std::fs::copy(raiz.join(de), saida.join(para));
    }
    eprintln!("etapas: {}", serde_json::to_string_pretty(&c["etapas"]).unwrap());
    eprintln!("estatísticas: {}", c["estatisticas"]);
    assert!(raiz.join("Motion/video-gem-x/andar_capturado.bvh").is_file());
    let quadros = c["estatisticas"]["quadros"].as_u64().unwrap();
    assert!((290..=310).contains(&quadros), "{quadros} quadros");
    assert!(c["estatisticas"]["quadros_com_pessoa"].as_u64().unwrap() > 250, "{}", c["estatisticas"]);
    let nomes: Vec<&str> = c["aplicado"]["animacoes"].as_array().unwrap().iter().filter_map(|a| a["nome"].as_str()).collect();
    assert!(nomes.contains(&"andar_do_video"), "{nomes:?}");
    eprintln!("régua: aprovado = {} / {}", c["aprovado"], c["contato"]["animacoes"]);
    assert_eq!(c["aprovado"], true, "a régua do movimento aprova a captura no personagem");
}
