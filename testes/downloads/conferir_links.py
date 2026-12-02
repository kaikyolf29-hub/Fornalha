# Confere de verdade, na internet, cada link que a Fornalha baixa no clique da pessoa (pacotes de
# conteúdo e modelos do motor de imagem e do 3D): responde, entrega o arquivo certo (zip de verdade,
# não uma página) e com tamanho. Com --completo baixa o 100STYLE inteiro (1,5 GB) pelo pacotes.py e
# confere pela soma publicada. Roda no CI (job "Links de download") e todo dia (links.yml).
#   python -I testes/downloads/conferir_links.py [--completo]
import os
import shutil
import sys
import tempfile
import urllib.error
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
WORKERS = os.path.join(AQUI, "..", "..", "crates", "fornalha-core", "workers")
sys.path.insert(0, WORKERS)
import instalar_comfyui  # noqa: E402
import pacotes  # noqa: E402

AGENTE = pacotes.AGENTE


def links():
    """(nome, url, é zip, tamanho mínimo em bytes)"""
    lista = []
    for k, u in pacotes.MAKEHUMAN.items():
        lista.append((f"makehuman/{k}", u, True, 1 << 20))
    for k, u in pacotes.ANIMACOES.items():
        lista.append((f"animacoes/{k}", u, True, 1 << 20))
    for k, u in pacotes.ACCAD.items():
        lista.append((f"accad/{k}", u, True, 100 << 10))
    for ident in pacotes.MATERIAIS:
        lista.append((f"materiais/{ident}", f"https://ambientcg.com/get?file={ident}_1K-JPG.zip", True, 100 << 10))
    for ident in pacotes.CEUS:
        lista.append((f"ceus/{ident}", f"https://ambientcg.com/get?file={ident}_2K.zip", True, 100 << 10))
    lista.append(("100style", pacotes.ESTILOS_100, True, 1 << 30))
    for grupo, modelos in instalar_comfyui.MODELOS.items():
        for pasta, nome, url in modelos:
            lista.append((f"modelos-{grupo}/{nome}", url, False, 10 << 20))
    for pasta, nome, url in instalar_comfyui.MODELOS_3D:
        lista.append((f"modelos-3d/{nome}", url, False, 10 << 20))
    for (sistema, _), (arquivo, _sha) in instalar_comfyui.SDCPP.items():
        url = f"https://github.com/leejet/stable-diffusion.cpp/releases/download/{instalar_comfyui.SDCPP_VERSAO}/{arquivo}"
        lista.append((f"sdcpp/{sistema}", url, True, 1 << 20))
    return lista


def conferir(nome, url, e_zip, minimo):
    req = urllib.request.Request(url, headers={"User-Agent": AGENTE, "Range": "bytes=0-1023"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            inicio = r.read(1024)
            total = None
            faixa = r.headers.get("Content-Range")
            if faixa and "/" in faixa and faixa.rsplit("/", 1)[1].isdigit():
                total = int(faixa.rsplit("/", 1)[1])
            elif r.status == 200 and (r.headers.get("Content-Length") or "").isdigit():
                total = int(r.headers["Content-Length"])
    except urllib.error.HTTPError as e:
        return f"HTTP {e.code}"
    except Exception as e:  # noqa: BLE001
        return f"não respondeu ({e})"
    if inicio.lstrip()[:15].lower().startswith((b"<!doctype html", b"<html")):
        return "devolveu uma página em vez do arquivo"
    if e_zip and not inicio.startswith(b"PK"):
        return f"não começa como zip ({inicio[:8]!r})"
    if total is not None and total < minimo:
        return f"arquivo pequeno demais ({total} bytes)"
    return None


def completo_100style():
    pasta = tempfile.mkdtemp(prefix="100style-")
    try:
        pacotes.PASTA_DO_ANDAMENTO[0] = pasta
        info = pacotes.estilos_100(pasta)
        if info["capturas"] < 100:
            return f"só {info['capturas']} capturas"
        print(f"  100STYLE inteiro: {info['capturas']} capturas, soma MD5 conferida")
        return None
    except Exception as e:  # noqa: BLE001
        return str(e)
    finally:
        shutil.rmtree(pasta, ignore_errors=True)


def main():
    falhas = []
    for nome, url, e_zip, minimo in links():
        erro = None
        for _ in range(3):  # site lento: tenta de novo antes de reprovar
            erro = conferir(nome, url, e_zip, minimo)
            if not erro:
                break
        print(("✗ " if erro else "✓ ") + nome + (f": {erro} — {url}" if erro else ""), flush=True)
        if erro:
            falhas.append(nome)
    if "--completo" in sys.argv:
        erro = completo_100style()
        print(("✗ " if erro else "✓ ") + "100STYLE baixado inteiro pelo pacotes.py" + (f": {erro}" if erro else ""), flush=True)
        if erro:
            falhas.append("100style-completo")
    print(f"{len(falhas)} link(s) com problema: {', '.join(falhas)}" if falhas else "Todos os links entregam o arquivo certo.")
    sys.exit(1 if falhas else 0)


if __name__ == "__main__":
    main()
