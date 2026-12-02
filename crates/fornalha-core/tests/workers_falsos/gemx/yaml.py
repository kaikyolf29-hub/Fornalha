# PyYAML de mentira (teste): devolve a configuração do GEM-X que o worker espera.
def safe_load(_f):
    return {"pose": {"checkpoint": "", "release": "body"}, "observations": {"checkpoint": "", "release_id": "falso"},
            "detector": {"checkpoint": "", "device": "cpu"}, "motion": {"checkpoint": "", "stats": ""}, "camera": {"mode": "background"}}
