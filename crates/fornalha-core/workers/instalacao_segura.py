# Fornalha: peças comuns dos instaladores (ComfyUI, workers de placa e pacotes) para uma instalação
# nunca ficar quebrada nem quebrar o que já funcionava (regras em docs/QUALIDADE.md):
#   - trava por pasta: dois cliques em "Tentar de novo" não rodam duas instalações juntas;
#   - ambiente Python conferido antes de usar: sem pyvenv.cfg, com o Python que não abre ou sem pip,
#     ele é criado de novo (no Windows o python.exe preso por um processo aberto impede apagar a
#     pasta inteira e sobra um venv sem pyvenv.cfg: erro "No pyvenv.cfg file", código 106);
#   - download conferido: tamanho igual ao anunciado, soma quando houver, zip de verdade quando for
#     zip, continua de onde parou e apaga o arquivo ruim (antes um download cortado virava
#     "File is not a zip file" e, nos modelos, um arquivo pela metade que nunca mais era baixado).
# Só biblioteca padrão: roda no Python do sistema e no Python que vem dentro do Blender.
import hashlib
import json
import os
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile

WINDOWS = os.name == "nt"


class JaInstalando(RuntimeError):
    pass


class Trava:
    """Trava do sistema numa pasta: some sozinha se o processo morrer (sem arquivo velho travando)."""

    def __init__(self, pasta, nome="instalacao.trava"):
        os.makedirs(pasta, exist_ok=True)
        self.caminho = os.path.join(pasta, nome)
        self.arq = None

    def __enter__(self):
        self.arq = open(self.caminho, "a+")
        try:
            if WINDOWS:
                import msvcrt

                self.arq.seek(0)
                msvcrt.locking(self.arq.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(self.arq.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            self.arq.close()
            self.arq = None
            raise JaInstalando("já tem uma instalação em andamento nesta pasta; espere ela terminar")
        return self

    def __exit__(self, *_):
        if self.arq:
            try:
                if WINDOWS:
                    import msvcrt

                    self.arq.seek(0)
                    msvcrt.locking(self.arq.fileno(), msvcrt.LK_UNLCK, 1)
            except OSError:
                pass
            self.arq.close()
            self.arq = None


# ------------------------------------------------------------------ ambiente Python (venv)

def python_do_venv(venv):
    return os.path.join(venv, "Scripts" if WINDOWS else "bin", "python.exe" if WINDOWS else "python")


def venv_funciona(venv, minimo=(3, 10)):
    """(ok, motivo). Confere o pyvenv.cfg, se o Python abre, a versão e se o pip está lá."""
    python = python_do_venv(venv)
    if not os.path.isfile(python):
        return False, "sem o python do ambiente"
    if not os.path.isfile(os.path.join(venv, "pyvenv.cfg")):
        return False, "sem o pyvenv.cfg"
    try:
        r = subprocess.run([python, "-c", "import sys, pip; print('%d.%d' % sys.version_info[:2])"],
                           capture_output=True, text=True, timeout=120, encoding="utf-8", errors="replace")
    except (OSError, subprocess.SubprocessError) as e:
        return False, f"o Python do ambiente não abre ({e})"
    if r.returncode != 0:
        fim = (r.stderr or r.stdout or "").strip().splitlines()[-1:] or [""]
        return False, f"o Python do ambiente não abre (código {r.returncode}: {fim[0][:160]})"
    try:
        versao = tuple(int(x) for x in r.stdout.strip().split("."))
    except ValueError:
        return False, f"versão do Python estranha ({r.stdout.strip()[:40]})"
    if versao < minimo:
        return False, f"Python {r.stdout.strip()} é velho (precisa de {minimo[0]}.{minimo[1]}+)"
    return True, ""


def _apagar(pasta):
    def tirar_somente_leitura(func, caminho, _):
        try:
            os.chmod(caminho, 0o700)
            func(caminho)
        except OSError:
            pass

    if sys.version_info >= (3, 12):
        shutil.rmtree(pasta, onexc=tirar_somente_leitura)
    else:
        shutil.rmtree(pasta, onerror=tirar_somente_leitura)
    return not os.path.exists(pasta)


def preparar_venv(venv, rodar, etapa, python_base=None):
    """Garante um venv que funciona: reaproveita o bom e cria de novo o quebrado. Devolve o python dele."""
    ok, motivo = venv_funciona(venv)
    if ok:
        return python_do_venv(venv)
    if os.path.lexists(venv):
        etapa(f"ambiente Python quebrado ({motivo}): criando de novo")
        if not _apagar(venv):
            # algum arquivo preso (ComfyUI ainda aberto, antivírus): tira do caminho em vez de apagar
            velho = f"{venv}.quebrado-{time.strftime('%Y%m%d-%H%M%S')}"
            try:
                os.replace(venv, velho)
                etapa(f"  não deu para apagar tudo; a pasta velha ficou em {velho} (pode apagar depois)")
            except OSError as e:
                raise RuntimeError(
                    f"o ambiente Python em {venv} está quebrado e preso por outro programa ({e}). "
                    "Feche a Fornalha (perto do relógio também) ou reinicie o computador e tente de novo")
    rodar([python_base or sys.executable, "-m", "venv", venv])
    ok, motivo = venv_funciona(venv)
    if not ok:
        raise RuntimeError(f"o ambiente Python novo não funcionou ({motivo})")
    return python_do_venv(venv)


# ------------------------------------------------------------------ código de fora em versão fixa (git)

def git_fixo(rodar, url, destino, ref):
    """Põe `destino` exatamente na versão `ref` (etiqueta ou commit), sem `git pull` sem versão.
    Serve para a pasta nova, para a pasta com modelos guardados e para o clone das versões antigas."""
    git = os.path.join(destino, ".git")
    for preso in ("index.lock", "shallow.lock", "HEAD.lock"):
        try:
            os.remove(os.path.join(git, preso))  # sobra de uma instalação cortada no meio
        except OSError:
            pass
    if os.path.isdir(git) and subprocess.run(["git", "-C", destino, "rev-parse", "--git-dir"], capture_output=True).returncode != 0:
        _apagar(git)  # .git pela metade (clone cortado): começa o git de novo, sem mexer nos modelos
    if not os.path.isdir(git):
        os.makedirs(destino, exist_ok=True)
        rodar(["git", "init", "-q", destino])
    remotos = subprocess.run(["git", "-C", destino, "remote"], capture_output=True, text=True).stdout.split()
    if "origin" in remotos:
        rodar(["git", "-C", destino, "remote", "set-url", "origin", url])
    else:
        rodar(["git", "-C", destino, "remote", "add", "origin", url])
    try:
        rodar(["git", "-C", destino, "fetch", "--depth", "1", "--no-tags", "origin", ref])
        alvo = "FETCH_HEAD"
    except Exception:
        # commit curto: o servidor só entrega pelo nome completo; baixa a história (sem os arquivos) e acha
        rodar(["git", "-C", destino, "fetch", "--filter=blob:none", "--no-tags", "origin"])
        alvo = ref
    rodar(["git", "-C", destino, "checkout", "-q", "-f", "--detach", alvo])
    return subprocess.run(["git", "-C", destino, "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()


# ------------------------------------------------------------------ download conferido

class DownloadRuim(RuntimeError):
    pass


def _soma(caminho, algoritmo):
    h = hashlib.new(algoritmo)
    with open(caminho, "rb") as f:
        for bloco in iter(lambda: f.read(1 << 20), b""):
            h.update(bloco)
    return h.hexdigest()


def conferir_arquivo(caminho, tamanho=None, sha256=None, md5=None, e_zip=False):
    """Erro em português se o arquivo não for o esperado; None se estiver certo."""
    if not os.path.isfile(caminho):
        return "o arquivo não existe"
    t = os.path.getsize(caminho)
    if t == 0:
        return "o arquivo veio vazio"
    if tamanho and t != tamanho:
        return f"o arquivo veio com {t} bytes em vez de {tamanho} (download cortado)"
    with open(caminho, "rb") as f:
        inicio = f.read(512)
    if inicio.lstrip()[:15].lower().startswith((b"<!doctype html", b"<html")):
        return "o site devolveu uma página em vez do arquivo"
    if e_zip and (not inicio.startswith(b"PK") or not zipfile.is_zipfile(caminho)):
        return "o arquivo baixado não é um zip inteiro (download cortado ou página no lugar do arquivo)"
    if sha256 and _soma(caminho, "sha256") != sha256.lower():
        return "a soma SHA-256 do arquivo não confere"
    if md5 and _soma(caminho, "md5") != md5.lower():
        return "a soma MD5 do arquivo não confere"
    return None


def _marca_ok(destino):
    return destino + ".conferido"


def ja_baixado(destino, url=None, agente="Fornalha", **regras):
    """Arquivo já baixado e certo. Arquivos de versões antigas (sem a marca) são conferidos pelo
    tamanho anunciado no site quando der; sem internet, ficam como estão (não quebra o que já havia)."""
    if not os.path.isfile(destino):
        return False
    marca = _marca_ok(destino)
    if os.path.isfile(marca):
        try:
            if json.load(open(marca, encoding="utf-8")).get("tamanho") == os.path.getsize(destino):
                return True
        except (OSError, ValueError):
            pass
    tamanho = regras.get("tamanho")
    if not tamanho and url:
        tamanho = tamanho_anunciado(url, agente)
    erro = conferir_arquivo(destino, **{**regras, "tamanho": tamanho})
    if erro:
        return False
    _gravar_marca(destino)
    return True


def _gravar_marca(destino):
    try:
        with open(_marca_ok(destino), "w", encoding="utf-8") as f:
            json.dump({"tamanho": os.path.getsize(destino), "em": time.strftime("%Y-%m-%dT%H:%M:%S")}, f)
    except OSError:
        pass


def tamanho_anunciado(url, agente="Fornalha"):
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": agente})
        with urllib.request.urlopen(req, timeout=30) as r:
            t = r.headers.get("Content-Length")
            return int(t) if t and t.isdigit() and int(t) > 0 else None
    except Exception:
        return None


def baixar_arquivo(url, destino, agente="Fornalha", andamento=None, etapa=None, tentativas=6, tamanho=None,
                   sha256=None, md5=None, e_zip=False, espera=10):
    """Baixa `url` para `destino` conferindo tudo; continua de onde parou (Range) quando a rede cai.
    andamento(nome, baixado, total) a cada segundo; etapa(texto) para o registro."""
    etapa = etapa or (lambda _t: None)
    nome = os.path.basename(urllib.parse.urlparse(url).path) or os.path.basename(destino)
    os.makedirs(os.path.dirname(os.path.abspath(destino)), exist_ok=True)
    parte = destino + ".parte"
    ultimo_erro = "?"
    for tentativa in range(tentativas):
        try:
            feito = os.path.getsize(parte) if os.path.isfile(parte) else 0
            cab = {"User-Agent": agente}
            if feito:
                cab["Range"] = f"bytes={feito}-"
            req = urllib.request.Request(url, headers=cab)
            try:
                r = urllib.request.urlopen(req, timeout=120)
            except urllib.error.HTTPError as e:
                if e.code == 416 and feito:  # já tinha tudo
                    r = None
                else:
                    raise
            if r is not None:
                with r:
                    if feito and r.status != 206:
                        feito = 0  # o servidor não continua: começa do zero
                    resto = r.headers.get("Content-Length")
                    resto = int(resto) if resto and resto.isdigit() else None
                    total = (feito + resto) if resto is not None else tamanho
                    with open(parte, "ab" if feito else "wb") as f:
                        ultimo = 0.0
                        while True:
                            bloco = r.read(1 << 20)
                            if not bloco:
                                break
                            f.write(bloco)
                            feito += len(bloco)
                            if andamento and time.time() - ultimo >= 1.0:
                                ultimo = time.time()
                                andamento(nome, feito, total)
                    if andamento:
                        andamento(nome, feito, total or feito)
                    if total and feito < total:
                        raise ConnectionError(f"a conexão caiu em {feito >> 20} de {total >> 20} MB")
            erro = conferir_arquivo(parte, tamanho=tamanho, sha256=sha256, md5=md5, e_zip=e_zip)
            if erro:
                os.remove(parte)  # arquivo ruim: some, a próxima tentativa começa do zero
                raise DownloadRuim(erro)
            os.replace(parte, destino)
            _gravar_marca(destino)
            return destino
        except Exception as e:  # rede instável ou arquivo ruim: tenta de novo
            ultimo_erro = str(e)
            if tentativa + 1 < tentativas:
                etapa(f"  falha no download de {nome} ({e}); tentativa {tentativa + 2} de {tentativas}")
                time.sleep(espera * (tentativa + 1))
    raise RuntimeError(f"não consegui baixar {nome}: {ultimo_erro}")
