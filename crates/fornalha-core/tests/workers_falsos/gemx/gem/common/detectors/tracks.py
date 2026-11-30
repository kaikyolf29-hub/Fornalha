# Rastreador de mentira, com a interface do GEM-X: detector.detect(img_bgr) → (caixas, notas) por quadro.
from dataclasses import dataclass

import numpy as np


@dataclass
class TrackResult:
    boxes_xyxy: np.ndarray
    observed_primary: np.ndarray


def detect_track(frames_rgb, detector, *, bbox_enlarge=1.2, tracker_options=None):
    caixas, vistas = [], []
    for frame in frames_rgb:
        b, _s = detector.detect(frame[..., ::-1].copy())
        b = np.asarray(b, np.float32).reshape(-1, 4)
        vistas.append(len(b) > 0)
        caixas.append(b[0] if len(b) else np.zeros(4, np.float32))
    if not any(vistas):
        raise ValueError("No person track was detected in the decoded video")
    return TrackResult(np.stack(caixas), np.asarray(vistas))
