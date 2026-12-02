# Fornalha: correção de contato (pé e mão no chão por intervalo) com o Kimodo MotionCorrection da NVIDIA.
# O Kimodo (C++, Apache-2.0) roda dentro da Fornalha, no Rust (src/contato.rs). Aqui o Blender:
# - lê cada animação no formato que ele entende (contato_ler): para cada quadro, a rotação de cada osso em
#   relação ao descanso e a posição no mundo, com Y para cima e o personagem olhando para +Z no descanso;
#   os intervalos de contato do pé (achados sozinhos pelo pé baixo e parado, ou pedidos) e a pose alvo
#   dos pinos (mão no chão, pé num degrau), já resolvida por IK de dois ossos;
# - grava a correção que volta (contato_gravar), só nos ossos que mudaram, e confere com a régua.
# A primeira leitura guarda a animação como estava ("original"): corrigir de novo parte dela.
import json
import os

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

import fc_conferir
import fc_corrigir

# Blender (Z para cima, olhando para -Y) → Kimodo (Y para cima, olhando para +Z)
C3 = Matrix(((1.0, 0.0, 0.0), (0.0, 0.0, 1.0), (0.0, -1.0, 0.0)))
C3I = C3.transposed()
FOLGA_DA_MAO = 0.04  # altura do pulso com a palma no chão (m)


def _lado(nome):
    n = nome.lower()
    if n.endswith(("_l", ".l")) or "left" in n:
        return "e"
    if n.endswith(("_r", ".r")) or "right" in n:
        return "d"
    return None


def _ancestrais(b):
    out = []
    while b is not None:
        out.append(b)
        b = b.parent
    return out


def esqueleto(arm):
    """Quadril (o osso comum aos dois pés), juntas do quadril para baixo (pai antes do filho), mãos e pés."""
    pes, maos = {}, {}
    for b in arm.data.bones:
        lado = _lado(b.name)
        if lado and fc_conferir.PES_HUMANOS.match(b.name):
            pes[lado] = b
        elif lado and fc_conferir.MAOS.match(b.name):
            maos[lado] = b
    falta = [x for x, d in (("pé esquerdo", pes.get("e")), ("pé direito", pes.get("d")), ("mão esquerda", maos.get("e")),
                            ("mão direita", maos.get("d"))) if d is None]
    if falta:
        raise ValueError("a correção de contato precisa de esqueleto humano (dois pés e duas mãos); faltou: " + ", ".join(falta))
    de_e = _ancestrais(pes["e"])
    de_d = {b.name for b in _ancestrais(pes["d"])}
    quadril = next((b for b in de_e if b.name in de_d), None)
    if quadril is None:
        raise ValueError("os dois pés não têm um osso em comum (quadril)")
    for m in maos.values():
        if quadril.name not in {b.name for b in _ancestrais(m)}:
            raise ValueError(f"a mão {m.name} não fica debaixo do quadril {quadril.name}")
    juntas = []

    def andar(b, pai):
        i = len(juntas)
        juntas.append((b.name, pai))
        for f in b.children:
            andar(f, i)

    andar(quadril, -1)
    idx = {n: i for i, (n, _) in enumerate(juntas)}
    for m in list(maos.values()) + list(pes.values()):
        if m.parent is None or m.parent.parent is None:
            raise ValueError(f"{m.name} precisa de dois ossos acima (braço e antebraço, coxa e canela)")
    return {
        "quadril": quadril.name,
        "juntas": juntas,
        "idx": idx,
        "indices": {"mao_e": idx[maos["e"].name], "mao_d": idx[maos["d"].name], "pe_e": idx[pes["e"].name], "pe_d": idx[pes["d"].name]},
        "pes": {"e": pes["e"].name, "d": pes["d"].name},
        "maos": {"e": maos["e"].name, "d": maos["d"].name},
    }


def _descanso(arm, esq):
    mw = arm.matrix_world
    rot, pos = {}, {}
    for n, _ in esq["juntas"]:
        b = arm.data.bones[n]
        M = mw @ b.matrix_local
        rot[n] = (C3 @ M.to_3x3().normalized()).to_quaternion()
        pos[n] = C3 @ M.to_translation()
    return rot, pos


def _globais(arm, P, esq, rest_rot):
    """A pose do quadro (P já lido) no formato do Kimodo: [w, x, y, z, px, py, pz] por junta."""
    mw = arm.matrix_world
    out = []
    for n, _ in esq["juntas"]:
        W = mw @ P.M[n]
        R = (C3 @ W.to_3x3().normalized()).to_quaternion()
        F = R @ rest_rot[n].inverted()
        p = C3 @ W.to_translation()
        out.append([round(F.w, 6), round(F.x, 6), round(F.y, 6), round(F.z, 6), round(p.x, 6), round(p.y, 6), round(p.z, 6)])
    return out


def ler_quadros(arm, acao, esq, rest_rot):
    fc_corrigir._usar(arm, acao)
    cena = bpy.context.scene
    P = fc_corrigir.Poses(arm)
    qs = fc_corrigir._quadros(acao)
    globais = []
    for q in qs:
        cena.frame_set(q)
        P.ler()
        globais.append(_globais(arm, P, esq, rest_rot))
    return qs, globais


def escrever(arm, acao, esq, rest_rot, qs, globais, nomes):
    """Grava as poses (formato do Kimodo) nos ossos pedidos, quadro a quadro."""
    if not nomes:
        return 0
    fc_corrigir._usar(arm, acao)
    cena = bpy.context.scene
    mw = arm.matrix_world
    mwi = mw.inverted()
    escala = mw.to_scale()
    P = fc_corrigir.Poses(arm)
    ordem = [pb.name for pb in P.ordem if pb.name in set(nomes) and pb.name in esq["idx"]]
    quadril = esq["quadril"]
    mods = [m for o in bpy.data.objects if o.type == "MESH" for m in o.modifiers if m.type == "ARMATURE"]
    estados = [m.show_viewport for m in mods]
    for m in mods:
        m.show_viewport = False
    try:
        for i, q in enumerate(qs):
            cena.frame_set(q)
            P.ler()
            for n in ordem:
                g = globais[i][esq["idx"][n]]
                F = Quaternion((g[0], g[1], g[2], g[3]))
                R = C3I @ (F @ rest_rot[n]).to_matrix()
                pos = C3I @ Vector((g[4], g[5], g[6]))
                W = Matrix.LocRotScale(pos, R.to_quaternion(), escala)
                P.por_mundo(n, mwi @ W)
                P.recalcular()
            rot = [n for n in ordem if n != quadril]
            if rot:
                P.gravar(rot, q)
            if quadril in ordem:
                P.gravar([quadril], q, local=True)
    finally:
        for m, e in zip(mods, estados):
            m.show_viewport = e
    return len(ordem)


def _iguais(a, b, graus=0.5, metros=0.005):
    """Duas listas de poses (por quadro, por junta) iguais dentro da tolerância."""
    if len(a) != len(b) or any(len(x) != len(y) for x, y in zip(a, b)):
        return False
    A, B = np.array(a, dtype=np.float64), np.array(b, dtype=np.float64)
    dot = np.abs(np.sum(A[..., :4] * B[..., :4], axis=-1)).clip(0, 1)
    ang = np.degrees(2 * np.arccos(dot))
    dist = np.linalg.norm(A[..., 4:] - B[..., 4:], axis=-1)
    return bool(ang.max() < graus and dist.max() < metros)


def _nome_arquivo(nome):
    return "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in nome) or "animacao"


def _altura_do_chao(chao, ini, fim):
    """Altura do chão no meio do intervalo: níveis por quadro ou plano (None = chão do personagem)."""
    if not chao:
        return None
    if chao.get("tipo") == "niveis":
        meio = (ini + fim) / 2
        for n in chao.get("niveis") or []:
            if n["inicio"] <= meio <= n["fim"]:
                return float(n["altura"])
        return None
    a = chao.get("altura")
    return float(a) if a is not None and abs(float(a)) > 1e-6 else None


def _fases_dos_pes(arm, esq, qs, conf):
    """Fases de apoio de cada pé (fc_conferir.apoios) e o contato do tornozelo e da ponta por quadro."""
    mw = arm.matrix_world
    cena = bpy.context.scene
    P = fc_corrigir.Poses(arm)
    seq = {lado: [] for lado in ("e", "d")}
    for q in qs:
        cena.frame_set(q)
        P.ler()
        for lado in ("e", "d"):
            n = esq["pes"][lado]
            M = P.M[n]
            comp = arm.data.bones[n].length
            h = mw @ M.to_translation()
            t = mw @ (M @ Vector((0, comp, 0)))
            seq[lado].append((np.array(h), np.array(t)))
    vel, fases_de = fc_conferir.apoios(seq, conf.frente, conf.H)
    tol = max(0.03, 0.02 * conf.H)
    out = {}
    for lado in ("e", "d"):
        fases = fases_de.get(lado, (None, []))[1] if lado in fases_de else []
        zs_h = np.array([h[2] for h, _ in seq[lado]])
        zs_t = np.array([t[2] for _, t in seq[lado]])
        ref_h, ref_t = float(np.percentile(zs_h, 5)), float(np.percentile(zs_t, 5))
        out[lado] = {"fases": [(int(a), int(b)) for a, b in fases], "baixo_h": zs_h < ref_h + tol, "baixo_t": zs_t < ref_t + tol}
    return vel, out


def _pinos(arm, esq, qs, pinos, rest_rot):
    """Pose alvo dos quadros com pino: a ponta (mão ou pé) parada no ponto do meio do intervalo, com o giro
    do meio, pela IK de dois ossos de fc_corrigir. pinos: [(membro, a, b, altura_do_chao | None, no_chao)]."""
    if not pinos:
        return {}
    mw = arm.matrix_world
    cena = bpy.context.scene
    P = fc_corrigir.Poses(arm)
    pedidos = {}
    for membro, a, b, altura, no_chao in pinos:
        lado = membro[-1]
        ponta = esq["maos" if membro.startswith("mao") else "pes"][lado]
        baixo = arm.data.bones[ponta].parent
        cima = baixo.parent
        meio = (a + b) // 2
        cena.frame_set(qs[meio])
        P.ler()
        M = P.M[ponta]
        alvo = (mw @ M).to_translation()
        if membro.startswith("pe"):
            if altura is not None:
                # tornozelo na altura do descanso acima do chão pedido
                alvo.z = altura + (mw @ arm.data.bones[ponta].head_local).z
        elif no_chao:
            alvo.z = (altura or 0.0) + FOLGA_DA_MAO
        giro = M.to_3x3().normalized()
        for i in range(a, b + 1):
            pedidos.setdefault(i, []).append((cima.name, baixo.name, ponta, alvo.copy(), giro.copy()))
    alvos = {}
    for i, lista in sorted(pedidos.items()):
        cena.frame_set(qs[i])
        P.ler()
        for cima, baixo, ponta, alvo, giro in lista:
            fc_corrigir._ik_dois_ossos(P, mw, cima, baixo, ponta, alvo)
            novo = giro.to_4x4()
            novo.translation = P.M[ponta].to_translation()
            P.por_mundo(ponta, novo)
            P.recalcular()
        alvos[str(i)] = _globais(arm, P, esq, rest_rot)
    return alvos


def ler(arm, acao, esq, conf, t, pasta):
    """Pedido do Kimodo para uma animação (grava `<pasta>/<animação>.pedido.json`)."""
    rest_rot, rest_pos = _descanso(arm, esq)
    nome_arq = _nome_arquivo(acao.name)
    arq_original = os.path.join(pasta, nome_arq + ".original.json")
    arq_corrigido = os.path.join(pasta, nome_arq + ".corrigido.json")
    qs, globais = ler_quadros(arm, acao, esq, rest_rot)
    nomes = [n for n, _ in esq["juntas"]]
    da_original = False
    original = None
    if os.path.isfile(arq_original):
        with open(arq_original, encoding="utf-8") as f:
            original = json.load(f)
    corrigido = None
    if os.path.isfile(arq_corrigido):
        with open(arq_corrigido, encoding="utf-8") as f:
            corrigido = json.load(f)
    # a animação de agora é a que a Fornalha gravou da última vez? então a original guardada vale
    nossa = (
        original is not None and corrigido is not None and original.get("juntas") == nomes and corrigido.get("juntas") == nomes
        and original.get("quadros") == qs and _iguais(globais, corrigido.get("gravado") or corrigido["globais"])
    )
    if nossa and t.get("usar_original", True):
        escrever(arm, acao, esq, rest_rot, qs, original["globais"], corrigido.get("mudaram") or nomes)
        qs, globais = ler_quadros(arm, acao, esq, rest_rot)
        da_original = True
    elif not nossa:
        with open(arq_original, "w", encoding="utf-8") as f:
            json.dump({"nome": acao.name, "juntas": nomes, "quadros": qs, "globais": globais}, f)
    n = len(qs)
    vel, pes = _fases_dos_pes(arm, esq, qs, conf)
    contatos = np.zeros((n, 4), dtype=np.float32)
    mascaras = {m: np.zeros(n, dtype=np.float32) for m in ("mao_e", "mao_d", "pe_e", "pe_d")}
    pedidos = t.get("contatos") or []
    chao = t.get("chao")
    q0 = qs[0]
    intervalos = {m: [] for m in ("pe_e", "pe_d", "mao_e", "mao_d")}
    pinos = []
    for lado, canal in (("e", 0), ("d", 2)):
        membro = "pe_" + lado
        meus = [c for c in pedidos if c.get("membro") == membro]
        if meus:
            fases = [(max(0, int(c["inicio"]) - q0), min(n - 1, int(c["fim"]) - q0), c) for c in meus]
        else:
            fases = [(a, b, None) for a, b in pes[lado]["fases"]]
        for a, b, c in fases:
            if b < a:
                continue
            altura = c.get("altura") if c else None
            if altura is None:
                altura = _altura_do_chao(chao, a + q0, b + q0)
            intervalos[membro].append([a + q0, b + q0, altura, "pedido" if c else "achado"])
            if altura is not None:
                mascaras[membro][a:b + 1] = 1.0
                pinos.append((membro, a, b, float(altura), True))
            else:
                for i in range(a, b + 1):
                    h, ponta = bool(pes[lado]["baixo_h"][i]), bool(pes[lado]["baixo_t"][i])
                    if c is not None or not (h or ponta):
                        h = ponta = True
                    contatos[i, canal] = 1.0 if h else 0.0
                    contatos[i, canal + 1] = 1.0 if ponta else 0.0
    for c in pedidos:
        membro = c.get("membro")
        if membro not in ("mao_e", "mao_d"):
            continue
        a, b = max(0, int(c["inicio"]) - q0), min(n - 1, int(c["fim"]) - q0)
        if b < a:
            continue
        no_chao = c.get("no_chao", True)
        altura = c.get("altura")
        if altura is None and no_chao:
            altura = _altura_do_chao(chao, a + q0, b + q0)
        mascaras[membro][a:b + 1] = 1.0
        pinos.append((membro, a, b, None if altura is None else float(altura), bool(no_chao)))
        intervalos[membro].append([a + q0, b + q0, altura if no_chao else None, "pedido"])
    alvos = _pinos(arm, esq, qs, pinos, rest_rot)
    deriva = None
    if vel is not None and float(np.linalg.norm(vel)) > 0.25:
        # ciclo no lugar: o chão anda (vel, no plano do Blender); o Kimodo trava o pé no chão que anda
        v = C3 @ Vector((float(vel[0]), float(vel[1]), 0.0))
        deriva = [round(-v.x, 4), round(-v.z, 4)]
    juntas = [{"nome": nm, "pai": pai, "descanso": [round(x, 6) for x in rest_pos[nm]]} for nm, pai in esq["juntas"]]
    pedido = {"nome": acao.name, "juntas": juntas, "globais": globais, "alvos": alvos, "contatos": contatos.tolist(),
              "mascaras": {k: v.tolist() for k, v in mascaras.items()}, "indices": esq["indices"], "deriva": deriva, "fps": fc_conferir.FPS}
    arq = os.path.join(pasta, nome_arq + ".pedido.json")
    with open(arq, "w", encoding="utf-8") as f:
        json.dump(pedido, f)
    return {"nome": acao.name, "pedido": arq, "corrigido": arq_corrigido, "quadros": [qs[0], qs[-1]], "intervalos": intervalos, "deriva": deriva,
            "da_original": da_original}


def gravar(arm, acao, esq, arq_corrigido):
    with open(arq_corrigido, encoding="utf-8") as f:
        c = json.load(f)
    nomes = [n for n, _ in esq["juntas"]]
    if c.get("juntas") != nomes:
        raise ValueError(f"a correção de {acao.name} é de outro esqueleto")
    rest_rot, _ = _descanso(arm, esq)
    qs = fc_corrigir._quadros(acao)
    if len(qs) != len(c["globais"]):
        raise ValueError(f"a correção de {acao.name} tem {len(c['globais'])} quadros; a animação tem {len(qs)}")
    return escrever(arm, acao, esq, rest_rot, qs, c["globais"], c.get("mudaram") or [])


def guardar_gravado(arm, acao, esq, arq_corrigido):
    """Guarda a animação como ficou de verdade (depois do Kimodo e das outras correções da régua): é com isto
    que a próxima leitura reconhece a animação da Fornalha e parte da captura original guardada."""
    with open(arq_corrigido, encoding="utf-8") as f:
        c = json.load(f)
    rest_rot, _ = _descanso(arm, esq)
    _, c["gravado"] = ler_quadros(arm, acao, esq, rest_rot)
    with open(arq_corrigido, "w", encoding="utf-8") as f:
        json.dump(c, f)
