# GEM-X de mentira, com a mesma interface do gem.inference.body_video de verdade: acha a pessoa pelo
# detector + rastreador (que a Fornalha troca pela subtração de fundo) e devolve os parâmetros SOMA.
import numpy as np
import torch

from gem import falso_andar
from gem.common.detectors import YOLOXONNX, detect_track  # noqa: F401  (a Fornalha troca os dois)


def _quadros(n, h=96, w=64):
    """Vídeo de mentira: fundo cinza e uma pessoa (retângulo escuro) andando de lado."""
    saida = []
    for i in range(n):
        q = np.full((h, w, 3), 128, np.uint8)
        x = 4 + int((w - 22) * i / max(1, n - 1))
        q[20:84, x:x + 14] = 30
        saida.append(q)
    return saida


def run_body_video(input_path, config, *, device="cpu", start=0.0, duration=None, progress=None):
    assert config["camera"]["mode"] == "static", config["camera"]
    n = falso_andar.QUADROS
    quadros = _quadros(n)
    if progress:
        progress("Detecting and tracking the primary person")
    trilha = detect_track(quadros, YOLOXONNX(config["detector"]["checkpoint"], device=config["detector"]["device"]))
    vistas = int(np.sum(trilha.observed_primary))
    caixas = trilha.boxes_xyxy
    # a caixa segue a pessoa (anda para a direita)
    assert caixas[-1][0] > caixas[0][0] + 10, caixas[[0, -1]]
    params = {
        "global_orient": torch.tensor(np.full((1, n, 3), 0.1)),
        "body_pose": torch.tensor(np.full((1, n, 76, 3), 0.1)),
        "identity_coeffs": torch.tensor(np.zeros((1, 128))),
        "scale_params": torch.tensor(np.ones((1, 57))),
        "transl": torch.tensor(np.zeros((1, n, 3))),
    }
    return {"format": "gem_body_video_predictions_v1", "pred_soma_params_global": params, "pred_soma_params_incam": params,
            "static_conf_logits": torch.tensor(falso_andar.contatos(n)[None]), "length": torch.tensor([n]),
            "tracking": {"quadros_vistos": vistas}}
