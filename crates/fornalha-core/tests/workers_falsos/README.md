# Workers de mentira (só para os testes)

Imitam a interface dos modelos de placa para o teste de ponta a ponta rodar sem
placa NVIDIA: o worker de verdade da Fornalha (`workers/*.py`) chama estes no
lugar do TRELLIS.2, do HY-Motion e do UniRig. O que eles devolvem tem o mesmo
formato dos modelos de verdade, com geometria e movimento simples.

`gemx/` imita o GEM-X + SOMA-X (captura por vídeo): um pacote `gem` com a mesma
interface (`gem.inference.body_video.run_body_video`, o rastreador e o corpo SOMA)
e um PyTorch de mentira em numpy. O movimento é o andar por IK do teste da correção
de contato, com nomes do SOMA e orientação de descanso qualquer em cada junta.
