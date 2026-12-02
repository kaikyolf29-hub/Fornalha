# Pós-processamento de mentira (o de verdade corrige contato e IK no SOMA).
def postprocess_motion_result(result, *, soma_assets, device="cpu", processor=None):
    return {**result, "postprocessing": {"method": "falso", "version": "falso", "max_global_translation_change_m": 0.0}}
