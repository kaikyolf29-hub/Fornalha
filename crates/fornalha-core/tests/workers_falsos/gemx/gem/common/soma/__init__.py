# Corpo SOMA de mentira (com a interface do SomaFixedGs1BodyAdapter do GEM-X).
from dataclasses import dataclass

import numpy as np
import torch

from gem import falso_andar


@dataclass
class SomaRuntimeConfig:
    data_root: str = ""
    device: str = "cpu"
    lod: str = "xlo"
    mode: str = "warp"
    apply_correctives: bool = False
    enable_procedural_transforms: bool = True
    procedural_reference: str = "runtime"


class _Runtime:
    def __init__(self):
        self._public_joint_names = np.array(falso_andar.NOMES)
        # como no SOMA: pai de cada junta pública, com a raiz virtual na 0
        self.output_joint_parent_ids = torch.tensor(falso_andar.PAIS)


class SomaFixedGs1BodyAdapter:
    def __init__(self, runtime_config=None):
        self.runtime = _Runtime()

    def __call__(self, *, global_orient, body_pose, identity_coeffs, scale_params, transl=None, return_joints_only=False, **_k):
        n = global_orient.shape[1]
        descanso = n == 1 and not np.any(body_pose.numpy())
        t = falso_andar.transformacoes(1 if descanso else n)
        return {"transforms": torch.tensor(t[None]), "joints": torch.tensor(t[None, :, 1:, :3, 3]), "vertices": None}
