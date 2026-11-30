# Movimento de mentira no esqueleto SOMA: o mesmo andar por IK do teste da correção de contato
# (tests/forja.rs, bvh_andar_escorregando com o pé parado), com nomes do SOMA e uma orientação de
# descanso qualquer em cada junta (o worker da Fornalha tem de tirar isso na conversão para BVH).
import math

import numpy as np

# nome, pai, deslocamento até o pai (cm, Y para cima, olhando para +Z)
JUNTAS = [
    ("Hips", None, (0, 94, 0)), ("Spine1", "Hips", (0, 6, 0)), ("Spine2", "Spine1", (0, 10, 0)), ("Chest", "Spine2", (0, 12, 0)),
    ("Neck1", "Chest", (0, 20, 0)), ("Head", "Neck1", (0, 10, 0)),
]
for _lado, _x in (("Left", 1.0), ("Right", -1.0)):
    JUNTAS += [(f"{_lado}Shoulder", "Chest", (_x * 3, 18, 0)), (f"{_lado}Arm", f"{_lado}Shoulder", (_x * 15, 0, 0)),
               (f"{_lado}ForeArm", f"{_lado}Arm", (_x * 27, 0, 0)), (f"{_lado}Hand", f"{_lado}ForeArm", (_x * 25, 0, 0))]
for _lado, _x in (("Left", 1.0), ("Right", -1.0)):
    JUNTAS += [(f"{_lado}Leg", "Hips", (_x * 9, -2, 0)), (f"{_lado}Shin", f"{_lado}Leg", (0, -43, 0)),
               (f"{_lado}Foot", f"{_lado}Shin", (0, -42, 0)), (f"{_lado}ToeBase", f"{_lado}Foot", (0, -4, 12))]
NOMES = ["Root"] + [j[0] for j in JUNTAS]
PAIS = [-1] + [0 if p is None else NOMES.index(p) for _, p, _ in JUNTAS]
QUADROS = 120


def _rx(graus):
    a = math.radians(graus)
    return np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])


def _orientacao(j):
    """Orientação de descanso arbitrária (fixa) da junta j, como a do rig SOMA de verdade."""
    a, b = 0.7 * j, 1.3 * j + 0.4
    rz = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    ry = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    return rz @ ry


def _locais(q):
    """Rotação local (eixo X, graus) de cada junta e a posição do quadril (cm) no quadro q."""
    ciclo, v, altura, l1, l2 = 40.0, 80.0, 84.0, 43.0, 42.0
    quadril_z = v * q / 30.0
    rot = {}
    for lado, fase0 in (("Left", 0.0), ("Right", 20.0)):
        c = (q + fase0) % ciclo
        passo = math.floor((q + fase0) / ciclo)
        plantado = v * (passo * ciclo + 12.0 - fase0) / 30.0
        if c < 24.0:
            pz, py = plantado, 7.0
        else:
            s = (c - 24.0) / 16.0
            pz, py = plantado + v * ciclo / 30.0 * s, 7.0 + 10.0 * math.sin(math.pi * s)
        hz, hy = quadril_z, altura - 2.0
        dz, dy = pz - hz, py - hy
        d = min(math.hypot(dz, dy), l1 + l2 - 0.1)
        theta = math.atan2(-dz, -dy)
        alfa = math.acos(max(-1.0, min(1.0, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
        t1 = theta - alfa
        kz, ky = hz - l1 * math.sin(t1), hy - l1 * math.cos(t1)
        t2 = math.atan2(-(pz - kz), -(py - ky))
        rot[f"{lado}Leg"] = math.degrees(t1)
        rot[f"{lado}Shin"] = math.degrees(t2 - t1)
        rot[f"{lado}Foot"] = -math.degrees(t2)
    return rot, np.array([0.0, altura, quadril_z])


def transformacoes(n_quadros):
    """(n, J, 4, 4) em metros, com a raiz virtual na junta 0; n = 1 é a pose de descanso."""
    J = len(NOMES)
    saida = np.tile(np.eye(4), (n_quadros, J, 1, 1))
    for q in range(n_quadros):
        descanso = n_quadros == 1
        rot, quadril = ({}, None) if descanso else _locais(q)
        glob = [np.eye(3)] * J
        for j in range(1, J):
            nome, pai, off = JUNTAS[j - 1]
            r = _rx(rot.get(nome, 0.0))
            p = PAIS[j]
            if pai is None:
                glob[j] = r
                pos = np.array(off, float) if descanso else quadril
            else:
                glob[j] = glob[p] @ r
                pos = saida[q, p, :3, 3] * 100.0 + glob[p] @ np.array(off, float)
            saida[q, j, :3, 3] = pos / 100.0
        for j in range(1, J):
            saida[q, j, :3, :3] = glob[j] @ _orientacao(j)
    return saida


def contatos(n_quadros):
    """Logits de contato como os do GEM-X (tornozelo e ponta de cada pé, punhos): pé baixo e parado."""
    t = transformacoes(n_quadros)
    lg = np.full((n_quadros, 6), -4.0)
    for k, nome in ((0, "LeftFoot"), (2, "RightFoot")):
        j = NOMES.index(nome)
        y = t[:, j, 1, 3]
        vel = np.r_[0, np.linalg.norm(np.diff(t[:, j, [0, 2], 3], axis=0), axis=1)] * 30
        parado = (y < 0.12) & (vel < 0.25)
        lg[parado, k] = 4.0
        lg[parado, k + 1] = 4.0
    return lg
