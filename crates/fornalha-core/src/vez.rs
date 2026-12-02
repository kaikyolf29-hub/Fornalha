//! Uma tarefa longa por vez em cada pasta (instalações e downloads).
//!
//! Antes da 0.1.5 cada clique em "Tentar de novo" abria mais um instalador na mesma pasta (o git de
//! um brigava com o do outro: "Cannot fast-forward to multiple branches", código 128) e a marca
//! `instalando` de uma instalação cortada (Fornalha fechada no meio) ficava para sempre, deixando a
//! linha da janela presa em "Instalando…". Agora:
//! - neste processo, uma lista guarda quem está rodando e um segundo pedido só ouve "já está rodando";
//! - a marca no disco recebe uma batida a cada 20 s enquanto a tarefa roda, então a linha de comando
//!   rodando ao lado também é vista, e uma marca sem batida há mais de 2 min é sobra velha.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};

static EM_CURSO: Mutex<Vec<PathBuf>> = Mutex::new(Vec::new());

/// Intervalo da batida na marca.
pub const BATIDA: Duration = Duration::from_secs(20);
/// Marca sem batida há mais que isso é sobra de uma tarefa que morreu.
pub const VELHA: Duration = Duration::from_secs(120);

fn lista() -> std::sync::MutexGuard<'static, Vec<PathBuf>> {
    EM_CURSO.lock().unwrap_or_else(|e| e.into_inner())
}

fn marca_recente(marca: &Path) -> bool {
    std::fs::metadata(marca)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| SystemTime::now().duration_since(t).ok().or(Some(Duration::ZERO)))
        .is_some_and(|idade| idade < VELHA)
}

/// A tarefa desta marca está rodando (aqui ou em outro processo com batida recente)?
pub fn em_curso(marca: &Path) -> bool {
    lista().iter().any(|m| m == marca) || marca_recente(marca)
}

/// A vez de uma tarefa: enquanto existir, ninguém mais pega a mesma marca. Ao sair (fim, erro ou
/// pânico) a marca some.
#[derive(Debug)]
pub struct Vez {
    marca: PathBuf,
    viva: Arc<AtomicBool>,
}

impl Vez {
    /// Pega a vez. `None` quando já tem uma tarefa rodando com esta marca.
    pub fn pegar(marca: &Path) -> Option<Vez> {
        let mut l = lista();
        if l.iter().any(|m| m == marca) || marca_recente(marca) {
            return None;
        }
        if let Some(p) = marca.parent() {
            let _ = std::fs::create_dir_all(p);
        }
        let _ = std::fs::write(marca, crate::util::agora_iso());
        l.push(marca.to_path_buf());
        drop(l);
        let viva = Arc::new(AtomicBool::new(true));
        if let Ok(rt) = tokio::runtime::Handle::try_current() {
            let (m, v) = (marca.to_path_buf(), viva.clone());
            rt.spawn(async move {
                loop {
                    tokio::time::sleep(BATIDA).await;
                    if !v.load(Ordering::SeqCst) {
                        break;
                    }
                    let _ = std::fs::write(&m, crate::util::agora_iso());
                }
            });
        }
        Some(Vez { marca: marca.to_path_buf(), viva })
    }

    pub fn marca(&self) -> &Path {
        &self.marca
    }
}

impl Drop for Vez {
    fn drop(&mut self) {
        self.viva.store(false, Ordering::SeqCst);
        lista().retain(|m| m != &self.marca);
        let _ = std::fs::remove_file(&self.marca);
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn segundo_pedido_nao_pega_a_vez() {
        let dir = tempfile::tempdir().unwrap();
        let marca = dir.path().join("sub").join("instalando");
        let a = Vez::pegar(&marca).expect("primeira vez");
        assert!(marca.is_file() && em_curso(&marca));
        assert!(Vez::pegar(&marca).is_none(), "dois cliques não podem rodar duas instalações");
        drop(a);
        assert!(!marca.exists() && !em_curso(&marca));
        assert!(Vez::pegar(&marca).is_some(), "depois de terminar pode de novo");
    }

    #[test]
    fn marca_velha_de_tarefa_cortada_nao_prende() {
        let dir = tempfile::tempdir().unwrap();
        let marca = dir.path().join("instalando");
        std::fs::write(&marca, "2026-12-01T10:00:00Z").unwrap();
        // marca com batida recente (outro processo trabalhando): não pega
        assert!(em_curso(&marca) && Vez::pegar(&marca).is_none());
        // a mesma marca sem batida há 10 min (Fornalha fechada no meio): sobra velha
        let velho = SystemTime::now() - Duration::from_secs(600);
        std::fs::File::options().write(true).open(&marca).unwrap().set_modified(velho).unwrap();
        assert!(!em_curso(&marca), "marca velha não deixa a janela presa em Instalando…");
        assert!(Vez::pegar(&marca).is_some());
    }
}
