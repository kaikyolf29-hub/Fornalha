# Testes das peças comuns dos instaladores (crates/fornalha-core/workers/instalacao_segura.py).
# Cada teste reproduz um erro que chegou ao PC do criador (02/12/2026, Fornalha 0.1.4):
#   - venv sem pyvenv.cfg ("No pyvenv.cfg file", código 106) sendo só reaproveitado;
#   - cliques repetidos rodando duas instalações na mesma pasta;
#   - download cortado virando "File is not a zip file" (100STYLE) e modelo pela metade nunca rebaixado.
# Roda com o Python do sistema, sem internet: python testes/instalacao/teste_instalacao_segura.py
import hashlib
import http.server
import io
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
import zipfile

AQUI = os.path.dirname(os.path.abspath(__file__))
WORKERS = os.path.join(AQUI, "..", "..", "crates", "fornalha-core", "workers")
sys.path.insert(0, WORKERS)
import instalacao_segura as seguro  # noqa: E402


def zip_de_teste(n=200):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED) as z:
        for i in range(n):
            z.writestr(f"100STYLE/Estilo{i}/Estilo{i}_FW.bvh", ("HIERARCHY\nROOT Hips\n" + "0.0 " * 400 + "\n") * 3)
    return buf.getvalue()


class Servidor:
    """Servidor local que imita os problemas da internet de verdade."""

    def __init__(self, dados):
        self.dados = dados
        self.cortar_primeira = False  # a primeira resposta cai no meio (conexão perdida)
        self.pagina_html = False  # devolve uma página em vez do arquivo
        self.aceita_range = True
        self.pedidos = []
        servidor = self

        class Tratador(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def do_HEAD(self):
                self.send_response(200)
                self.send_header("Content-Length", str(len(servidor.dados)))
                self.end_headers()

            def do_GET(self):
                servidor.pedidos.append(self.headers.get("Range"))
                if servidor.pagina_html:
                    corpo = b"<!DOCTYPE html><html><body>Too many requests</body></html>"
                    self.send_response(200)
                    self.send_header("Content-Type", "text/html")
                    self.send_header("Content-Length", str(len(corpo)))
                    self.end_headers()
                    self.wfile.write(corpo)
                    return
                inicio = 0
                rng = self.headers.get("Range")
                if rng and servidor.aceita_range:
                    inicio = int(rng.split("=")[1].split("-")[0])
                    self.send_response(206)
                    self.send_header("Content-Range", f"bytes {inicio}-{len(servidor.dados) - 1}/{len(servidor.dados)}")
                else:
                    self.send_response(200)
                corpo = servidor.dados[inicio:]
                self.send_header("Content-Type", "application/zip")
                self.send_header("Content-Length", str(len(corpo)))
                self.end_headers()
                if servidor.cortar_primeira and len(servidor.pedidos) == 1:
                    self.wfile.write(corpo[: len(corpo) // 3])
                    self.wfile.flush()
                    self.connection.shutdown(2)
                    return
                self.wfile.write(corpo)

        self.httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Tratador)
        self.url = f"http://127.0.0.1:{self.httpd.server_address[1]}/100STYLE.zip?download=1"
        threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def fechar(self):
        self.httpd.shutdown()
        self.httpd.server_close()


class Downloads(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.dados = zip_de_teste()
        self.md5 = hashlib.md5(self.dados).hexdigest()
        self.srv = Servidor(self.dados)
        self.destino = os.path.join(self.tmp, "x", "100STYLE.zip")

    def tearDown(self):
        self.srv.fechar()
        shutil.rmtree(self.tmp, ignore_errors=True)

    def baixar(self, **kw):
        return seguro.baixar_arquivo(self.srv.url, self.destino, espera=0, tentativas=3, e_zip=True, **kw)

    def test_conexao_que_cai_continua_de_onde_parou(self):
        self.srv.cortar_primeira = True
        self.baixar(md5=self.md5)
        with open(self.destino, "rb") as f:
            self.assertEqual(f.read(), self.dados)
        self.assertTrue(zipfile.is_zipfile(self.destino))
        self.assertIsNone(self.srv.pedidos[0])
        self.assertTrue(self.srv.pedidos[1] and self.srv.pedidos[1].startswith("bytes="), self.srv.pedidos)
        self.assertFalse(os.path.exists(self.destino + ".parte"))

    def test_servidor_sem_range_comeca_do_zero(self):
        self.srv.cortar_primeira = True
        self.srv.aceita_range = False
        self.baixar(md5=self.md5)
        with open(self.destino, "rb") as f:
            self.assertEqual(f.read(), self.dados)

    def test_pagina_no_lugar_do_zip_vira_erro_claro_e_nao_fica_no_disco(self):
        self.srv.pagina_html = True
        with self.assertRaises(RuntimeError) as e:
            self.baixar()
        self.assertIn("página", str(e.exception))
        self.assertFalse(os.path.exists(self.destino))
        self.assertFalse(os.path.exists(self.destino + ".parte"))

    def test_soma_errada_apaga_o_arquivo(self):
        with self.assertRaises(RuntimeError) as e:
            self.baixar(md5="0" * 32)
        self.assertIn("MD5", str(e.exception))
        self.assertFalse(os.path.exists(self.destino))
        self.assertFalse(os.path.exists(self.destino + ".parte"))

    def test_arquivo_cortado_de_versao_antiga_e_baixado_de_novo(self):
        # a 0.1.4 aceitava qualquer arquivo com tamanho > 0 como "já baixado"
        os.makedirs(os.path.dirname(self.destino))
        with open(self.destino, "wb") as f:
            f.write(self.dados[:1000])
        self.assertFalse(seguro.ja_baixado(self.destino, self.srv.url, e_zip=True))
        self.baixar()
        self.assertTrue(seguro.ja_baixado(self.destino, self.srv.url, e_zip=True))

    def test_arquivo_bom_de_versao_antiga_continua_valendo_sem_internet(self):
        # atualizar não pode jogar fora o que já funcionava: sem a marca nova e sem internet, fica
        os.makedirs(os.path.dirname(self.destino))
        with open(self.destino, "wb") as f:
            f.write(self.dados)
        self.assertTrue(seguro.ja_baixado(self.destino, "http://127.0.0.1:9/fora-do-ar.zip", e_zip=True))

    def test_pacote_100style_de_ponta_a_ponta(self):
        # o pacotes.py de verdade com a URL e a soma trocadas pelas do servidor local
        import pacotes

        pasta = os.path.join(self.tmp, "100style")
        os.makedirs(pasta)
        with open(os.path.join(pasta, "100STYLE.zip.parcial"), "wb") as f:
            f.write(b"sobra cortada da 0.1.4")
        pacotes.ESTILOS_100, pacotes.ESTILOS_100_MD5 = self.srv.url, self.md5
        pacotes.PASTA_DO_ANDAMENTO[0] = pasta
        self.srv.cortar_primeira = True
        info = pacotes.estilos_100(pasta)
        self.assertEqual(info["capturas"], 200)
        self.assertFalse(os.path.exists(os.path.join(pasta, "100STYLE.zip.parcial")))
        self.assertEqual(os.listdir(os.path.join(pasta, ".baixando")), [], "o zip temporário some depois de extrair")


class AmbientePython(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.venv = os.path.join(self.tmp, "venv")
        self.registro = []

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def rodar(self, cmd):
        self.registro.append(cmd)
        subprocess.run(cmd, check=True, capture_output=True)

    def test_venv_sem_pyvenv_cfg_e_criado_de_novo(self):
        py = seguro.preparar_venv(self.venv, self.rodar, self.registro.append)
        self.assertTrue(seguro.venv_funciona(self.venv)[0])
        # o erro do PC do criador: a pasta ficou, mas sem o pyvenv.cfg
        os.remove(os.path.join(self.venv, "pyvenv.cfg"))
        ok, motivo = seguro.venv_funciona(self.venv)
        self.assertFalse(ok)
        self.assertIn("pyvenv.cfg", motivo)
        self.registro.clear()
        py2 = seguro.preparar_venv(self.venv, self.rodar, self.registro.append)
        self.assertEqual(py, py2)
        self.assertTrue(seguro.venv_funciona(self.venv)[0])
        self.assertTrue(any("quebrado" in str(x) for x in self.registro), self.registro)
        subprocess.run([py2, "-m", "pip", "--version"], check=True, capture_output=True)

    def test_venv_so_com_o_python_solto(self):
        # sobra de uma pasta apagada pela metade (python.exe preso): só o executável, mais nada
        os.makedirs(os.path.dirname(seguro.python_do_venv(self.venv)))
        with open(seguro.python_do_venv(self.venv), "wb") as f:
            f.write(b"nao e um python")
        seguro.preparar_venv(self.venv, self.rodar, self.registro.append)
        self.assertTrue(seguro.venv_funciona(self.venv)[0])

    def test_venv_bom_e_reaproveitado(self):
        seguro.preparar_venv(self.venv, self.rodar, self.registro.append)
        self.registro.clear()
        seguro.preparar_venv(self.venv, self.rodar, self.registro.append)
        self.assertEqual(self.registro, [], "venv bom não é recriado (atualizar não refaz o que funciona)")


class Trava(unittest.TestCase):
    def test_segunda_instalacao_na_mesma_pasta_e_recusada(self):
        tmp = tempfile.mkdtemp()
        try:
            with seguro.Trava(tmp):
                codigo = ("import sys; sys.path.insert(0, sys.argv[1]); import instalacao_segura as s\n"
                          "try:\n    s.Trava(sys.argv[2]).__enter__()\nexcept s.JaInstalando:\n    sys.exit(3)\n")
                r = subprocess.run([sys.executable, "-c", codigo, WORKERS, tmp])
                self.assertEqual(r.returncode, 3, "outro processo não pode instalar ao mesmo tempo")
            # terminou: a próxima pode
            r = subprocess.run([sys.executable, "-c", codigo, WORKERS, tmp])
            self.assertEqual(r.returncode, 0)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


def escrever(caminho, texto):
    with open(caminho, "w", encoding="utf-8") as f:
        f.write(texto)


def ler(caminho):
    with open(caminho, encoding="utf-8") as f:
        return f.read()


class Git(unittest.TestCase):
    @unittest.skipIf(shutil.which("git") is None, "sem git")
    def test_versao_fixa_por_cima_do_clone_antigo(self):
        tmp = tempfile.mkdtemp()
        try:
            origem = os.path.join(tmp, "origem")

            def git(*a, cwd=origem):
                subprocess.run(["git", *a], cwd=cwd, check=True, capture_output=True,
                               env={**os.environ, "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@t",
                                    "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@t"})

            os.makedirs(origem)
            git("init", "-q", "-b", "master")
            escrever(os.path.join(origem, "requirements.txt"), "torch\n")
            git("add", ".")
            git("commit", "-q", "-m", "v1")
            git("tag", "v0.46.0")
            escrever(os.path.join(origem, "requirements.txt"), "torch\nmudou-na-047\n")
            git("commit", "-q", "-am", "v2")
            url = pathlib.Path(origem).as_uri()
            # a 0.1.4 deixou um clone raso do master (com o requirements novo) e modelos dentro
            destino = os.path.join(tmp, "ComfyUI")
            subprocess.run(["git", "clone", "-q", "--depth", "1", url, destino], check=True, capture_output=True)
            os.makedirs(os.path.join(destino, "models", "vae"))
            escrever(os.path.join(destino, "models", "vae", "ae.safetensors"), "modelo")
            escrever(os.path.join(destino, ".git", "index.lock"), "")  # sobra de git cortado
            rodar = lambda cmd: subprocess.run(cmd, check=True, capture_output=True) and None  # noqa: E731
            seguro.git_fixo(rodar, url, destino, "v0.46.0")
            self.assertEqual(ler(os.path.join(destino, "requirements.txt")), "torch\n")
            self.assertTrue(os.path.isfile(os.path.join(destino, "models", "vae", "ae.safetensors")), "modelos ficam")
            # rodar de novo (Tentar de novo) não quebra
            seguro.git_fixo(rodar, url, destino, "v0.46.0")
            # .git pela metade (clone cortado da versão anterior) com modelos guardados ao lado
            cortado = os.path.join(tmp, "cortado")
            os.makedirs(os.path.join(cortado, ".git"))
            os.makedirs(os.path.join(cortado, "models"))
            escrever(os.path.join(cortado, "models", "m.gguf"), "modelo")
            seguro.git_fixo(rodar, url, cortado, "v0.46.0")
            self.assertEqual(ler(os.path.join(cortado, "requirements.txt")), "torch\n")
            self.assertTrue(os.path.isfile(os.path.join(cortado, "models", "m.gguf")))
            # pasta nova
            novo = os.path.join(tmp, "novo")
            seguro.git_fixo(rodar, url, novo, "v0.46.0")
            self.assertEqual(ler(os.path.join(novo, "requirements.txt")), "torch\n")
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    unittest.main(verbosity=2)
