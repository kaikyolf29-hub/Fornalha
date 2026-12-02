//! Workers de placa: modelos que só rodam com placa NVIDIA (CUDA), cada um num
//! ambiente Python só dele, instalado pela Fornalha em `<dados>/workers/<id>`:
//! - TRELLIS.2: imagem de conceito → malha alta com cor por vértice (sem o
//!   nvdiffrast; a textura é assada depois no Blender);
//! - UniRig: esqueleto e pesos para criaturas que não são humanoides;
//! - HY-Motion: texto → movimento (SMPL), aplicado no esqueleto padrão no Blender;
//! - GEM-X + SOMA-X (NVIDIA): vídeo de uma pessoa → movimento (BVH no esqueleto SOMA), que o
//!   banco de movimento passa para o esqueleto de jogo. Roda também no processador, devagar.
//!
//! O protocolo é o mesmo da Forja: `python <worker>.py tarefa.json resultado.json`.
//! Sem a placa ou sem o worker instalado, a Fornalha usa a alternativa que roda
//! em qualquer computador (Forja, esqueleto padrão, biblioteca de animações).

use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::erro::{Erro, Resultado};
use crate::externas;
use crate::paths::Paths;

const SCRIPTS: [(&str, &str); 10] = [
    // primeiro: o último da lista marca que a pasta está completa
    ("instalacao_segura.py", include_str!("../workers/instalacao_segura.py")),
    ("fw_comum.py", include_str!("../workers/fw_comum.py")),
    ("api_3d.py", include_str!("../workers/api_3d.py")),
    ("trellis2_fornalha.py", include_str!("../workers/trellis2_fornalha.py")),
    ("unirig_fornalha.py", include_str!("../workers/unirig_fornalha.py")),
    ("hymotion_fornalha.py", include_str!("../workers/hymotion_fornalha.py")),
    ("gemx_fornalha.py", include_str!("../workers/gemx_fornalha.py")),
    ("pacotes.py", include_str!("../workers/pacotes.py")),
    ("instalar_comfyui.py", include_str!("../workers/instalar_comfyui.py")),
    ("instalar.py", include_str!("../workers/instalar.py")),
];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Worker {
    Trellis2,
    UniRig,
    HyMotion,
    GemX,
}

impl Worker {
    pub const TODOS: [Worker; 4] = [Worker::Trellis2, Worker::UniRig, Worker::HyMotion, Worker::GemX];

    pub fn id(self) -> &'static str {
        match self {
            Worker::Trellis2 => "trellis2",
            Worker::UniRig => "unirig",
            Worker::HyMotion => "hy-motion",
            Worker::GemX => "gem-x",
        }
    }

    pub fn nome(self) -> &'static str {
        match self {
            Worker::Trellis2 => "TRELLIS.2 (3D da imagem de conceito)",
            Worker::UniRig => "UniRig (esqueleto para criaturas)",
            Worker::HyMotion => "HY-Motion (movimento a partir do texto)",
            Worker::GemX => "GEM-X (captura de movimento por vídeo, NVIDIA)",
        }
    }

    pub fn de_id(id: &str) -> Option<Self> {
        Self::TODOS.into_iter().find(|w| w.id() == id)
    }

    /// Worker que roda um modelo do catálogo.
    pub fn do_modelo(modelo: &str) -> Option<Self> {
        if modelo.starts_with("trellis2") {
            Some(Worker::Trellis2)
        } else if modelo == "unirig" {
            Some(Worker::UniRig)
        } else if modelo.starts_with("hy-motion") {
            Some(Worker::HyMotion)
        } else if modelo == "gem-x" {
            Some(Worker::GemX)
        } else {
            None
        }
    }

    fn script(self) -> &'static str {
        match self {
            Worker::Trellis2 => "trellis2_fornalha.py",
            Worker::UniRig => "unirig_fornalha.py",
            Worker::HyMotion => "hymotion_fornalha.py",
            Worker::GemX => "gemx_fornalha.py",
        }
    }

    /// Roda também sem placa NVIDIA (no processador, bem mais devagar).
    pub fn processador_ok(self) -> bool {
        matches!(self, Worker::GemX)
    }

    /// Grupo de licença que a pessoa precisa aceitar na janela antes de instalar.
    pub fn aceite(self) -> Option<&'static str> {
        match self {
            Worker::HyMotion => Some("tencent-hunyuan"),
            Worker::GemX => Some("nvidia-gem-x"),
            _ => None,
        }
    }

    fn variavel(self) -> String {
        format!("FORNALHA_WORKER_{}", self.id().to_uppercase().replace('-', "_"))
    }
}

/// O que o instalador deixou pronto (`instalacao.json`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Instalacao {
    pub worker: String,
    pub python: PathBuf,
    pub repo: PathBuf,
    /// Dependências proibidas que a verificação comprovou que o worker não usa.
    #[serde(default)]
    pub sem: Vec<String>,
    #[serde(default)]
    pub instalado_em: String,
    #[serde(default)]
    pub verificado_em: Option<String>,
    #[serde(skip)]
    pub arquivo: PathBuf,
}

pub fn pasta(paths: &Paths, w: Worker) -> PathBuf {
    paths.data_dir.join("workers").join(w.id())
}

fn arquivo_da_instalacao(paths: &Paths, w: Worker) -> PathBuf {
    std::env::var_os(w.variavel()).map(PathBuf::from).unwrap_or_else(|| pasta(paths, w).join("instalacao.json"))
}

/// A instalação do worker, se existir e o Python dela ainda estiver no lugar.
pub fn instalacao(paths: &Paths, w: Worker) -> Option<Instalacao> {
    let arq = arquivo_da_instalacao(paths, w);
    let mut inst: Instalacao = serde_json::from_slice(&std::fs::read(&arq).ok()?).ok()?;
    if !inst.python.is_file() || !inst.repo.is_dir() {
        return None;
    }
    inst.arquivo = arq;
    Some(inst)
}

fn guardar(inst: &Instalacao) -> Resultado<()> {
    let texto = serde_json::to_vec_pretty(inst).unwrap_or_default();
    std::fs::write(&inst.arquivo, texto).map_err(|e| Erro::io(&inst.arquivo, e))
}

/// Dependências sem licença comercial que algum worker instalado comprovou não usar.
pub fn sem_dependencias(paths: &Paths) -> Vec<String> {
    let mut v: Vec<String> = Vec::new();
    for w in Worker::TODOS {
        if let Some(i) = instalacao(paths, w) {
            if i.verificado_em.is_some() {
                for d in i.sem {
                    if !v.contains(&d) {
                        v.push(d);
                    }
                }
            }
        }
    }
    v
}

fn assinatura() -> String {
    use sha2::{Digest, Sha256};
    let mut h = Sha256::new();
    for (nome, texto) in SCRIPTS {
        h.update(nome.as_bytes());
        h.update(texto.as_bytes());
    }
    hex::encode(&h.finalize()[..6])
}

/// Escreve os scripts dos workers numa pasta da Fornalha.
pub fn preparar_scripts(pasta_dados: &Path) -> Resultado<PathBuf> {
    let pasta = pasta_dados.join("workers").join("scripts").join(assinatura());
    if pasta.join(SCRIPTS[SCRIPTS.len() - 1].0).is_file() {
        return Ok(pasta);
    }
    std::fs::create_dir_all(&pasta).map_err(|e| Erro::io(&pasta, e))?;
    for (nome, texto) in SCRIPTS {
        let arq = pasta.join(nome);
        std::fs::write(&arq, texto).map_err(|e| Erro::io(&arq, e))?;
    }
    Ok(pasta)
}

/// Roda uma tarefa no worker e devolve o resultado (JSON do script).
pub async fn rodar(paths: &Paths, w: Worker, inst: &Instalacao, tarefa: &Value, tempo: Duration) -> Resultado<Value> {
    let scripts = preparar_scripts(&paths.data_dir)?;
    let tmp = paths.data_dir.join("tmp");
    std::fs::create_dir_all(&tmp).map_err(|e| Erro::io(&tmp, e))?;
    let id = crate::util::id_aleatorio(6);
    let arq_tarefa = tmp.join(format!("worker_{id}.json"));
    let arq_resultado = tmp.join(format!("worker_{id}.resultado.json"));
    std::fs::write(&arq_tarefa, serde_json::to_vec_pretty(tarefa).unwrap_or_default()).map_err(|e| Erro::io(&arq_tarefa, e))?;
    let script = scripts.join(w.script()).to_string_lossy().into_owned();
    let t_s = arq_tarefa.to_string_lossy().into_owned();
    let r_s = arq_resultado.to_string_lossy().into_owned();
    let repo = inst.repo.to_string_lossy().into_owned();
    let hf = pasta(paths, w).join("hf").to_string_lossy().into_owned();
    let mut env: Vec<(&str, &str)> = vec![("PYTHONPATH", repo.as_str()), ("PYTHONIOENCODING", "utf-8"), ("PYTHONUTF8", "1")];
    if std::env::var_os("HF_HOME").is_none() {
        env.push(("HF_HOME", hf.as_str()));
    }
    let saida = externas::rodar_pesado(&inst.python, &[&script, &t_s, &r_s], tempo, Some(&inst.repo), &env).await?;
    let _ = std::fs::remove_file(&arq_tarefa);
    let resultado: Option<Value> = std::fs::read(&arq_resultado).ok().and_then(|b| serde_json::from_slice(&b).ok());
    let _ = std::fs::remove_file(&arq_resultado);
    if saida.tempo_esgotado {
        return Err(Erro::novo("worker_demorou", format!("O {} passou do tempo-limite ({} s).", w.nome(), tempo.as_secs())));
    }
    match resultado {
        Some(r) if r["ok"] == Value::Bool(true) => {
            let proibidos: Vec<&str> =
                r["proibidos_carregados"].as_array().map(|a| a.iter().filter_map(|x| x.as_str()).collect()).unwrap_or_default();
            if !proibidos.is_empty() {
                return Err(Erro::novo(
                    "worker_usou_proibido",
                    format!("O {} carregou {} (licença só de pesquisa): o resultado foi descartado.", w.nome(), proibidos.join(", ")),
                ));
            }
            Ok(r)
        }
        Some(r) => {
            Err(Erro::novo("worker_falhou", format!("O {} não conseguiu: {}", w.nome(), r["erro"].as_str().unwrap_or("erro desconhecido"))))
        }
        None => {
            Err(Erro::novo("worker_falhou", format!("O {} parou sem resultado. Final da saída:\n{}", w.nome(), saida.final_da_saida(12))))
        }
    }
}

/// Confere a instalação com uma geração de teste. No TRELLIS.2, comprova que o
/// nvdiffrast não foi usado: só então o modelo entra em projeto comercial.
pub async fn verificar(paths: &Paths, w: Worker) -> Resultado<Value> {
    let mut inst = instalacao(paths, w).ok_or_else(|| Erro::novo("worker_nao_instalado", format!("O {} não está instalado.", w.nome())))?;
    let pasta_v = pasta(paths, w).join("verificacao");
    std::fs::create_dir_all(&pasta_v).map_err(|e| Erro::io(&pasta_v, e))?;
    let r = match w {
        Worker::Trellis2 => {
            let saida = pasta_v.join("verificacao.ply");
            rodar(paths, w, &inst, &json!({"tarefa": "verificar", "saida": saida, "seed": 1}), Duration::from_secs(1800)).await?
        }
        Worker::UniRig | Worker::HyMotion => {
            let codigo = "import torch, json; print(json.dumps({'cuda': torch.cuda.is_available()}))";
            let s = externas::rodar(&inst.python, &["-c", codigo], Duration::from_secs(300), Some(&inst.repo)).await?;
            let v: Value = s.stdout.lines().rev().find_map(|l| serde_json::from_str(l).ok()).unwrap_or(Value::Null);
            if v["cuda"] != true {
                return Err(Erro::novo(
                    "worker_sem_cuda",
                    format!("O {} não achou a placa NVIDIA (CUDA): {}", w.nome(), s.final_da_saida(6)),
                ));
            }
            json!({"ok": true, "cuda": true})
        }
        // a captura por vídeo roda também no processador: confere os arquivos e diz se achou a placa
        Worker::GemX => {
            let r = rodar(paths, w, &inst, &json!({"tarefa": "verificar"}), Duration::from_secs(600)).await?;
            if r["pronto"] != true {
                return Err(Erro::novo("worker_incompleto", format!("Faltam arquivos do GEM-X: {}", r["faltam"])));
            }
            r
        }
    };
    inst.sem = if r["sem_nvdiffrast"] == true { vec!["nvdiffrast".into()] } else { vec![] };
    inst.verificado_em = Some(crate::util::agora_iso());
    guardar(&inst)?;
    Ok(json!({"worker": w.id(), "verificado": true, "sem": inst.sem, "resultado": r}))
}

/// Pastas onde procurar o Python: o PATH da Fornalha e, no Windows, o PATH gravado no registro (o
/// instalador do Python muda ele, e a Fornalha aberta antes não via sem reiniciar — PC do criador,
/// 28/11) e as pastas padrão do instalador do python.org e do winget.
async fn pastas_do_python() -> Vec<PathBuf> {
    let mut pastas: Vec<PathBuf> = std::env::var_os("PATH").map(|p| std::env::split_paths(&p).collect()).unwrap_or_default();
    #[cfg(windows)]
    {
        for chave in [r"HKCU\Environment", r"HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment"] {
            let mut cmd = tokio::process::Command::new("reg");
            cmd.args(["query", chave, "/v", "Path"]);
            crate::util::hide_console(&mut cmd);
            if let Ok(Ok(out)) = tokio::time::timeout(Duration::from_secs(5), cmd.output()).await {
                let texto = String::from_utf8_lossy(&out.stdout).into_owned();
                if let Some(valor) = texto.lines().find_map(|l| l.split("REG_EXPAND_SZ").nth(1).or_else(|| l.split("REG_SZ").nth(1))) {
                    pastas.extend(valor.trim().split(';').filter(|p| !p.is_empty()).map(|p| PathBuf::from(expandir_variaveis(p))));
                }
            }
        }
        for base in [
            std::env::var_os("LOCALAPPDATA").map(|l| PathBuf::from(l).join("Programs").join("Python")),
            std::env::var_os("ProgramFiles").map(PathBuf::from),
        ]
        .into_iter()
        .flatten()
        {
            if let Ok(rd) = std::fs::read_dir(&base) {
                let mut v: Vec<PathBuf> = rd
                    .flatten()
                    .map(|e| e.path())
                    .filter(|p| p.file_name().is_some_and(|n| n.to_string_lossy().starts_with("Python3")))
                    .collect();
                v.sort();
                v.reverse(); // a versão mais nova primeiro
                pastas.extend(v);
            }
        }
    }
    let mut vistas = std::collections::HashSet::new();
    pastas.retain(|p| vistas.insert(p.clone()));
    pastas
}

/// "%USERPROFILE%\x" → "C:\Users\fulano\x" (o PATH do registro guarda assim).
pub fn expandir_variaveis(texto: &str) -> String {
    let mut saida = String::new();
    let mut resto = texto;
    while let Some(i) = resto.find('%') {
        saida.push_str(&resto[..i]);
        let depois = &resto[i + 1..];
        match depois.find('%') {
            Some(j) => {
                let nome = &depois[..j];
                saida.push_str(&std::env::var(nome).unwrap_or_else(|_| format!("%{nome}%")));
                resto = &depois[j + 1..];
            }
            None => {
                saida.push('%');
                resto = depois;
            }
        }
    }
    saida.push_str(resto);
    saida
}

/// Python do sistema (3.10 ou mais novo) para criar os ambientes dos workers.
pub async fn python_do_sistema() -> Option<PathBuf> {
    let nomes: &[&str] = if cfg!(windows) { &["python.exe", "python3.exe"] } else { &["python3", "python"] };
    let caminhos = pastas_do_python().await;
    for dir in caminhos {
        for n in nomes {
            let c = dir.join(n);
            if !c.is_file() {
                continue;
            }
            let codigo = "import sys; print(sys.version_info[0] * 100 + sys.version_info[1])";
            if let Ok(s) = externas::rodar(&c, &["-c", codigo], Duration::from_secs(20), None).await {
                if s.stdout.trim().parse::<u32>().is_ok_and(|v| v >= 310) {
                    return Some(c);
                }
            }
        }
    }
    None
}

/// O que a janela precisa saber antes do clique: há Python 3.10+ no sistema (motor de imagem, 3D pela IA,
/// modelos de placa) e há algum Python para os pacotes (o do sistema ou o do Blender)? Guardado por 20 s.
static PYTHON_GUARDADO: std::sync::Mutex<Option<(std::time::Instant, Value)>> = std::sync::Mutex::new(None);

pub async fn estado_python(paths: &Paths) -> Value {
    if let Some((quando, v)) = PYTHON_GUARDADO.lock().unwrap().clone() {
        if quando.elapsed() < Duration::from_secs(20) {
            return v;
        }
    }
    let instalando = paths.logs_dir().join("python.instalando").is_file();
    if instalando {
        // durante a instalação, sem guardar: a janela acompanha
        *PYTHON_GUARDADO.lock().unwrap() = None;
    }
    let sistema = python_do_sistema().await;
    let pacotes = match &sistema {
        Some(p) => Some(p.clone()),
        None => python_para(paths).await,
    };
    let log = std::fs::read_to_string(paths.logs_dir().join("python.log")).unwrap_or_default();
    let ultima = log.lines().rev().find(|l| !l.trim().is_empty()).map(|l| l.trim().to_string());
    let v = json!({"sistema": sistema, "para_pacotes": pacotes.is_some(), "instalando": instalando, "ultima": ultima,
                   "pode_instalar": cfg!(windows),
                   "dica": "Instale o Python 3.12 (python.org, marque \"Add python.exe to PATH\") ou clique em Instalar o Python."});
    if instalando {
        return v;
    }
    *PYTHON_GUARDADO.lock().unwrap() = Some((std::time::Instant::now(), v.clone()));
    v
}

/// Instala o Python 3.12 só para este usuário pelo winget (Windows 10/11), em segundo plano, quando a
/// pessoa clica na janela. A Fornalha passa a achar ele sem reiniciar (pastas_do_python).
pub async fn instalar_python(paths: &Paths) -> Resultado<Value> {
    if !cfg!(windows) {
        return Err(Erro::novo("sem_winget", "No Linux, instale o python3 (3.10 ou mais novo) pelo gerenciador de pacotes do sistema."));
    }
    let pasta = paths.logs_dir();
    std::fs::create_dir_all(&pasta).map_err(|e| Erro::io(&pasta, e))?;
    let marca = pasta.join("python.instalando");
    if marca.is_file() {
        return Ok(json!({"iniciado": false, "ja_instalando": true}));
    }
    let log = pasta.join("python.log");
    let saida = std::fs::File::create(&log).map_err(|e| Erro::io(&log, e))?;
    let mut cmd = tokio::process::Command::new("winget");
    cmd.args([
        "install",
        "-e",
        "--id",
        "Python.Python.3.12",
        "--scope",
        "user",
        "--silent",
        "--accept-source-agreements",
        "--accept-package-agreements",
        "--disable-interactivity",
    ])
    .stdin(std::process::Stdio::null())
    .stdout(saida.try_clone().map_err(|e| Erro::io(&log, e))?)
    .stderr(saida);
    crate::util::hide_console(&mut cmd);
    let mut filho = cmd.spawn().map_err(|e| {
        Erro::novo(
            "sem_winget",
            format!("Não consegui abrir o winget ({e}). Instale o Python 3.12 pelo python.org, marcando \"Add python.exe to PATH\"."),
        )
    })?;
    std::fs::write(&marca, crate::util::agora_iso()).ok();
    *PYTHON_GUARDADO.lock().unwrap() = None;
    tokio::spawn(async move {
        let ok = filho.wait().await.map(|s| s.success()).unwrap_or(false);
        if let Ok(mut f) = std::fs::OpenOptions::new().append(true).open(&log) {
            use std::io::Write;
            let _ = writeln!(
                f,
                "{}",
                if ok { "Pronto: Python 3.12 instalado." } else { "ERRO: o winget não terminou a instalação (veja as linhas acima)." }
            );
        }
        let _ = std::fs::remove_file(&marca);
        *PYTHON_GUARDADO.lock().unwrap() = None;
    });
    Ok(json!({"iniciado": true}))
}

/// Python para os scripts de download (pacotes, motor de imagem): o do sistema (3.10+) ou, sem ele,
/// o que vem dentro do Blender (o baixado pela Fornalha, o escolhido nos ajustes ou o instalado em
/// Arquivos de Programas). Assim, no Windows, não precisa instalar o Python à parte.
pub async fn python_para(paths: &Paths) -> Option<PathBuf> {
    if let Some(p) = python_do_sistema().await {
        return Some(p);
    }
    let mut pastas: Vec<PathBuf> = vec![crate::programas::pasta(paths).join("blender")];
    if let Some(b) = crate::config::Config::carregar(paths).blender {
        pastas.extend(b.parent().map(Path::to_path_buf));
    }
    if let Some(pf) = std::env::var_os("ProgramFiles").map(PathBuf::from) {
        if let Ok(rd) = std::fs::read_dir(pf.join("Blender Foundation")) {
            let mut v: Vec<PathBuf> = rd.flatten().map(|e| e.path()).collect();
            v.sort();
            v.reverse();
            pastas.extend(v);
        }
    }
    pastas.iter().find_map(|d| python_do_blender(d))
}

/// `<blender>/<versão>/python/bin/python(.exe | 3.x)`.
pub fn python_do_blender(pasta_blender: &Path) -> Option<PathBuf> {
    let mut versoes: Vec<PathBuf> = std::fs::read_dir(pasta_blender)
        .ok()?
        .flatten()
        .map(|e| e.path())
        .filter(|p| p.is_dir() && p.file_name().is_some_and(|n| n.to_string_lossy().chars().next().is_some_and(|c| c.is_ascii_digit())))
        .collect();
    versoes.sort();
    versoes.reverse();
    versoes.iter().find_map(|v| {
        let bin = v.join("python").join("bin");
        let mut c: Vec<PathBuf> = std::fs::read_dir(&bin)
            .ok()?
            .flatten()
            .map(|e| e.path())
            .filter(|p| {
                let n = p.file_name().map(|n| n.to_string_lossy().to_lowercase()).unwrap_or_default();
                let biblioteca = [".dll", ".lib", ".pdb", ".so", ".a", "-config"].iter().any(|x| n.ends_with(x));
                p.is_file() && n.starts_with("python") && !biblioteca && (n == "python.exe" || !n.ends_with(".exe"))
            })
            .collect();
        c.sort();
        c.into_iter().next()
    })
}

async fn comando_de_instalacao(paths: &Paths, w: Worker, pular_pesos: bool) -> Resultado<(tokio::process::Command, PathBuf)> {
    let python = python_do_sistema().await.ok_or_else(|| {
        Erro::novo("python_ausente", "Precisa do Python 3.10 ou mais novo instalado (python.org) para criar o ambiente do modelo.")
    })?;
    let scripts = preparar_scripts(&paths.data_dir)?;
    let destino = pasta(paths, w);
    std::fs::create_dir_all(&destino).map_err(|e| Erro::io(&destino, e))?;
    let mut cmd = tokio::process::Command::new(&python);
    cmd.arg(scripts.join("instalar.py")).arg(w.id()).arg(&destino);
    if pular_pesos {
        cmd.arg("--pular-pesos");
    }
    Ok((cmd, destino))
}

/// Instala aqui mesmo, mostrando o progresso no terminal, e verifica no fim (linha de comando).
pub async fn instalar_e_esperar(paths: &Paths, w: Worker, pular_pesos: bool) -> Resultado<Value> {
    let _vez = crate::vez::Vez::pegar(&pasta(paths, w).join("instalando"))
        .ok_or_else(|| Erro::novo("ja_instalando", format!("Já tem uma instalação do {} em andamento.", w.nome())))?;
    let (mut cmd, _) = comando_de_instalacao(paths, w, pular_pesos).await?;
    let ok = cmd.status().await.map(|s| s.success()).unwrap_or(false);
    if !ok {
        return Err(Erro::novo(
            "instalacao_falhou",
            format!("A instalação do {} falhou: veja o instalacao.log na pasta do modelo.", w.nome()),
        ));
    }
    verificar(paths, w).await
}

/// Começa a instalação em segundo plano (download de vários GB). O progresso fica
/// em `<pasta>/instalacao.log`; quando termina, a Fornalha verifica sozinha.
pub async fn instalar(paths: &Paths, w: Worker, pular_pesos: bool) -> Resultado<Value> {
    // uma instalação por modelo: o segundo clique não abre outro instalador por cima
    let Some(vez) = crate::vez::Vez::pegar(&pasta(paths, w).join("instalando")) else {
        return Ok(json!({"worker": w.id(), "iniciado": false, "ja_instalando": true}));
    };
    let (mut cmd, destino) = comando_de_instalacao(paths, w, pular_pesos).await?;
    cmd.stdin(std::process::Stdio::null()).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null());
    #[cfg(windows)]
    {
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let mut filho = cmd.spawn().map_err(|e| Erro::novo("instalacao_falhou", format!("Não consegui abrir o instalador: {e}")))?;
    let paths2 = paths.clone();
    tokio::spawn(async move {
        let ok = filho.wait().await.map(|s| s.success()).unwrap_or(false);
        drop(vez);
        if ok {
            let _ = verificar(&paths2, w).await;
        }
    });
    Ok(json!({"worker": w.id(), "iniciado": true, "log": destino.join("instalacao.log")}))
}

fn final_do_log(arq: &Path, linhas: usize) -> Vec<String> {
    let texto = std::fs::read_to_string(arq).unwrap_or_default();
    let todas: Vec<&str> = texto.lines().filter(|l| l.starts_with('[')).collect();
    todas[todas.len().saturating_sub(linhas)..].iter().map(|s| s.to_string()).collect()
}

/// Situação de cada worker, para a janela e o get_status.
pub fn estado(paths: &Paths) -> Value {
    let lista: Vec<Value> = Worker::TODOS
        .into_iter()
        .map(|w| {
            let inst = instalacao(paths, w);
            let p = pasta(paths, w);
            json!({
                "id": w.id(),
                "nome": w.nome(),
                "instalado": inst.is_some(),
                "verificado": inst.as_ref().is_some_and(|i| i.verificado_em.is_some()),
                "sem": inst.as_ref().map(|i| i.sem.clone()).unwrap_or_default(),
                "instalando": crate::vez::em_curso(&p.join("instalando")),
                "aceite": w.aceite(),
                "processador_ok": w.processador_ok(),
                "log": final_do_log(&p.join("instalacao.log"), 6),
            })
        })
        .collect();
    json!(lista)
}

#[cfg(test)]
mod tests_variaveis {
    #[test]
    fn expande_as_variaveis_do_path() {
        std::env::set_var("FORNALHA_TESTE_VAR", r"C:\Users\fulano");
        assert_eq!(super::expandir_variaveis(r"%FORNALHA_TESTE_VAR%\AppData"), r"C:\Users\fulano\AppData");
        assert_eq!(super::expandir_variaveis("sem variavel"), "sem variavel");
        assert_eq!(super::expandir_variaveis("100% feito"), "100% feito");
    }
}
