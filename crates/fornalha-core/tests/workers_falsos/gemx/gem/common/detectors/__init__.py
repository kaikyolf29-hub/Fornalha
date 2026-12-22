# Detectores de mentira: o YOLOX aqui falha se for usado (a Fornalha não pode depender dele).
from .tracks import detect_track  # noqa: F401


class YOLOXONNX:
    def __init__(self, *_a, **_k):
        raise RuntimeError("o YOLOX do HumanArt (não comercial) não pode ser usado pela Fornalha")
