# Fornalha: worker da captura de movimento por vídeo com o GEM-X + SOMA-X (NVIDIA).
# Só roda depois do aceite da NVIDIA Open Model License na janela da Fornalha.
#
# Vídeo de uma pessoa (câmera parada) → movimento no esqueleto SOMA (77 juntas) → BVH, que a
# Fornalha reaproveita no esqueleto de jogo (fornalha-forja-1) pelo banco de movimento.
#
# O detector de pessoa padrão do GEM-X (YOLOX treinado no HumanArt) NÃO é usado: o HumanArt é de
# pesquisa. A Fornalha acha a pessoa por subtração de fundo (a mediana dos quadros, ou a foto do
# lugar vazio que a pessoa mandar) e entrega as caixas ao rastreador do próprio GEM-X.
#
#   python gemx_fornalha.py tarefa.json resultado.json
#   tarefa: {"tarefa": "capturar" | "verificar", "video", "saida" (.bvh), "inicio", "duracao",
#            "dispositivo" ("auto" | "cpu" | "cuda"), "fundo" (imagem opcional), "caixa" ([x1,y1,x2,y2] opcional)}
#   python gemx_fornalha.py --autoteste   (conversão para BVH, sem modelo e sem torch)
import json
import math
import os
import shutil
import sys
import tempfile
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

ARQUIVOS_GEMX = ("body_s240000.ckpt", "vitpose.pth", "motion_native77_e774_s292175.ckpt", "motion_stats_raw.npz")
ARQUIVOS_SOMA = ("SOMA_neutral.npz", "SOMA_template_rig.usda", "SOMA_procedural_transforms.json")
# ordem dos contatos que o GEM-X prevê (static_conf_logits)
CONTATOS_GEMX = ("tornozelo_e", "ponta_e", "tornozelo_d", "ponta_d", "punho_e", "punho_d")
FPS = 30


# ------------------------------------------------------------------ matemática (numpy puro)


def _np():
    import numpy as np

    return np


def eixo_para_cima(vetor):
    """Rotação (3x3, só troca e sinal de eixos) que leva o eixo dominante de `vetor` para +Y."""
    np = _np()
    v = np.asarray(vetor, dtype=np.float64)
    i = int(np.argmax(np.abs(v)))
    s = 1.0 if v[i] >= 0 else -1.0
    if i == 1:
        return np.diag([1.0, s, s]) if s < 0 else np.eye(3)
    if i == 2:  # Z para cima → Y para cima (gira em volta de X)
        return np.array([[1.0, 0, 0], [0, 0, s], [0, -s, 0]])
    # X para cima → Y para cima (gira em volta de Z)
    return np.array([[0, s, 0], [-s, 0, 0], [0, 0, 1.0]])


def euler_zxy(m):
    """Matriz → ângulos (z, x, y) em graus com M = Rz·Rx·Ry (canais "Zrotation Xrotation Yrotation" do BVH)."""
    np = _np()
    sx = np.clip(m[..., 2, 1], -1.0, 1.0)
    x = np.arcsin(sx)
    trava = np.abs(sx) > 0.999999
    y = np.where(trava, 0.0, np.arctan2(-m[..., 2, 0], m[..., 2, 2]))
    z = np.where(trava, np.arctan2(m[..., 1, 0], m[..., 0, 0]), np.arctan2(-m[..., 0, 1], m[..., 1, 1]))
    return np.degrees(np.stack([z, x, y], axis=-1))


def matriz_zxy(graus):
    np = _np()
    z, x, y = (np.radians(graus[..., k]) for k in range(3))
    cz, sz, cx, sx, cy, sy = np.cos(z), np.sin(z), np.cos(x), np.sin(x), np.cos(y), np.sin(y)
    m = np.zeros(graus.shape[:-1] + (3, 3))
    m[..., 0, 0] = cz * cy - sz * sx * sy
    m[..., 0, 1] = -sz * cx
    m[..., 0, 2] = cz * sy + sz * sx * cy
    m[..., 1, 0] = sz * cy + cz * sx * sy
    m[..., 1, 1] = cz * cx
    m[..., 1, 2] = sz * sy - cz * sx * cy
    m[..., 2, 0] = -cx * sy
    m[..., 2, 1] = sx
    m[..., 2, 2] = cx * cy
    return m


def _ordem(pais):
    """Ordem de profundidade (pai antes dos filhos), como o BVH escreve."""
    filhos = {i: [] for i in range(len(pais))}
    raizes = []
    for i, p in enumerate(pais):
        (filhos[p] if p >= 0 else raizes).append(i)
    ordem = []
    pilha = list(reversed(raizes))
    while pilha:
        j = pilha.pop()
        ordem.append(j)
        pilha.extend(reversed(filhos[j]))
    return ordem, filhos


def para_bvh(nomes, pais, descanso, mundo, fps=FPS):
    """Escreve o BVH a partir das transformações de mundo.

    nomes, pais: J juntas (pai -1 na raiz). descanso: (J, 4, 4) na pose zero. mundo: (T, J, 4, 4) por quadro.
    Cada junta fica com rotação de descanso identidade (o BVH guarda só o deslocamento até o pai): a
    rotação de mundo vira relativa ao descanso, R(t)·R_descanso⁻¹. Y para cima, em centímetros.
    """
    np = _np()
    descanso = np.asarray(descanso, dtype=np.float64)
    mundo = np.asarray(mundo, dtype=np.float64)
    T, J = mundo.shape[:2]
    idx = {n: i for i, n in enumerate(nomes)}

    def cima(pos):
        pe = [idx[n] for n in ("LeftFoot", "RightFoot") if n in idx]
        cab = idx.get("Head", idx.get("Neck1"))
        if not pe or cab is None:
            return np.array([0.0, 1.0, 0.0])
        return pos[..., cab, :] - pos[..., pe, :].mean(axis=-2)

    B = eixo_para_cima(cima(descanso[:, :3, 3]))
    A = eixo_para_cima(cima(mundo[:, :, :3, 3]).mean(axis=0))
    pos_desc = descanso[:, :3, 3] @ B.T * 100.0
    rel = A @ mundo[:, :, :3, :3] @ np.swapaxes(descanso[:, :3, :3], -1, -2)[None] @ B.T
    local = np.empty_like(rel)
    for j in range(J):
        p = pais[j]
        local[:, j] = rel[:, j] if p < 0 else np.swapaxes(rel[:, p], -1, -2) @ rel[:, j]
    ang = euler_zxy(local)
    ang = np.degrees(np.unwrap(np.radians(ang), axis=0))
    raiz = [j for j in range(J) if pais[j] < 0]
    if len(raiz) != 1:
        raise ValueError("o esqueleto precisa de uma raiz só")
    r = raiz[0]
    pos_raiz = mundo[:, r, :3, 3] @ A.T * 100.0

    ordem, filhos = _ordem(pais)
    linhas = ["HIERARCHY"]

    def escrever(j, nivel):
        tab = "\t" * nivel
        off = pos_desc[j] - (pos_desc[pais[j]] if pais[j] >= 0 else 0.0)
        if pais[j] < 0:
            linhas.append(f"{tab}ROOT {nomes[j]}")
        else:
            linhas.append(f"{tab}JOINT {nomes[j]}")
        linhas.append(tab + "{")
        linhas.append(f"{tab}\tOFFSET {off[0]:.5f} {off[1]:.5f} {off[2]:.5f}")
        if pais[j] < 0:
            linhas.append(f"{tab}\tCHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation")
        else:
            linhas.append(f"{tab}\tCHANNELS 3 Zrotation Xrotation Yrotation")
        if filhos[j]:
            for c in filhos[j]:
                escrever(c, nivel + 1)
        else:
            ponta = off * 0.5 if np.linalg.norm(off) > 1e-3 else np.array([0.0, 2.0, 0.0])
            linhas.append(f"{tab}\tEnd Site")
            linhas.append(tab + "\t{")
            linhas.append(f"{tab}\t\tOFFSET {ponta[0]:.5f} {ponta[1]:.5f} {ponta[2]:.5f}")
            linhas.append(tab + "\t}")
        linhas.append(tab + "}")

    escrever(r, 0)
    linhas += ["MOTION", f"Frames: {T}", f"Frame Time: {1.0 / fps:.7f}"]
    for t in range(T):
        valores = [*pos_raiz[t]]
        for j in ordem:
            valores += list(ang[t, j])
        linhas.append(" ".join(f"{v:.4f}" for v in valores))
    return "\n".join(linhas) + "\n"


def ler_bvh(texto):
    """BVH → (nomes, pais, deslocamentos (J,3), quadros (T, canais)). Só o que o para_bvh escreve."""
    np = _np()
    tokens = texto.split()
    nomes, pais, offs, pilha = [], [], [], []
    i = 0
    ultimo = -1
    while tokens[i] != "MOTION":
        tk = tokens[i]
        if tk in ("ROOT", "JOINT"):
            nomes.append(tokens[i + 1])
            pais.append(pilha[-1] if pilha else -1)
            ultimo = len(nomes) - 1
            i += 2
        elif tk == "End":
            ultimo = None
            i += 2
        elif tk == "{":
            pilha.append(ultimo if ultimo is not None else -2)
            i += 1
        elif tk == "}":
            pilha.pop()
            i += 1
        elif tk == "OFFSET":
            if ultimo is not None:
                offs.append([float(x) for x in tokens[i + 1 : i + 4]])
            i += 4
        elif tk == "CHANNELS":
            i += 2 + int(tokens[i + 1])
        else:
            i += 1
    n = int(tokens[i + 2])
    i += 6
    dados = np.array([float(x) for x in tokens[i:]]).reshape(n, -1)
    pais = [p if p != -2 else -1 for p in pais]
    return nomes, pais, np.array(offs), dados


def fk_do_bvh(nomes, pais, offs, dados):
    """Posições de mundo (T, J, 3) de um BVH com raiz de 6 canais e juntas de 3 (ZXY)."""
    np = _np()
    T, J = dados.shape[0], len(nomes)
    ang = dados[:, 3:].reshape(T, J, 3)
    rot = matriz_zxy(ang)
    glob = np.zeros((T, J, 3, 3))
    pos = np.zeros((T, J, 3))
    for j in range(J):
        p = pais[j]
        if p < 0:
            # como o Blender lê: o canal de posição da raiz é a posição absoluta (o OFFSET é o descanso)
            glob[:, j] = rot[:, j]
            pos[:, j] = dados[:, :3]
        else:
            glob[:, j] = glob[:, p] @ rot[:, j]
            pos[:, j] = pos[:, p] + glob[:, p] @ offs[j]
    return pos


def intervalos(mascara, minimo=3):
    """Quadros seguidos com contato → [[início, fim], ...] (fim incluso), ignorando os muito curtos."""
    saida, ini = [], None
    for i, m in enumerate(list(mascara) + [False]):
        if m and ini is None:
            ini = i
        elif not m and ini is not None:
            if i - ini >= minimo:
                saida.append([ini, i - 1])
            ini = None
    return saida


def contatos_do_gemx(logits):
    """static_conf_logits (T, 6) → intervalos por membro, no formato do fix_contact da Fornalha."""
    np = _np()
    c = np.asarray(logits) > 0.0
    return {
        "pe_e": intervalos(c[:, 0] | c[:, 1]),
        "pe_d": intervalos(c[:, 2] | c[:, 3]),
        "mao_e": intervalos(c[:, 4]),
        "mao_d": intervalos(c[:, 5]),
    }


# ------------------------------------------------------------------ pessoa por subtração de fundo


def caixas_por_fundo(quadros, fundo=None, amostras=48, limiar=28, area_minima=0.004):
    """Uma caixa por quadro (x1, y1, x2, y2) da maior mancha que difere do fundo.

    O fundo é a foto do lugar vazio (se veio) ou a mediana de quadros espalhados pelo vídeo: com a
    câmera parada, a pessoa que se mexe some da mediana. Quadro sem mancha grande o bastante fica
    sem caixa (o rastreador do GEM-X interpola).
    """
    np = _np()
    try:
        import cv2
    except ImportError:  # sem OpenCV (só nos testes): a mesma ideia em numpy, sem as manchas separadas
        return _caixas_por_fundo_numpy(quadros, fundo, amostras, limiar, area_minima)
    n = len(quadros)
    if fundo is not None:
        base = fundo.astype(np.float32)
    else:
        idx = sorted(set(np.linspace(0, n - 1, min(amostras, n)).round().astype(int).tolist()))
        base = np.median(np.stack([np.asarray(quadros[i], dtype=np.uint8) for i in idx]), axis=0).astype(np.float32)
    base = cv2.GaussianBlur(base, (5, 5), 0)
    h, w = base.shape[:2]
    nucleo = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    caixas = []
    for i in range(n):
        q = cv2.GaussianBlur(np.asarray(quadros[i], dtype=np.float32), (5, 5), 0)
        dif = np.abs(q - base).max(axis=-1)
        m = (dif > limiar).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, nucleo)
        m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, nucleo, iterations=3)
        k, _rot, est, _c = cv2.connectedComponentsWithStats(m, connectivity=8)
        if k <= 1:
            caixas.append(None)
            continue
        maior = 1 + int(np.argmax(est[1:, cv2.CC_STAT_AREA]))
        x, y, bw, bh, area = est[maior]
        if area < area_minima * w * h:
            caixas.append(None)
            continue
        # junta manchas perto da maior (braço ou pé separados do corpo pela sombra)
        x1, y1, x2, y2 = x, y, x + bw, y + bh
        for j in range(1, k):
            if j == maior or est[j, cv2.CC_STAT_AREA] < 0.15 * area:
                continue
            jx, jy, jw, jh = est[j, :4]
            if jx < x2 + bw * 0.3 and jx + jw > x1 - bw * 0.3 and jy < y2 + bh * 0.2 and jy + jh > y1 - bh * 0.2:
                x1, y1, x2, y2 = min(x1, jx), min(y1, jy), max(x2, jx + jw), max(y2, jy + jh)
        caixas.append([float(x1), float(y1), float(x2), float(y2)])
    return caixas


def _caixas_por_fundo_numpy(quadros, fundo, amostras, limiar, area_minima):
    np = _np()
    n = len(quadros)
    if fundo is not None:
        base = fundo.astype(np.float32)
    else:
        idx = sorted(set(np.linspace(0, n - 1, min(amostras, n)).round().astype(int).tolist()))
        base = np.median(np.stack([np.asarray(quadros[i], dtype=np.uint8) for i in idx]), axis=0).astype(np.float32)
    h, w = base.shape[:2]
    caixas = []
    for i in range(n):
        m = np.abs(np.asarray(quadros[i], dtype=np.float32) - base).max(axis=-1) > limiar
        if m.sum() < area_minima * w * h:
            caixas.append(None)
            continue
        linhas, colunas = np.flatnonzero(m.mean(axis=1) > 0.02), np.flatnonzero(m.mean(axis=0) > 0.02)
        if len(linhas) == 0 or len(colunas) == 0:
            caixas.append(None)
            continue
        caixas.append([float(colunas[0]), float(linhas[0]), float(colunas[-1] + 1), float(linhas[-1] + 1)])
    return caixas


class _CaixasProntas:
    """Faz o papel do detector do GEM-X (detect(img_bgr) → caixas, notas), quadro a quadro."""

    def __init__(self, caixas):
        self.caixas = caixas
        self.i = 0

    def detect(self, _img_bgr):
        np = _np()
        c = self.caixas[self.i] if self.i < len(self.caixas) else None
        self.i += 1
        if c is None:
            return np.zeros((0, 4), np.float32), np.zeros((0,), np.float32)
        return np.asarray([c], np.float32), np.asarray([0.95], np.float32)


def _ffmpeg_no_path(pasta):
    """O GEM-X chama "ffmpeg": usa o do sistema ou o que vem com o imageio-ffmpeg."""
    if shutil.which("ffmpeg"):
        return
    import imageio_ffmpeg

    exe = imageio_ffmpeg.get_ffmpeg_exe()
    nome = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    destino = os.path.join(pasta, nome)
    if not os.path.exists(destino):
        try:
            os.symlink(exe, destino)
        except OSError:
            shutil.copy2(exe, destino)
    os.environ["PATH"] = pasta + os.pathsep + os.environ.get("PATH", "")


# ------------------------------------------------------------------ GEM-X


def _pastas(repo):
    return os.path.join(repo, "weights"), os.path.join(repo, "assets", "soma")


def _configuracao(repo):
    import yaml  # vem com o omegaconf

    pesos, _ = _pastas(repo)
    candidatos = [os.path.join(repo, "configs", "body_video_native77.yaml"), os.path.join(repo, "docs", "configs", "body_video_native77.yaml"),
                  os.path.join(pesos, "body_video_native77.yaml")]
    arq = next((c for c in candidatos if os.path.isfile(c)), None)
    if arq is None:
        raise FileNotFoundError("não achei body_video_native77.yaml no GEM-X")
    with open(arq, encoding="utf-8") as f:
        cfg = yaml.safe_load(f)
    cfg["pose"]["checkpoint"] = os.path.join(pesos, "body_s240000.ckpt")
    cfg["observations"]["checkpoint"] = os.path.join(pesos, "vitpose.pth")
    cfg["motion"]["checkpoint"] = os.path.join(pesos, "motion_native77_e774_s292175.ckpt")
    cfg["motion"]["stats"] = os.path.join(pesos, "motion_stats_raw.npz")
    # o YOLOX do HumanArt não entra: as caixas vêm da subtração de fundo (ver capturar)
    cfg["detector"] = {"checkpoint": "nao-usado-pela-fornalha", "device": "cpu"}
    cfg.setdefault("camera", {})["mode"] = "static"
    return cfg


def _dispositivo(pedido):
    import torch

    if pedido in (None, "", "auto"):
        return "cuda" if torch.cuda.is_available() else "cpu"
    if pedido == "cuda" and not torch.cuda.is_available():
        raise RuntimeError("pediu a placa NVIDIA (cuda), mas o PyTorch não achou a placa")
    return pedido


def capturar(t):
    import numpy as np
    import torch

    repo = os.getcwd()
    pesos, soma = _pastas(repo)
    faltam = [a for a in ARQUIVOS_GEMX if not os.path.isfile(os.path.join(pesos, a))]
    faltam += [a for a in ARQUIVOS_SOMA if not os.path.isfile(os.path.join(soma, a))]
    if faltam:
        raise FileNotFoundError("faltam arquivos do modelo (reinstale pela janela): " + ", ".join(faltam))
    video = os.path.abspath(t["video"])
    if not os.path.isfile(video):
        raise FileNotFoundError(f"não achei o vídeo {video}")
    dispositivo = _dispositivo(t.get("dispositivo"))
    if dispositivo == "cpu":
        torch.set_num_threads(max(1, os.cpu_count() or 1))
    os.environ.setdefault("TORCH_ALLOW_TF32_CUBLAS_OVERRIDE", "0")
    tmp = t.get("pasta_temporaria") or tempfile.mkdtemp(prefix="fornalha-gemx-")
    os.makedirs(tmp, exist_ok=True)
    _ffmpeg_no_path(tmp)

    import gem.inference.body_video as bv
    from gem.common.detectors import tracks as gem_tracks
    from gem.inference.postprocess import postprocess_motion_result

    etapas = []
    t0 = time.time()

    def etapa(msg):
        etapas.append({"etapa": msg, "segundos": round(time.time() - t0, 1)})
        print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)

    fundo = None
    if t.get("fundo"):
        import cv2

        img = cv2.imread(t["fundo"])
        if img is None:
            raise ValueError(f"não consegui abrir a foto do fundo {t['fundo']}")
        fundo = img[..., ::-1]
    caixa_fixa = t.get("caixa")
    original = gem_tracks.detect_track
    achadas = {}

    def detect_track_fornalha(quadros, _detector, **opcoes):
        etapa("Achando a pessoa (subtração de fundo, sem o YOLOX não comercial)")
        if caixa_fixa:
            caixas = [list(map(float, caixa_fixa))] * len(quadros)
        else:
            f = fundo
            if f is not None and f.shape[:2] != quadros[0].shape[:2]:
                import cv2

                f = cv2.resize(f, (quadros[0].shape[1], quadros[0].shape[0]))
            caixas = caixas_por_fundo(quadros, f)
        achadas["com_pessoa"] = sum(1 for c in caixas if c is not None)
        achadas["quadros"] = len(caixas)
        alturas = sorted(c[3] - c[1] for c in caixas if c is not None)
        if not caixa_fixa and fundo is None and alturas and alturas[len(alturas) // 2] < 0.6 * alturas[-1]:
            # pessoa quase parada no lugar: o corpo entra na mediana dos quadros e só os braços e as pernas
            # aparecem na diferença (caixas pequenas demais)
            achadas["aviso"] = ("a pessoa quase não sai do lugar e a caixa achada pega só parte do corpo: mande a foto do "
                                "lugar vazio em fundo (ou a caixa) para uma captura melhor")
        if achadas["com_pessoa"] < max(2, 0.3 * len(caixas)):
            raise RuntimeError("não achei a pessoa no vídeo: a câmera precisa ficar parada e a pessoa se mexer "
                               "(ou mande a foto do lugar vazio em fundo, ou a caixa onde a pessoa está)")
        return original(quadros, _CaixasProntas(caixas), **opcoes)

    bv.detect_track = detect_track_fornalha
    bv.YOLOXONNX = lambda *a, **k: None
    cfg = _configuracao(repo)
    etapa(f"GEM-X no {dispositivo}")
    resultado = bv.run_body_video(video, cfg, device=dispositivo, start=float(t.get("inicio") or 0.0),
                                  duration=t.get("duracao"), progress=etapa)
    etapa("Contato e IK do GEM-X (SOMA)")
    resultado = postprocess_motion_result(resultado, soma_assets=soma, device=dispositivo)

    etapa("Esqueleto SOMA → BVH")
    from gem.common.soma import SomaFixedGs1BodyAdapter, SomaRuntimeConfig

    corpo = SomaFixedGs1BodyAdapter(SomaRuntimeConfig(data_root=soma, device=dispositivo, lod="xlo", mode="warp",
                                                      apply_correctives=False, enable_procedural_transforms=True,
                                                      procedural_reference="runtime"))
    g = {k: v.to(dispositivo) for k, v in resultado["pred_soma_params_global"].items()}
    with torch.inference_mode():
        posado = corpo(**g, return_joints_only=True)
        n_t = g["body_pose"].shape[1]
        zero = {"global_orient": torch.zeros_like(g["global_orient"][:, :1]), "body_pose": torch.zeros_like(g["body_pose"][:, :1]),
                "identity_coeffs": g["identity_coeffs"][:, :1] if g["identity_coeffs"].dim() == 3 else g["identity_coeffs"],
                "scale_params": g["scale_params"][:, :1] if g["scale_params"].dim() == 3 else g["scale_params"],
                "transl": torch.zeros_like(g["transl"][:, :1])}
        descanso = corpo(**zero, return_joints_only=True)
    runtime = corpo.runtime
    nomes = [str(n) for n in runtime._public_joint_names]
    pais = [int(p) for p in runtime.output_joint_parent_ids.cpu().tolist()]
    mundo = posado["transforms"].reshape(n_t, len(nomes), 4, 4).cpu().numpy()
    desc = descanso["transforms"].reshape(len(nomes), 4, 4).cpu().numpy()
    # a junta 0 é a raiz virtual (sempre identidade): o BVH começa no quadril
    nomes_b, pais_b = nomes[1:], [p - 1 if p > 0 else -1 for p in pais[1:]]
    texto = para_bvh(nomes_b, pais_b, desc[1:], mundo[:, 1:])
    saida = os.path.abspath(t["saida"])
    os.makedirs(os.path.dirname(saida), exist_ok=True)
    with open(saida, "w", encoding="utf-8") as f:
        f.write(texto)
    logits = resultado["static_conf_logits"][0].cpu().numpy()
    contatos = {"fps": FPS, "quadros": int(n_t), "fonte": "gem-x", "ordem_do_modelo": list(CONTATOS_GEMX),
                "intervalos": contatos_do_gemx(logits)}
    arq_contatos = os.path.splitext(saida)[0] + ".contatos.json"
    with open(arq_contatos, "w", encoding="utf-8") as f:
        json.dump(contatos, f, ensure_ascii=False)
    etapa("Pronto")
    diag = resultado.get("postprocessing") or {}
    return {
        "arquivos": {"bvh": saida, "contatos": arq_contatos},
        "estatisticas": {"quadros": int(n_t), "fps": FPS, "segundos_de_video": round(n_t / FPS, 2),
                         "quadros_com_pessoa": achadas.get("com_pessoa"), "dispositivo": dispositivo,
                         "segundos_por_quadro": round((time.time() - t0) / max(1, n_t), 2),
                         "aviso": achadas.get("aviso")},
        "etapas": etapas,
        "juntas": nomes_b,
        "contatos": contatos["intervalos"],
        "pos_processamento": {k: diag.get(k) for k in ("method", "version", "max_global_translation_change_m")},
        "modelo": "gem-x",
        "detector": "subtracao-de-fundo-fornalha",
    }


def verificar(t):
    import torch

    repo = os.getcwd()
    pesos, soma = _pastas(repo)
    import gem  # noqa: F401
    import soma as soma_x

    faltam = [a for a in ARQUIVOS_GEMX if not os.path.isfile(os.path.join(pesos, a))]
    faltam += [a for a in ARQUIVOS_SOMA if not os.path.isfile(os.path.join(soma, a))]
    return {"cuda": bool(torch.cuda.is_available()), "torch": torch.__version__, "soma_x": getattr(soma_x, "__version__", "?"),
            "faltam": faltam, "pronto": not faltam}


def tarefa(t):
    if t.get("tarefa") == "verificar":
        return verificar(t)
    return capturar(t)


# ------------------------------------------------------------------ autoteste (sem modelo)


def autoteste():
    """Esqueleto pequeno em pé (Y para cima e também Z para cima), andando e girando: o BVH escrito,
    lido de volta, tem de dar as mesmas posições de mundo."""
    np = _np()
    nomes = ["Hips", "Spine1", "Head", "LeftLeg", "LeftShin", "LeftFoot", "RightLeg", "RightShin", "RightFoot", "LeftArm", "LeftHand"]
    pais = [-1, 0, 1, 0, 3, 4, 0, 6, 7, 1, 9]
    pos0 = np.array([[0, 0.9, 0], [0, 1.2, 0], [0, 1.6, 0], [0.1, 0.9, 0], [0.1, 0.5, 0], [0.1, 0.08, 0], [-0.1, 0.9, 0], [-0.1, 0.5, 0],
                     [-0.1, 0.08, 0], [0.2, 1.4, 0], [0.6, 1.4, 0]], dtype=np.float64)
    rng = np.random.default_rng(3)

    def rot(eixo, a):
        eixo = np.asarray(eixo, float) / np.linalg.norm(eixo)
        k = np.array([[0, -eixo[2], eixo[1]], [eixo[2], 0, -eixo[0]], [-eixo[1], eixo[0], 0]])
        return np.eye(3) + np.sin(a) * k + (1 - np.cos(a)) * k @ k

    for nome_caso, troca in (("y", np.eye(3)), ("z", np.array([[1.0, 0, 0], [0, 0, -1], [0, 1, 0]]))):
        J, T = len(nomes), 20
        orient = [rot(rng.normal(size=3), rng.uniform(-2, 2)) for _ in range(J)]  # orientação de descanso qualquer
        desc = np.tile(np.eye(4), (J, 1, 1))
        for j in range(J):
            desc[j, :3, :3] = troca @ orient[j]
            desc[j, :3, 3] = troca @ pos0[j]
        mundo = np.zeros((T, J, 4, 4))
        for t in range(T):
            loc = [rot(rng.normal(size=3), 0.4 * math.sin(t * 0.3 + j)) for j in range(J)]
            g = [None] * J
            for j in range(J):
                p = pais[j]
                if p < 0:
                    g[j] = rot([0, 1, 0], 0.05 * t) @ loc[j]
                    mundo[t, j, :3, 3] = troca @ (pos0[j] + np.array([0.02 * t, 0.01 * math.sin(t), 0.03 * t]))
                else:
                    g[j] = g[p] @ loc[j]
                    mundo[t, j, :3, 3] = mundo[t, p, :3, 3] + troca @ (g[p] @ (pos0[j] - pos0[p]))
                mundo[t, j, :3, :3] = troca @ g[j] @ orient[j]
        texto = para_bvh(nomes, pais, desc, mundo)
        n2, p2, offs, dados = ler_bvh(texto)
        # o BVH escreve em profundidade (pai antes dos filhos): compara pelo nome
        ordem = [nomes.index(n) for n in n2]
        assert sorted(n2) == sorted(nomes) and all(p2[k] == (ordem.index(pais[j]) if pais[j] >= 0 else -1) for k, j in enumerate(ordem))
        pos = fk_do_bvh(n2, p2, offs, dados)[:, np.argsort(ordem)] / 100.0
        esperado = (mundo[:, :, :3, 3] @ eixo_para_cima(np.array([0, 1.0, 0]) @ troca.T).T)
        erro = float(np.abs(pos - esperado).max())
        assert erro < 1e-3, f"caso {nome_caso}: erro de {erro:.5f} m"
        # o pé fica embaixo e a cabeça em cima (Y para cima)
        assert pos[0, nomes.index("Head"), 1] > pos[0, nomes.index("LeftFoot"), 1] + 1.0
        print(f"autoteste {nome_caso}: ok (erro {erro * 1000:.3f} mm)")
    c = contatos_do_gemx(np.array([[1, -1, -1, -1, -1, -1]] * 5 + [[-1, 1, 1, -1, -1, 1]] * 4 + [[-1] * 6] * 2))
    assert c == {"pe_e": [[0, 8]], "pe_d": [[5, 8]], "mao_e": [], "mao_d": [[5, 8]]}, c
    print("autoteste contatos: ok")


if __name__ == "__main__":
    if "--autoteste" in sys.argv:
        autoteste()
    else:
        import fw_comum as fw

        fw.executar(tarefa)
