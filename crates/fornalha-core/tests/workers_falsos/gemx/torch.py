# PyTorch de mentira (só para o teste do GEM-X falso): o pouco que o worker da Fornalha usa, em numpy.
import contextlib

import numpy as np

__version__ = "0.0-falso"


class Tensor:
    def __init__(self, a):
        self.a = np.asarray(a)

    @property
    def shape(self):
        return self.a.shape

    def dim(self):
        return self.a.ndim

    def to(self, *_a, **_k):
        return self

    def cpu(self):
        return self

    def detach(self):
        return self

    def numpy(self):
        return self.a

    def tolist(self):
        return self.a.tolist()

    def reshape(self, *forma):
        return Tensor(self.a.reshape(*forma))

    def __getitem__(self, i):
        return Tensor(self.a[i])


def tensor(a):
    return Tensor(a)


def zeros_like(t):
    return Tensor(np.zeros_like(t.a))


def set_num_threads(_n):
    pass


@contextlib.contextmanager
def inference_mode():
    yield


class cuda:  # noqa: N801
    @staticmethod
    def is_available():
        return False
