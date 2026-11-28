# Fornalha: instala o motor de imagem local numa pasta só dele, com os modelos de licença comercial
# que a Fornalha usa.
#   python instalar_comfyui.py <pasta> <nvidia|rocm|vulkan|cpu> [--modelos gguf|inteiro|nenhum]
#                              [--hsa 10.3.0] [--porta 8188] [--pouca-vram] [--3d]
# nvidia: ComfyUI com CUDA · rocm: ComfyUI na AMD no Linux (RX 6000/7000/9000) · cpu: ComfyUI sem placa
# (lento, mas funciona) · vulkan: stable-diffusion.cpp (MIT) pelo Vulkan, para AMD e Intel no Windows
# (inclusive a RX 580) e AMD sem ROCm no Linux — o ComfyUI tirou o DirectML em 11/11/2026 (o último
# PyTorch com DirectML é o 2.5), então "directml" vira "vulkan". Os dois motores são processos à parte
# (ComfyUI GPL-3.0 falando só por 127.0.0.1; sd.cpp chamado pela linha de comando) e usam os mesmos
# arquivos de modelo (models/ do ComfyUI).
# Escreve o progresso em <pasta>/instalacao.log e, no fim, <pasta>/instalacao.json (como abrir).
import json
import os
import platform
import shutil
import subprocess
import sys
import time
import hashlib
import urllib.request
import zipfile

WINDOWS = platform.system() == "Windows"
COMFYUI = "https://github.com/Comfy-Org/ComfyUI.git"
GGUF = "https://github.com/city96/ComfyUI-GGUF.git"
INDICE = {
    "nvidia": "https://download.pytorch.org/whl/cu128",
    "rocm": "https://download.pytorch.org/whl/rocm6.4",
    "cpu": "https://download.pytorch.org/whl/cpu",
}
# stable-diffusion.cpp (MIT, github.com/leejet/stable-diffusion.cpp): versão fixa publicada em
# 03/11/2026, conferida pelo SHA-256. O zip do Windows com Vulkan traz também o processador (roda
# mesmo sem placa); o do Linux foi compilado no Ubuntu 26.04.
SDCPP_VERSAO = "master-1045-6225bf8"
SDCPP = {
    ("Windows", "vulkan"): ("sd-master-6225bf8-bin-win-vulkan-x64.zip",
                           "3a3f2a2bbcec086d6b4b6a94e6f9717931def27bf203825c47e0e19959576fa3"),
    ("Linux", "vulkan"): ("sd-master-6225bf8-bin-Linux-Ubuntu-26.04-x86_64-vulkan.zip",
                         "8e270d5e5ff4dc39523c74644d5686c0522ec917aeda35efbf6a2935ab600067"),
}
# (pasta em models/, nome, endereço) — licenças conferidas em manifest/modelos.json
MODELOS = {
    "gguf": [
        ("diffusion_models", "z_image_turbo-Q4_K_M.gguf", "https://huggingface.co/jayn7/Z-Image-Turbo-GGUF/resolve/main/z_image_turbo-Q4_K_M.gguf"),
        ("text_encoders", "Qwen3-4B-Q4_K_M.gguf", "https://huggingface.co/unsloth/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf"),
        ("vae", "ae.safetensors", "https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors"),
    ],
    "inteiro": [
        ("diffusion_models", "z_image_turbo_bf16.safetensors",
         "https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/diffusion_models/z_image_turbo_bf16.safetensors"),
        ("text_encoders", "qwen_3_4b.safetensors",
         "https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/text_encoders/qwen_3_4b.safetensors"),
        ("vae", "ae.safetensors", "https://huggingface.co/Comfy-Org/z_image_turbo/resolve/main/split_files/vae/ae.safetensors"),
    ],
    "nenhum": [],
}
# 3D pela IA (imagem → malha texturizada): TRELLIS.2 (MIT, nós nativos do ComfyUI), o codificador
# DINOv3 (licença da Meta: uso comercial permitido, com aceite da pessoa pela janela) e o BiRefNet
# para tirar o fundo (MIT). Só com --3d, que a janela manda depois do aceite.
MODELOS_3D = [
    ("diffusion_models", "trellis_2_int8_convrot.safetensors",
     "https://huggingface.co/Comfy-Org/TRELLIS.2/resolve/main/diffusion_models/trellis_2_int8_convrot.safetensors"),
    ("vae", "trellis_2_shape_vae_bf16.safetensors",
     "https://huggingface.co/Comfy-Org/TRELLIS.2/resolve/main/vae/trellis_2_shape_vae_bf16.safetensors"),
    ("vae", "trellis_2_texture_vae_bf16.safetensors",
     "https://huggingface.co/Comfy-Org/TRELLIS.2/resolve/main/vae/trellis_2_texture_vae_bf16.safetensors"),
    ("clip_vision", "dino_v3_vit_l.safetensors",
     "https://huggingface.co/Comfy-Org/TRELLIS.2/resolve/main/clip_vision/dino_v3_vit_l.safetensors"),
    ("background_removal", "birefnet.safetensors",
     "https://huggingface.co/Comfy-Org/BiRefNet/resolve/main/background_removal/birefnet.safetensors"),
]


class Instalador:
    def __init__(self, pasta, backend):
        self.pasta = os.path.abspath(pasta)
        self.backend = backend
        os.makedirs(self.pasta, exist_ok=True)
        self.log = open(os.path.join(self.pasta, "instalacao.log"), "a", encoding="utf-8")
        self.repo = os.path.join(self.pasta, "ComfyUI")
        self.venv = os.path.join(self.pasta, "venv")
        self.python = os.path.join(self.venv, "Scripts" if WINDOWS else "bin", "python.exe" if WINDOWS else "python")
        self.com_3d = False

    def etapa(self, texto):
        linha = f"[{time.strftime('%H:%M:%S')}] {texto}"
        print(linha, flush=True)
        self.log.write(linha + "\n")
        self.log.flush()

    def andamento(self, nome, baixado, total):
        try:
            with open(os.path.join(self.pasta, "andamento.json"), "w", encoding="utf-8") as f:
                json.dump({"arquivo": nome, "baixado": baixado, "total": total, "agora": time.time()}, f)
        except OSError:
            pass

    def rodar(self, cmd, cwd=None):
        self.etapa("$ " + " ".join(cmd))
        p = subprocess.Popen(cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8",
                             errors="replace")
        for linha in p.stdout:
            self.log.write(linha)
        self.log.flush()
        if p.wait() != 0:
            raise RuntimeError(f"falhou (código {p.returncode}): {' '.join(cmd[:4])}… veja {self.log.name}")

    def pip(self, *args):
        self.rodar([self.python, "-m", "pip", "install", *args])

    def clonar(self, url, destino):
        if os.path.isdir(os.path.join(destino, ".git")):
            self.rodar(["git", "-C", destino, "pull", "--ff-only"])
        elif os.path.isdir(destino) and os.listdir(destino):
            # pasta já com modelos (guardados de antes): baixa o código por cima, sem apagar os modelos
            self.rodar(["git", "init", "-q", destino])
            self.rodar(["git", "-C", destino, "remote", "add", "origin", url])
            self.rodar(["git", "-C", destino, "fetch", "--depth", "1", "origin", "HEAD"])
            self.rodar(["git", "-C", destino, "checkout", "-f", "FETCH_HEAD"])
        else:
            self.rodar(["git", "clone", "--depth", "1", url, destino])
        return subprocess.run(["git", "-C", destino, "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()

    def baixar(self, pasta, nome, url, destino=None):
        destino = destino or os.path.join(self.repo, "models", pasta, nome)
        if os.path.isfile(destino) and os.path.getsize(destino) > 0:
            self.etapa(f"já baixado: {pasta}/{nome}")
            return destino
        os.makedirs(os.path.dirname(destino), exist_ok=True)
        parte = destino + ".parte"
        self.etapa(f"baixando {pasta}/{nome}")
        pedido = urllib.request.Request(url, headers={"User-Agent": "Fornalha"})
        for tentativa in range(5):
            try:
                with urllib.request.urlopen(pedido, timeout=120) as r, open(parte, "wb") as f:
                    total = int(r.headers.get("Content-Length") or 0)
                    feito, ultimo, ultimo_andamento = 0, 0.0, 0.0
                    while True:
                        bloco = r.read(1 << 20)
                        if not bloco:
                            break
                        f.write(bloco)
                        feito += len(bloco)
                        if time.time() - ultimo_andamento >= 1.0:
                            # a janela lê e mostra a porcentagem, os MB e a velocidade (pedido de 28/11)
                            ultimo_andamento = time.time()
                            self.andamento(nome, feito, total or None)
                        if time.time() - ultimo > 10:
                            ultimo = time.time()
                            pct = f"{100 * feito / total:.0f}%" if total else f"{feito >> 20} MB"
                            self.etapa(f"  {nome}: {pct}")
                    self.andamento(nome, feito, total or feito)
                os.replace(parte, destino)
                return destino
            except Exception as e:  # rede instável: tenta de novo
                self.etapa(f"  falha no download ({e}); tentativa {tentativa + 2} de 5")
                time.sleep(10 * (tentativa + 1))
        raise RuntimeError(f"não consegui baixar {nome}")

    def instalar_sdcpp(self, modelos, pouca_vram=False):
        """Motor Vulkan: só o executável do stable-diffusion.cpp (sem Python, sem PyTorch) e os modelos."""
        chave = (platform.system(), "vulkan")
        if chave not in SDCPP:
            raise RuntimeError(f"o motor Vulkan ainda não tem executável para {platform.system()}")
        arquivo, sha = SDCPP[chave]
        self.etapa(f"stable-diffusion.cpp {SDCPP_VERSAO} (Vulkan) em {self.pasta}")
        destino = os.path.join(self.pasta, "sdcpp")
        exe = os.path.join(destino, "sd-cli.exe" if WINDOWS else "sd-cli")
        marca = os.path.join(destino, "versao.txt")
        atual = open(marca, encoding="utf-8").read().strip() if os.path.isfile(marca) else ""
        if atual != SDCPP_VERSAO or not os.path.isfile(exe):
            url = f"https://github.com/leejet/stable-diffusion.cpp/releases/download/{SDCPP_VERSAO}/{arquivo}"
            zip_local = os.path.join(self.pasta, arquivo)
            if os.path.isfile(zip_local):
                os.remove(zip_local)
            self.baixar("", arquivo, url, destino=zip_local)
            h = hashlib.sha256()
            with open(zip_local, "rb") as f:
                for bloco in iter(lambda: f.read(1 << 20), b""):
                    h.update(bloco)
            if h.hexdigest() != sha:
                os.remove(zip_local)
                raise RuntimeError(f"o arquivo do stable-diffusion.cpp não confere (SHA-256 {h.hexdigest()})")
            if os.path.isdir(destino):
                shutil.rmtree(destino)
            with zipfile.ZipFile(zip_local) as z:
                for nome in z.namelist():
                    alvo = os.path.realpath(os.path.join(destino, nome))
                    if not alvo.startswith(os.path.realpath(destino) + os.sep):
                        raise RuntimeError(f"caminho suspeito dentro do zip: {nome}")
                z.extractall(destino)
            os.remove(zip_local)
            if not WINDOWS:
                for nome in ("sd-cli", "sd-server"):
                    c = os.path.join(destino, nome)
                    if os.path.isfile(c):
                        os.chmod(c, 0o755)
            with open(marca, "w", encoding="utf-8") as f:
                f.write(SDCPP_VERSAO)
        else:
            self.etapa("stable-diffusion.cpp já instalado")
        baixados = [self.baixar(*m) for m in MODELOS[modelos]]
        por_pasta = {m[0]: b for m, b in zip(MODELOS[modelos], baixados)}
        info = {
            "backend": "vulkan",
            "motor": "sdcpp",
            "sd_cli": exe,
            "sdcpp_versao": SDCPP_VERSAO,
            "pasta_modelos": os.path.join(self.repo, "models"),
            "difusao": por_pasta.get("diffusion_models"),
            "texto": por_pasta.get("text_encoders"),
            "vae": por_pasta.get("vae"),
            "pouca_vram": pouca_vram,
            "modelos": [os.path.relpath(b, self.repo) for b in baixados],
            "instalado_em": time.strftime("%Y-%m-%dT%H:%M:%S"),
        }
        with open(os.path.join(self.pasta, "instalacao.json"), "w", encoding="utf-8") as f:
            json.dump(info, f, indent=2, ensure_ascii=False)
        self.etapa("pronto")

    def instalar(self, modelos, hsa, porta, pouca_vram=False):
        if self.backend == "vulkan":
            return self.instalar_sdcpp(modelos, pouca_vram)
        if shutil.which("git") is None:
            raise RuntimeError("precisa do Git instalado (git-scm.com)")
        self.etapa(f"ComfyUI para {self.backend} em {self.pasta}")
        commit = self.clonar(COMFYUI, self.repo)
        commit_gguf = self.clonar(GGUF, os.path.join(self.repo, "custom_nodes", "ComfyUI-GGUF"))
        if not os.path.isfile(self.python):
            self.rodar([sys.executable, "-m", "venv", self.venv])
        self.pip("--upgrade", "pip")
        self.pip("torch", "torchvision", "torchaudio", "--index-url", INDICE[self.backend])
        self.pip("-r", os.path.join(self.repo, "requirements.txt"))
        self.pip("-r", os.path.join(self.repo, "custom_nodes", "ComfyUI-GGUF", "requirements.txt"))
        baixados = [self.baixar(*m) for m in MODELOS[modelos]]
        if self.com_3d:
            baixados += [self.baixar(*m) for m in MODELOS_3D]
        args = ["main.py", "--listen", "127.0.0.1", "--port", str(porta), "--preview-method", "none"]
        if self.backend == "cpu":
            args.append("--cpu")
        if pouca_vram and self.backend != "cpu":
            args.append("--lowvram")  # placa de 8 GB (RX 580): o que não couber vai para a RAM
        env = {"HSA_OVERRIDE_GFX_VERSION": hsa} if hsa else {}
        info = {
            "backend": self.backend,
            "python": self.python,
            "pasta_comfyui": self.repo,
            "argumentos": args,
            "ambiente": env,
            "porta": porta,
            "comfyui_commit": commit,
            "comfyui_gguf_commit": commit_gguf,
            "modelos": [os.path.relpath(b, self.repo) for b in baixados],
            "instalado_em": time.strftime("%Y-%m-%dT%H:%M:%S"),
        }
        with open(os.path.join(self.pasta, "instalacao.json"), "w", encoding="utf-8") as f:
            json.dump(info, f, indent=2, ensure_ascii=False)
        self.etapa("pronto")


def main():
    a = sys.argv[1:]
    if len(a) >= 2 and a[1] == "directml":
        a[1] = "vulkan"  # o ComfyUI não tem mais DirectML: AMD/Intel no Windows vão pelo Vulkan
    if len(a) < 2 or a[1] not in ("nvidia", "rocm", "vulkan", "cpu"):
        print("uso: instalar_comfyui.py <pasta> <nvidia|rocm|vulkan|cpu> [--modelos gguf|inteiro|nenhum]")
        sys.exit(2)

    def opcao(nome, padrao):
        return a[a.index(nome) + 1] if nome in a and a.index(nome) + 1 < len(a) else padrao

    modelos = opcao("--modelos", "gguf")
    if modelos not in MODELOS:
        print(f"--modelos deve ser gguf, inteiro ou nenhum (veio {modelos})")
        sys.exit(2)
    inst = Instalador(a[0], a[1])
    inst.com_3d = "--3d" in a
    try:
        inst.instalar(modelos, opcao("--hsa", ""), int(opcao("--porta", "8188")), "--pouca-vram" in a)
    except Exception as e:
        inst.etapa(f"ERRO: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
