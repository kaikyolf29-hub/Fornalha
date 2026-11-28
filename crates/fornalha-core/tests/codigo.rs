//! Fazer por código (run_blender_code): o script da IA roda no Blender de verdade, sai em .glb com
//! prévia e recibo; erro no código volta com a linha; caminho fora do projeto é recusado.
//! Precisa do Blender (FORNALHA_TESTE_BLENDER ou instalado); sem ele, pula.

mod comum;

use fornalha_core::externas::{self, Programa};
use fornalha_core::paths::Paths;
use fornalha_core::servico::Fornalha;
use serde_json::json;

const CADEIRA: &str = r#"
import bpy
mat = bpy.data.materials.new("madeira")
mat.use_nodes = True
mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.35, 0.2, 0.1, 1)
def caixa(nome, x, y, z, sx, sy, sz):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.object
    o.name = nome
    o.scale = (sx, sy, sz)
    o.data.materials.append(mat)
    return o
caixa("assento", 0, 0, 0.45, 0.45, 0.45, 0.05)
for i, (x, y) in enumerate([(-0.2, -0.2), (0.2, -0.2), (-0.2, 0.2), (0.2, 0.2)]):
    caixa(f"perna_{i}", x, y, 0.21, 0.04, 0.04, 0.42)
caixa("encosto", 0, 0.2, 0.75, 0.45, 0.04, 0.55)
print("cadeira com", len(bpy.context.scene.objects), "peças em", PROJETO)
"#;

#[tokio::test]
async fn codigo_da_ia_vira_modelo_com_previa_e_recibo() {
    let Some(blender) = externas::achar_para_teste(Programa::Blender).await else {
        eprintln!("Blender não encontrado: teste pulado (defina FORNALHA_TESTE_BLENDER)");
        return;
    };
    let tmp = tempfile::tempdir().unwrap();
    let f = Fornalha::para_testes(Paths::under(tmp.path()), comum::detection("sem-placa"));
    f.definir_programa(Programa::Blender, Some(blender.caminho)).await.unwrap();
    f.chamar("create_project", json!({"nome": "Por Codigo", "pasta_pai": tmp.path()}), "teste").await.unwrap();

    let r = f
        .chamar(
            "run_blender_code",
            json!({"codigo": CADEIRA, "saida": "Items/cadeira.glb", "nome": "cadeira", "descricao": "cadeira de madeira"}),
            "teste",
        )
        .await
        .unwrap();
    eprintln!("{}", serde_json::to_string_pretty(&r).unwrap());
    assert_eq!(r["ok"], true, "{r}");
    assert_eq!(r["arquivos"]["modelo"], "Items/cadeira.glb");
    assert!(r["saida_do_codigo"].as_str().unwrap().contains("cadeira com 6 peças"), "{r}");
    let p = f.projeto(None).unwrap();
    let glb = std::fs::read(p.raiz.join("Items/cadeira.glb")).unwrap();
    assert_eq!(&glb[0..4], b"glTF");
    assert!(p.raiz.join("Items/cadeira.previa.png").is_file(), "a prévia para a IA conferir");
    assert!(p.raiz.join("Items/cadeira.codigo.py").is_file(), "o código guardado ao lado");
    assert!(!p.raiz.join("Items/.cadeira.glb.parte.glb").exists(), "sem o arquivo temporário");
    let altura = r["estatisticas"]["altura_m"].as_f64().unwrap();
    assert!((altura - 1.025).abs() < 0.05, "altura {altura}");
    let recibos = f.chamar("list_receipts", json!({}), "teste").await.unwrap();
    assert!(
        recibos["recibos"].as_array().unwrap().iter().any(|x| x["arquivo"] == "Items/cadeira.glb" && x["modelo"]["id"] == "codigo-blender"),
        "{recibos}"
    );

    // erro no código: volta com a linha, sem gravar nada
    let r = f
        .chamar("run_blender_code", json!({"codigo": "import bpy\n\nx = 1\nbpy.ops.nao_existe()\n", "nome": "quebrado"}), "teste")
        .await
        .unwrap();
    assert_eq!(r["ok"], false, "{r}");
    assert_eq!(r["erro_do_codigo"]["linha"], 4, "{r}");
    assert!(!p.raiz.join("ai/codigo/quebrado.glb").exists());

    // fora do projeto: recusado antes de rodar
    let e = f.chamar("run_blender_code", json!({"codigo": "pass", "saida": "../fora.glb"}), "teste").await.unwrap_err();
    assert!(e.mensagem.contains("dentro da pasta do projeto"), "{}", e.mensagem);
}
