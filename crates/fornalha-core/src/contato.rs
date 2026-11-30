//! Correção de contato: trava pé e mão no chão por intervalo, com o **Kimodo MotionCorrection** da NVIDIA
//! (Apache-2.0, C++ com Eigen MPL2), compilado para dentro da Fornalha (`kimodo/`, `build.rs`). Roda no
//! processador de qualquer PC, sem placa e sem Python.
//!
//! O caminho tem três passos:
//! 1. o Blender lê a animação (`contato_ler`, em `fc_contato.py`): para cada quadro, a rotação de cada osso
//!    em relação ao descanso e a posição no mundo (Y para cima), os intervalos de contato do pé (achados
//!    sozinhos ou pedidos) e os pinos (mão no chão, pé num degrau) já resolvidos em pose alvo;
//! 2. aqui, o Kimodo corrige ([`corrigir`]);
//! 3. o Blender grava a correção, confere com a régua do movimento e regrava o glb (`contato_gravar`).
//!
//! A primeira leitura guarda a animação como estava (a "captura original", em `.contato/<personagem>/`):
//! corrigir de novo com outros intervalos parte dela, sem rodar a captura de novo e sem somar correções.

use std::collections::BTreeMap;
use std::ffi::{c_char, c_int};
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::erro::{Erro, Resultado};
use crate::externas::Achado;

extern "C" {
    fn fornalha_kimodo_corrigir(
        n_quadros: c_int,
        n_juntas: c_int,
        raiz: *mut f32,
        rot: *mut f32,
        raiz_alvo: *const f32,
        rot_alvo: *const f32,
        mascara_mao_e: *const f32,
        mascara_mao_d: *const f32,
        mascara_pe_e: *const f32,
        mascara_pe_d: *const f32,
        mascara_raiz: *const f32,
        contatos: *const f32,
        pais: *const c_int,
        ref_t: *const f32,
        ref_r: *const f32,
        mao_e: c_int,
        mao_d: c_int,
        pe_e: c_int,
        pe_d: c_int,
        limiar_contato: f32,
        margem_raiz: f32,
        alturas: *const f32,
        erro: *mut c_char,
        tamanho_erro: c_int,
    ) -> c_int;
}

/// Uma junta do esqueleto, na ordem em que o pai vem antes do filho (a 0 é o quadril).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Junta {
    pub nome: String,
    /// Índice do pai (-1 no quadril).
    pub pai: i32,
    /// Posição da cabeça do osso no descanso, no mundo (Y para cima, metros).
    pub descanso: [f32; 3],
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Mascaras {
    pub mao_e: Vec<f32>,
    pub mao_d: Vec<f32>,
    pub pe_e: Vec<f32>,
    pub pe_d: Vec<f32>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct Indices {
    pub mao_e: usize,
    pub mao_d: usize,
    pub pe_e: usize,
    pub pe_d: usize,
}

/// Uma pose de junta: rotação no mundo em relação ao descanso (w, x, y, z) e posição no mundo.
pub type Global = [f32; 7];

/// O que o Blender manda para a correção (uma animação).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Pedido {
    pub nome: String,
    pub juntas: Vec<Junta>,
    /// Por quadro, por junta.
    pub globais: Vec<Vec<Global>>,
    /// Pose alvo dos quadros com pino (índice do quadro → pose), já com a mão ou o pé no lugar.
    #[serde(default)]
    pub alvos: BTreeMap<String, Vec<Global>>,
    /// Por quadro: pé esquerdo (tornozelo, ponta), pé direito (tornozelo, ponta).
    pub contatos: Vec<[f32; 4]>,
    #[serde(default)]
    pub mascaras: Mascaras,
    pub indices: Indices,
    /// Velocidade do chão (x, z em m/s) num ciclo no lugar: o pé de apoio anda para trás de propósito.
    #[serde(default)]
    pub deriva: Option<[f32; 2]>,
    #[serde(default = "fps_padrao")]
    pub fps: f32,
}

fn fps_padrao() -> f32 {
    30.0
}

/// O que volta para o Blender.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Corrigido {
    pub nome: String,
    pub juntas: Vec<String>,
    pub globais: Vec<Vec<Global>>,
    /// Ossos que a correção mexeu (os outros ficam como estavam).
    pub mudaram: Vec<String>,
    pub maior_giro_graus: f32,
    pub quadril_moveu_cm: f32,
}

type Quat = [f32; 4]; // w, x, y, z

fn qmul(a: Quat, b: Quat) -> Quat {
    [
        a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
        a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
        a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
        a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
    ]
}

fn qconj(a: Quat) -> Quat {
    [a[0], -a[1], -a[2], -a[3]]
}

fn qnorm(a: Quat) -> Quat {
    let n = (a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3]).sqrt();
    if n < 1e-12 {
        [1.0, 0.0, 0.0, 0.0]
    } else {
        [a[0] / n, a[1] / n, a[2] / n, a[3] / n]
    }
}

fn qgira(q: Quat, v: [f32; 3]) -> [f32; 3] {
    let p = qmul(qmul(q, [0.0, v[0], v[1], v[2]]), qconj(q));
    [p[1], p[2], p[3]]
}

/// Ângulo entre duas rotações, em graus.
fn angulo(a: Quat, b: Quat) -> f32 {
    let d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]).abs().min(1.0);
    2.0 * d.acos().to_degrees()
}

fn quat_de(g: &Global) -> Quat {
    qnorm([g[0], g[1], g[2], g[3]])
}

/// Quadro do mundo → (translação da raiz, rotações locais) no formato do Kimodo.
fn locais(juntas: &[Junta], quadro: &[Global], deriva: [f32; 3]) -> ([f32; 3], Vec<Quat>) {
    let rot = juntas
        .iter()
        .enumerate()
        .map(|(j, x)| {
            let q = quat_de(&quadro[j]);
            if x.pai < 0 {
                q
            } else {
                qnorm(qmul(qconj(quat_de(&quadro[x.pai as usize])), q))
            }
        })
        .collect();
    let r = &quadro[0];
    ([r[4] + deriva[0], r[5] + deriva[1], r[6] + deriva[2]], rot)
}

/// Rotações locais → mundo (a posição de cada junta sai do descanso: o Kimodo não estica osso).
fn mundo(juntas: &[Junta], raiz: [f32; 3], rot: &[Quat]) -> Vec<Global> {
    let mut out: Vec<Global> = Vec::with_capacity(juntas.len());
    for (j, x) in juntas.iter().enumerate() {
        let (q, p) = if x.pai < 0 {
            (qnorm(rot[j]), raiz)
        } else {
            let pai = &out[x.pai as usize];
            let qp = quat_de(pai);
            let d = juntas[x.pai as usize].descanso;
            let off = qgira(qp, [x.descanso[0] - d[0], x.descanso[1] - d[1], x.descanso[2] - d[2]]);
            (qnorm(qmul(qp, rot[j])), [pai[4] + off[0], pai[5] + off[1], pai[6] + off[2]])
        };
        out.push([q[0], q[1], q[2], q[3], p[0], p[1], p[2]]);
    }
    out
}

/// Limiar do contato (0 a 1) e quanto o quadril pode se afastar do alvo nos quadros com pino (metros).
const LIMIAR_CONTATO: f32 = 0.5;
const MARGEM_RAIZ: f32 = 0.04;

/// Corrige uma animação com o Kimodo MotionCorrection.
/// Onde a captura pisa: a altura baixa (5% dos quadros) do tornozelo e da ponta de cada pé, na ordem que o
/// Kimodo lê (direito, esquerdo, ponta direita, ponta esquerda). O descanso do personagem pode ficar mais alto
/// ou mais baixo que o chão da captura, e travar a ponta na altura do descanso girava o pé inteiro.
fn alturas_do_chao(p: &Pedido) -> [f32; 4] {
    let baixa = |k: Option<usize>| -> f32 {
        let Some(k) = k else { return f32::NAN };
        let mut ys: Vec<f32> = p.globais.iter().filter_map(|q| q.get(k).map(|x| x[5])).filter(|y| y.is_finite()).collect();
        if ys.is_empty() {
            return f32::NAN;
        }
        ys.sort_by(|a, b| a.total_cmp(b));
        ys[(ys.len() as f32 * 0.05) as usize]
    };
    let ponta = |pe: usize| p.juntas.iter().position(|x| x.pai == pe as i32);
    [baixa(Some(p.indices.pe_d)), baixa(Some(p.indices.pe_e)), baixa(ponta(p.indices.pe_d)), baixa(ponta(p.indices.pe_e))]
}

pub fn corrigir(p: &Pedido) -> Resultado<Corrigido> {
    let n = p.globais.len();
    let j = p.juntas.len();
    if n < 2 {
        return Err(Erro::argumento(format!("A animação {} tem menos de 2 quadros.", p.nome)));
    }
    if j == 0 || p.juntas[0].pai != -1 || p.juntas.iter().enumerate().any(|(i, x)| i > 0 && (x.pai < 0 || x.pai as usize >= i)) {
        return Err(Erro::argumento("Esqueleto inválido para a correção de contato (o pai vem antes do filho; a junta 0 é o quadril)."));
    }
    if p.globais.iter().any(|q| q.len() != j) || p.contatos.len() != n {
        return Err(Erro::argumento("Pedido de correção com quadros de tamanhos diferentes."));
    }
    for (nome, i) in [("mao_e", p.indices.mao_e), ("mao_d", p.indices.mao_d), ("pe_e", p.indices.pe_e), ("pe_d", p.indices.pe_d)] {
        if i >= j {
            return Err(Erro::argumento(format!("Índice {nome} fora do esqueleto.")));
        }
    }
    let mascara = |m: &Vec<f32>| -> Vec<f32> {
        if m.len() == n {
            m.clone()
        } else {
            vec![0.0; n]
        }
    };
    let (m_mao_e, m_mao_d, m_pe_e, m_pe_d) =
        (mascara(&p.mascaras.mao_e), mascara(&p.mascaras.mao_d), mascara(&p.mascaras.pe_e), mascara(&p.mascaras.pe_d));
    let deriva = |i: usize| -> [f32; 3] {
        match p.deriva {
            Some([vx, vz]) => {
                let t = i as f32 / p.fps.max(1.0);
                [vx * t, 0.0, vz * t]
            }
            None => [0.0; 3],
        }
    };
    let mut raiz = Vec::with_capacity(n * 3);
    let mut rot = Vec::with_capacity(n * j * 4);
    let mut raiz_alvo = Vec::with_capacity(n * 3);
    let mut rot_alvo = Vec::with_capacity(n * j * 4);
    for (i, quadro) in p.globais.iter().enumerate() {
        let (r, q) = locais(&p.juntas, quadro, deriva(i));
        raiz.extend(r);
        rot.extend(q.iter().flatten());
        let alvo = p.alvos.get(&i.to_string()).filter(|a| a.len() == j).unwrap_or(quadro);
        let (r, q) = locais(&p.juntas, alvo, deriva(i));
        raiz_alvo.extend(r);
        rot_alvo.extend(q.iter().flatten());
    }
    let pais: Vec<c_int> = p.juntas.iter().map(|x| x.pai as c_int).collect();
    let mut ref_t = Vec::with_capacity(j * 3);
    for x in &p.juntas {
        if x.pai < 0 {
            ref_t.extend(x.descanso);
        } else {
            let d = p.juntas[x.pai as usize].descanso;
            ref_t.extend([x.descanso[0] - d[0], x.descanso[1] - d[1], x.descanso[2] - d[2]]);
        }
    }
    // no descanso, cada junta fica com rotação zero (as rotações são relativas a ele)
    let ref_r: Vec<f32> = (0..j).flat_map(|_| [0.0f32, 0.0, 0.0, 1.0]).collect();
    let contatos: Vec<f32> = p.contatos.iter().flatten().copied().collect();
    let alturas = alturas_do_chao(p);
    let zeros = vec![0.0f32; n];
    let mut erro = vec![0 as c_char; 512];
    // SAFETY: todos os vetores têm o tamanho que a função C++ lê (n quadros, j juntas), conferido acima;
    // os índices estão dentro do esqueleto; o buffer de erro tem 512 bytes e a função escreve no máximo 511
    // mais o zero final.
    let codigo = unsafe {
        fornalha_kimodo_corrigir(
            n as c_int,
            j as c_int,
            raiz.as_mut_ptr(),
            rot.as_mut_ptr(),
            raiz_alvo.as_ptr(),
            rot_alvo.as_ptr(),
            m_mao_e.as_ptr(),
            m_mao_d.as_ptr(),
            m_pe_e.as_ptr(),
            m_pe_d.as_ptr(),
            zeros.as_ptr(),
            contatos.as_ptr(),
            pais.as_ptr(),
            ref_t.as_ptr(),
            ref_r.as_ptr(),
            p.indices.mao_e as c_int,
            p.indices.mao_d as c_int,
            p.indices.pe_e as c_int,
            p.indices.pe_d as c_int,
            LIMIAR_CONTATO,
            MARGEM_RAIZ,
            alturas.as_ptr(),
            erro.as_mut_ptr(),
            erro.len() as c_int,
        )
    };
    if codigo != 0 {
        let bytes: Vec<u8> = erro.iter().take_while(|c| **c != 0).map(|c| *c as u8).collect();
        return Err(Erro::novo(
            "correcao_de_contato_falhou",
            format!("A correção de contato (Kimodo) não conseguiu ({codigo}): {}", String::from_utf8_lossy(&bytes)),
        ));
    }
    let mut globais = Vec::with_capacity(n);
    let mut giro = vec![0.0f32; j];
    let mut quadril = 0.0f32;
    for i in 0..n {
        let d = deriva(i);
        let r = [raiz[i * 3] - d[0], raiz[i * 3 + 1] - d[1], raiz[i * 3 + 2] - d[2]];
        let q: Vec<Quat> = (0..j)
            .map(|k| qnorm([rot[(i * j + k) * 4], rot[(i * j + k) * 4 + 1], rot[(i * j + k) * 4 + 2], rot[(i * j + k) * 4 + 3]]))
            .collect();
        let g = mundo(&p.juntas, r, &q);
        for k in 0..j {
            giro[k] = giro[k].max(angulo(quat_de(&g[k]), quat_de(&p.globais[i][k])));
        }
        let o = &p.globais[i][0];
        quadril = quadril.max(((g[0][4] - o[4]).powi(2) + (g[0][5] - o[5]).powi(2) + (g[0][6] - o[6]).powi(2)).sqrt());
        globais.push(g);
    }
    let mudaram: Vec<String> =
        p.juntas.iter().enumerate().filter(|(k, _)| giro[*k] > 0.05 || (*k == 0 && quadril > 0.001)).map(|(_, x)| x.nome.clone()).collect();
    Ok(Corrigido {
        nome: p.nome.clone(),
        juntas: p.juntas.iter().map(|x| x.nome.clone()).collect(),
        globais,
        mudaram,
        maior_giro_graus: giro.iter().copied().fold(0.0, f32::max),
        quadril_moveu_cm: quadril * 100.0,
    })
}

// ------------------------------------------------------------------ pedido da IA ou do estúdio

/// Um intervalo de contato pedido (quadros a 30 por segundo, como no glb).
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct Intervalo {
    /// pe_e, pe_d, mao_e ou mao_d.
    pub membro: String,
    pub inicio: i64,
    pub fim: i64,
    /// Altura do chão neste intervalo (metros). Sem ela, vale o chão do pedido.
    pub altura: Option<f64>,
    /// Mão: encosta no chão (padrão) ou só fica parada onde está (false: mão na parede, na mesa).
    pub no_chao: Option<bool>,
}

pub const MEMBROS: [&str; 4] = ["pe_e", "pe_d", "mao_e", "mao_d"];

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(default)]
pub struct ArgsContato {
    pub projeto: Option<String>,
    /// Personagem (glb) com esqueleto humano e as animações.
    pub arquivo: String,
    /// Animações a corrigir (padrão: todas).
    pub animacoes: Option<Vec<String>>,
    /// Intervalos pedidos. O pé que não tiver nenhum é achado sozinho (pé baixo e parado).
    pub contatos: Vec<Intervalo>,
    /// {"tipo": "plano", "altura": 0} ou {"tipo": "niveis", "niveis": [{"inicio", "fim", "altura"}]}.
    pub chao: Option<Value>,
    /// Partir da captura original guardada (padrão: sim). false: corrige a animação como está agora.
    pub original: Option<bool>,
    /// Depois da correção, as outras correções da régua (trancos, dobradiças, torção, chão), sem mexer no pé.
    pub corrigir: Option<bool>,
    /// "reprovados" (padrão), "todas" ou "nenhuma".
    pub imagens: Option<String>,
}

/// Confere o pedido antes de abrir o Blender.
pub fn validar(a: &ArgsContato) -> Resultado<()> {
    for c in &a.contatos {
        if !MEMBROS.contains(&c.membro.as_str()) {
            return Err(Erro::argumento(format!("Membro \"{}\" desconhecido: use {}.", c.membro, MEMBROS.join(", "))));
        }
        if c.fim < c.inicio {
            return Err(Erro::argumento(format!("Intervalo de {} com fim ({}) antes do início ({}).", c.membro, c.fim, c.inicio)));
        }
    }
    if let Some(ch) = &a.chao {
        match ch["tipo"].as_str() {
            Some("plano") | None => {}
            Some("niveis") => {
                let ok = ch["niveis"]
                    .as_array()
                    .is_some_and(|v| v.iter().all(|n| n["inicio"].is_i64() && n["fim"].is_i64() && n["altura"].is_number()));
                if !ok {
                    return Err(Erro::argumento("chao.niveis: lista de {inicio, fim, altura} (quadros e metros)."));
                }
            }
            Some(x) => return Err(Erro::argumento(format!("chao.tipo \"{x}\": use plano ou niveis."))),
        }
    }
    if let Some(i) = &a.imagens {
        if !["reprovados", "todas", "nenhuma"].contains(&i.as_str()) {
            return Err(Erro::argumento("imagens: reprovados, todas ou nenhuma."));
        }
    }
    Ok(())
}

/// Onde fica a captura original guardada de um personagem.
pub fn pasta_das_originais(personagem: &Path) -> PathBuf {
    let nome = personagem.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| "personagem".into());
    personagem.parent().unwrap_or(Path::new(".")).join(".contato").join(nome)
}

const TEMPO: Duration = Duration::from_secs(900);

/// Os três passos (Blender lê, Kimodo corrige, Blender grava e confere) num arquivo.
pub async fn corrigir_arquivo(blender: &Achado, pasta_dados: &Path, entrada: &Path, saida: &Path, a: &ArgsContato) -> Resultado<Value> {
    validar(a)?;
    let pasta = pasta_das_originais(saida);
    std::fs::create_dir_all(&pasta).map_err(|e| Erro::io(&pasta, e))?;
    if entrada != saida {
        // a original guardada é de quem vai receber a correção
        let velha = pasta_das_originais(entrada);
        if velha.is_dir() && !pasta.join(".copiada").is_file() {
            for e in std::fs::read_dir(&velha).map_err(|e| Erro::io(&velha, e))?.flatten() {
                let _ = std::fs::copy(e.path(), pasta.join(e.file_name()));
            }
            let _ = std::fs::write(pasta.join(".copiada"), b"1");
        }
    }
    let lido = crate::forja::rodar(
        blender,
        pasta_dados,
        &json!({"tarefa": "contato_ler", "entrada": entrada, "animacoes": a.animacoes, "contatos": a.contatos, "chao": a.chao,
                "pasta": pasta, "usar_original": a.original.unwrap_or(true)}),
        TEMPO,
    )
    .await?;
    let mut feitas = Vec::new();
    let mut resumo = Vec::new();
    for an in lido["animacoes"].as_array().cloned().unwrap_or_default() {
        let nome = an["nome"].as_str().unwrap_or("").to_string();
        let arq = PathBuf::from(an["pedido"].as_str().unwrap_or(""));
        let texto = std::fs::read(&arq).map_err(|e| Erro::io(&arq, e))?;
        let pedido: Pedido = serde_json::from_slice(&texto)
            .map_err(|e| Erro::novo("correcao_de_contato_falhou", format!("Pedido da animação {nome} ilegível: {e}")))?;
        let c = corrigir(&pedido)?;
        // o mesmo nome que o Blender procura na próxima leitura (para partir da captura original guardada)
        let destino = an["corrigido"]
            .as_str()
            .map(PathBuf::from)
            .unwrap_or_else(|| pasta.join(format!("{}.corrigido.json", crate::projeto::nome_de_pasta(&nome))));
        std::fs::write(&destino, serde_json::to_vec(&c).unwrap_or_default()).map_err(|e| Erro::io(&destino, e))?;
        let _ = std::fs::remove_file(&arq);
        resumo.push(json!({"animacao": nome, "ossos_mexidos": c.mudaram, "maior_giro_graus": (c.maior_giro_graus * 10.0).round() / 10.0,
                           "quadril_moveu_cm": (c.quadril_moveu_cm * 10.0).round() / 10.0, "intervalos": an["intervalos"],
                           "ciclo_no_lugar": an["deriva"].is_array(), "da_original": an["da_original"]}));
        feitas.push(json!({"nome": nome, "corrigido": destino}));
    }
    if feitas.is_empty() {
        return Err(Erro::argumento("Nenhuma animação para corrigir."));
    }
    let mut r = crate::forja::rodar(
        blender,
        pasta_dados,
        &json!({"tarefa": "contato_gravar", "entrada": entrada, "saida": saida, "animacoes": feitas,
                "corrigir": a.corrigir.unwrap_or(false), "imagens": a.imagens.clone().unwrap_or_else(|| "reprovados".into())}),
        TEMPO,
    )
    .await?;
    r["contato"] = json!(resumo);
    Ok(r)
}

/// fix_contact: trava pé e mão no chão de um personagem (as animações que ele já tem), confere e regrava.
pub async fn ferramenta(f: &crate::servico::Fornalha, a: ArgsContato, quem: &str) -> Resultado<Value> {
    let p = f.projeto(a.projeto.as_deref())?;
    let arquivo = f.resolver_no_projeto(&p, &a.arquivo);
    if !arquivo.is_file() {
        return Err(Erro::argumento(format!("Não achei o personagem {}.", arquivo.display())));
    }
    validar(&a)?;
    let blender = f.programa(crate::externas::Programa::Blender).await?;
    let r = corrigir_arquivo(&blender, &f.paths.data_dir, &arquivo, &arquivo, &a).await?;
    crate::geracao::recibo(
        f,
        &p,
        &arquivo,
        MODELO,
        None,
        None,
        json!({"bancada": "movimento", "correcao": "contato", "animacoes": r["contato"].as_array().map(|v| v.iter().map(|x| x["animacao"].clone()).collect::<Vec<_>>()),
               "contatos": a.contatos, "chao": a.chao}),
        quem,
    )
    .await?;
    f.avisar_ponte(vec![crate::geracao::rel(&p.raiz, &arquivo)]);
    Ok(resultado(&r))
}

/// O id do Kimodo MotionCorrection no catálogo de modelos (recibo).
pub const MODELO: &str = "kimodo-motion-correction";

/// A resposta da ferramenta (o que a IA e a janela precisam), a partir do resultado do Blender.
pub fn resultado(r: &Value) -> Value {
    let clipes: Vec<Value> = r["clipes"]
        .as_array()
        .map(|v| {
            v.iter()
                .map(|c| json!({"nome": c["nome"], "aprovado": c["aprovado"], "problemas": c["problemas"], "medidas": c["medidas"]}))
                .collect()
        })
        .unwrap_or_default();
    json!({
        "aprovado": r["aprovado"],
        "reprovados": r["reprovados"],
        "contato": r["contato"],
        "animacoes": clipes,
        "correcoes": r["correcoes"],
        "arquivos": r["arquivos"],
        "regras_do_corpo": r["regras_do_corpo"],
        "creditos_obrigatorios": ["Kimodo MotionCorrection - NVIDIA (Apache-2.0)"],
        "dica": "Cada intervalo vem como [início, fim, altura do chão ou null, achado|pedido], em quadros a 30 por segundo. Para mudar: mande contatos (membro pe_e, pe_d, mao_e, mao_d; inicio, fim; altura; no_chao para a mão) e/ou chao (plano com altura, ou niveis por quadro). A correção sempre parte da captura original guardada, então dá para tentar de novo sem somar. Veja com show_motion antes de dar por pronto.",
    })
}

#[cfg(test)]
mod testes {
    use super::*;

    /// Esqueleto de teste (Y para cima, olhando para +Z): quadril, coluna, braços e pernas com ponta do pé.
    fn esqueleto() -> Vec<Junta> {
        let j = |nome: &str, pai: i32, d: [f32; 3]| Junta { nome: nome.into(), pai, descanso: d };
        vec![
            j("quadril", -1, [0.0, 0.94, 0.0]),
            j("coluna", 0, [0.0, 1.10, 0.0]),
            j("coxa_e", 0, [0.09, 0.92, 0.0]),
            j("canela_e", 2, [0.09, 0.49, 0.0]),
            j("pe_e", 3, [0.09, 0.07, 0.0]),
            j("ponta_e", 4, [0.09, 0.02, 0.12]),
            j("coxa_d", 0, [-0.09, 0.92, 0.0]),
            j("canela_d", 6, [-0.09, 0.49, 0.0]),
            j("pe_d", 7, [-0.09, 0.07, 0.0]),
            j("ponta_d", 8, [-0.09, 0.02, 0.12]),
            j("braco_e", 1, [0.18, 1.40, 0.0]),
            j("antebraco_e", 10, [0.45, 1.40, 0.0]),
            j("mao_e", 11, [0.70, 1.40, 0.0]),
            j("braco_d", 1, [-0.18, 1.40, 0.0]),
            j("antebraco_d", 13, [-0.45, 1.40, 0.0]),
            j("mao_d", 14, [-0.70, 1.40, 0.0]),
        ]
    }

    fn giro_x(graus: f32) -> Quat {
        let a = graus.to_radians() / 2.0;
        [a.cos(), a.sin(), 0.0, 0.0]
    }

    /// Andar no plano: o quadril vai para a frente a 0,8 m/s, as pernas resolvidas por IK de dois ossos
    /// para o pé de apoio ficar no lugar, e um erro de propósito: o pé de apoio escorrega 10 cm.
    fn andar(escorrega: f32) -> (Vec<Vec<Global>>, Vec<[f32; 4]>) {
        let juntas = esqueleto();
        let n = 120;
        let ciclo = 40.0f32;
        let v = 0.8f32;
        let altura = 0.84f32;
        let (l1, l2) = (0.43f32, 0.42f32);
        let mut globais = Vec::new();
        let mut contatos = Vec::new();
        for q in 0..n {
            let t = q as f32 / 30.0;
            let quadril_z = v * t;
            let mut rot = vec![[1.0f32, 0.0, 0.0, 0.0]; juntas.len()];
            let mut cont = [0.0f32; 4];
            for (lado, (coxa, fase0)) in [(2usize, 0.0f32), (6usize, 20.0f32)].into_iter().enumerate() {
                let c = (q as f32 + fase0) % ciclo;
                // meio do apoio (c = 12): o pé fica debaixo do quadril
                let passo = ((q as f32 + fase0) / ciclo).floor();
                let q_meio = passo * ciclo + 12.0 - fase0;
                let plantado = v * q_meio / 30.0;
                let (pz, py) = if c < 24.0 {
                    (plantado + escorrega * (c / 23.0 - 0.5), 0.07)
                } else {
                    let s = (c - 24.0) / 16.0;
                    let proximo = plantado + v * ciclo / 30.0;
                    let ini = plantado + escorrega * 0.5;
                    let fim = proximo - escorrega * 0.5;
                    (ini + (fim - ini) * s, 0.07 + 0.10 * (std::f32::consts::PI * s).sin())
                };
                if c < 24.0 {
                    cont[lado * 2] = 1.0;
                    cont[lado * 2 + 1] = 1.0;
                }
                // IK no plano (z para a frente, y para cima): o joelho fica na frente
                let hz = quadril_z;
                let hy = altura - 0.02;
                let (dz, dy) = (pz - hz, py - hy);
                let d = (dz * dz + dy * dy).sqrt().min(l1 + l2 - 1e-3);
                let theta_ha = (-dz).atan2(-dy); // positivo = perna para trás
                let alfa = ((l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d)).clamp(-1.0, 1.0).acos();
                let t1 = theta_ha - alfa;
                let kz = hz - l1 * t1.sin();
                let ky = hy - l1 * t1.cos();
                let t2 = (-(pz - kz)).atan2(-(py - ky));
                // girar em x por +a leva a perna (que aponta para baixo) para trás
                rot[coxa] = giro_x(t1.to_degrees());
                rot[coxa + 1] = giro_x((t2 - t1).to_degrees());
                rot[coxa + 2] = giro_x(-t2.to_degrees());
            }
            contatos.push(cont);
            globais.push(mundo(&juntas, [0.0, altura, quadril_z], &rot));
        }
        (globais, contatos)
    }

    fn pedido(globais: Vec<Vec<Global>>, contatos: Vec<[f32; 4]>) -> Pedido {
        Pedido {
            nome: "andar".into(),
            juntas: esqueleto(),
            globais,
            alvos: BTreeMap::new(),
            contatos,
            mascaras: Mascaras::default(),
            indices: Indices { mao_e: 12, mao_d: 15, pe_e: 4, pe_d: 8 },
            deriva: None,
            fps: 30.0,
        }
    }

    /// O quanto o pé foge do lugar em cada fase de apoio (cm, o pior).
    #[allow(clippy::needless_range_loop)]
    fn escorregada(globais: &[Vec<Global>], contatos: &[[f32; 4]], pe: usize, canal: usize) -> f32 {
        let mut pior = 0.0f32;
        let mut ini: Option<usize> = None;
        for i in 0..=globais.len() {
            let em = i < globais.len() && contatos[i][canal] > 0.5;
            if em && ini.is_none() {
                ini = Some(i);
            }
            if !em {
                if let Some(a) = ini.take() {
                    // fases cortadas pelas pontas da animação não contam inteiras
                    if a > 0 && i < globais.len() {
                        let xs: Vec<f32> = (a..i).map(|k| globais[k][pe][4]).collect();
                        let zs: Vec<f32> = (a..i).map(|k| globais[k][pe][6]).collect();
                        let dx = xs.iter().cloned().fold(f32::MIN, f32::max) - xs.iter().cloned().fold(f32::MAX, f32::min);
                        let dz = zs.iter().cloned().fold(f32::MIN, f32::max) - zs.iter().cloned().fold(f32::MAX, f32::min);
                        pior = pior.max((dx * dx + dz * dz).sqrt() * 100.0);
                    }
                }
            }
        }
        pior
    }

    #[test]
    fn ida_e_volta_sem_mudar_nada() {
        let (g, c) = andar(0.0);
        let juntas = esqueleto();
        for quadro in g.iter().take(5) {
            let (r, q) = locais(&juntas, quadro, [0.0; 3]);
            let de_novo = mundo(&juntas, r, &q);
            for (a, b) in quadro.iter().zip(&de_novo) {
                for k in 0..7 {
                    assert!((a[k] - b[k]).abs() < 1e-4, "{a:?} != {b:?}");
                }
            }
        }
        // o pé de apoio do andar limpo não sai do lugar
        assert!(escorregada(&g, &c, 4, 0) < 0.5);
    }

    /// A prova da correção: o pé de apoio que escorrega 10 cm fica parado depois do Kimodo.
    #[test]
    fn kimodo_trava_o_pe_que_escorrega() {
        let (g, c) = andar(0.10);
        let antes_e = escorregada(&g, &c, 4, 0);
        let antes_d = escorregada(&g, &c, 8, 2);
        assert!(antes_e > 8.0 && antes_d > 8.0, "o andar de teste escorrega: {antes_e} {antes_d}");
        let r = corrigir(&pedido(g.clone(), c.clone())).unwrap();
        let depois_e = escorregada(&r.globais, &c, 4, 0);
        let depois_d = escorregada(&r.globais, &c, 8, 2);
        assert!(depois_e < 2.0 && depois_d < 2.0, "depois do Kimodo: {depois_e} cm e {depois_d} cm (antes {antes_e} e {antes_d})");
        assert!(r.mudaram.iter().any(|n| n == "canela_e") && r.mudaram.iter().any(|n| n == "coxa_d"), "{:?}", r.mudaram);
        // braços e coluna não foram mexidos
        assert!(!r.mudaram.iter().any(|n| n.starts_with("braco") || n == "coluna"), "{:?}", r.mudaram);
        // o pé não entra no chão (o tornozelo fica no mínimo na altura do descanso)
        for q in &r.globais {
            assert!(q[4][5] > 0.065 && q[8][5] > 0.065, "pé no chão: {:?}", (q[4][5], q[8][5]));
        }
    }

    /// Ciclo no lugar: o pé de apoio anda para trás na velocidade do chão. Com a deriva, o Kimodo trava o
    /// pé em relação ao chão que anda, e o quadril continua no lugar.
    #[test]
    fn ciclo_no_lugar_continua_no_lugar() {
        let (mut g, c) = andar(0.10);
        // tira o deslocamento: o quadril fica parado e tudo anda para trás a 0,8 m/s
        for (i, q) in g.iter_mut().enumerate() {
            let dz = 0.8 * i as f32 / 30.0;
            for x in q.iter_mut() {
                x[6] -= dz;
            }
        }
        let mut p = pedido(g.clone(), c.clone());
        p.deriva = Some([0.0, 0.8]);
        let r = corrigir(&p).unwrap();
        let quadril_max = r.globais.iter().map(|q| q[0][6].abs()).fold(0.0, f32::max);
        assert!(quadril_max < 0.06, "o quadril continua no lugar: {quadril_max}");
        // devolvendo o deslocamento, o pé de apoio fica parado
        let mut com = r.globais.clone();
        for (i, q) in com.iter_mut().enumerate() {
            let dz = 0.8 * i as f32 / 30.0;
            for x in q.iter_mut() {
                x[6] += dz;
            }
        }
        let e = escorregada(&com, &c, 4, 0);
        assert!(e < 2.0, "pé travado no chão que anda: {e} cm");
    }

    /// Mão presa por intervalo: o pino leva a mão ao alvo e o resto do corpo segue a captura.
    #[test]
    fn pino_prende_a_mao_no_alvo() {
        let (g, c) = andar(0.0);
        let mut p = pedido(g.clone(), vec![[0.0; 4]; c.len()]);
        let n = g.len();
        let mut mascara = vec![0.0f32; n];
        // a mão esquerda fica parada do quadro 40 ao 60, com o braço girado para baixo (pose alvo feita aqui)
        for (i, m) in mascara.iter_mut().enumerate().take(61).skip(40) {
            *m = 1.0;
            let juntas = esqueleto();
            let (r, mut q) = locais(&juntas, &g[i], [0.0; 3]);
            q[10] = qnorm([0.8, 0.0, 0.0, -0.6]); // braço para baixo
            p.alvos.insert(i.to_string(), mundo(&juntas, r, &q));
        }
        p.mascaras.mao_e = mascara;
        let r = corrigir(&p).unwrap();
        let meio = 50;
        let alvo = &p.alvos[&meio.to_string()][12];
        let mao = &r.globais[meio][12];
        let d = ((alvo[4] - mao[4]).powi(2) + (alvo[5] - mao[5]).powi(2) + (alvo[6] - mao[6]).powi(2)).sqrt();
        assert!(d < 0.03, "a mão chega no alvo: {d} m");
        assert!(r.mudaram.iter().any(|x| x == "braco_e"), "{:?}", r.mudaram);
    }

    #[test]
    fn pedido_invalido_e_recusado() {
        assert!(validar(&ArgsContato { contatos: vec![Intervalo { membro: "rabo".into(), ..Default::default() }], ..Default::default() })
            .is_err());
        assert!(validar(&ArgsContato { chao: Some(json!({"tipo": "escada"})), ..Default::default() }).is_err());
        assert!(validar(&ArgsContato {
            contatos: vec![Intervalo { membro: "mao_e".into(), inicio: 10, fim: 30, ..Default::default() }],
            chao: Some(json!({"tipo": "niveis", "niveis": [{"inicio": 0, "fim": 40, "altura": 0.2}]})),
            ..Default::default()
        })
        .is_ok());
        let (g, c) = andar(0.0);
        let mut p = pedido(g, c);
        p.indices.pe_e = 99;
        assert!(corrigir(&p).is_err());
    }
}
