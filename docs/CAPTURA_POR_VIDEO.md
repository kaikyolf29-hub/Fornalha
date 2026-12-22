# Captura de movimento por vídeo: estudo de viabilidade (30/11/2026)

> Pedido do criador: olhar o **RGB MoCap** (github.com/toyxyz/toyxyz_RGBMocap) e ver se dá para trazer a ideia
> para o estúdio de movimento da Fornalha, como **próxima atualização**. As licenças abaixo foram lidas nas páginas
> de cada modelo em 30/11/2026 e conferidas de novo na implementação (issue #4). **O que foi feito e como usar está
> no fim, em "Como ficou (issue #4)".**

## O que o RGB MoCap faz
- App de Windows (Python + PySide6) que transforma **vídeo comum em animação 3D editável**: uma pessoa, várias
  pessoas, várias câmeras, e mãos em primeira pessoa. Exporta FBX e BVH, manda ao vivo para o Unreal (MetaHuman)
  e para o Blender, e reaproveita o movimento em personagens Mixamo, VRM e PMX.
- **Correção do movimento depois da captura**: linha do tempo com o contato de pé e mão com o chão (trava o pé),
  chão plano ou em níveis, ajuste da câmera, suavização. A correção roda sobre o resultado guardado, sem rodar o
  modelo de novo.
- **Precisa de placa NVIDIA (CUDA)** no caminho principal. Não há modo só no processador documentado; Linux e
  Mac estão em ramos experimentais. Os números do autor são de uma RTX 5090 (3,5 a 6 GB de memória de vídeo por
  modelo) e o conjunto completo ocupa ~78 GB em disco.

## A licença: o código é MIT, a maior parte dos modelos não é comercial
O MIT do RGB MoCap vale **só para o código e a documentação dele**. O próprio LICENSE diz que não muda a licença
dos modelos, pesos e corpos registrados. Pela regra da Fornalha (nenhum modelo sem licença comercial num
projeto comercial):

| Peça | Licença (página do modelo) | Na Fornalha |
|---|---|---|
| SMPL-X, SMPL-H, MANO (corpos do Max Planck) | só pesquisa não comercial; proibido repassar os arquivos | **não entra** |
| ExMR, GVHMR, PromptHMR, MAMMA | pesquisa / não comercial | **não entra** |
| FlowHMR (pesos) | FlowHMR Model Weights License, não comercial | **não entra** |
| VGGT-Omega (câmera em movimento) | FAIR noncommercial research | **não entra** |
| ViDiHand2 (mãos em 1ª pessoa) | sem licença na página | **não entra** até ter licença clara |
| **GEM-X** (NVIDIA) | código Apache-2.0; pesos **NVIDIA Open Model License**, "pronto para uso comercial" | **candidato** |
| **SOMA-X** (corpo usado pelo GEM-X) | Apache-2.0, "pronto para uso comercial" | **candidato** |
| EgoHand-v1 (mãos do GEM-X) | OpenMDW 1.1, uso comercial; feito a partir do SAM 3D Body e do DINOv3, que têm termos próprios | conferir os termos de base |
| Detector de pessoa do GEM-X (YOLOX HumanArt, OpenMMLab) | não conferido | conferir |
| **Kimodo MotionCorrection** (NVIDIA, a correção de contato) | Apache-2.0 (C++ com ligação para Python, roda no processador) | **candidato** |

A NVIDIA Open Model License pede, ao redistribuir os pesos, um arquivo "Notice" com a frase "Licensed by NVIDIA
Corporation under the NVIDIA Open Model License" e uma cópia da licença para quem recebe. Ler o texto inteiro
antes de pôr no instalador.

## O que a Fornalha já tem e onde isso encaixa
- O `import_motion` já aceita **BVH, FBX e glb** com a fonte `propria`. O movimento passa pelo
  reaproveitamento no esqueleto do personagem e pela **régua do movimento** (braço torcido, pé escorregando,
  tremedeira, regras do corpo), como as capturas CMU, ACCAD e 100STYLE.
- Então **hoje já dá** para pegar um BVH feito em outro programa e trazer. **Cuidado:** um BVH feito com os
  modelos não comerciais (SMPL e companhia) não deve entrar como `propria` num jogo à venda. A licença da saída
  desses modelos não foi resolvida, e a régua de licenças da Fornalha não sabe de onde o arquivo veio.

## Proposta para a próxima atualização (em ordem)
1. **Nova fonte `video`** no banco de movimento, com recibo dizendo o modelo usado. Assim a régua de licenças
   bloqueia o que não for comercial num projeto comercial e libera para estudo.
2. **Captura por vídeo com o GEM-X + SOMA-X** (o único caminho comercial achado), em um "trabalhador" separado
   como o ComfyUI: a pessoa manda um vídeo de câmera parada com uma pessoa; sai o movimento no esqueleto SOMA de
   77 juntas. Ele é reaproveitado no esqueleto `fornalha-forja-1` e passa pela régua. Aceite da licença da NVIDIA
   **pela janela**, como os outros.
3. **Correção de contato com o Kimodo MotionCorrection** (Apache-2.0, processador): trava pé e mão no chão por
   intervalo. Serve também para **as capturas que a Fornalha já tem** e para o que o `edit_motion` mexe. É a
   parte que melhora o movimento mesmo sem placa NVIDIA.
4. **Na janela (estúdio de movimento)**, a ideia do RGB MoCap, feita do nosso jeito: o vídeo ao lado do boneco,
   a linha do tempo com o contato do pé e da mão (dá para arrastar), o chão plano ou em níveis, e o botão
   "Aplicar correção" sem rodar a captura de novo. É ideia de tela, não cópia de código. Se algum trecho do
   código MIT for aproveitado, o aviso MIT vai junto no instalador.

## O que dá para provar e onde
- **No CI do GitHub (Linux, processador, sem placa):** o passo 3 inteiro (compilar o Kimodo MotionCorrection e
  corrigir uma captura CMU com pé escorregando: a régua tem de aprovar depois). O passo 1 inteiro. O passo 2
  **talvez**: a página do GEM-X fala em instalação para processador (docs/INSTALL.md, não lido), mas o modelo é
  feito para NVIDIA. Medir um vídeo curto de ~10 s no processador do CI; se levar horas, fica só para a placa.
- **Só com placa NVIDIA:** o GEM-X na velocidade de verdade. Na RTX 5090 do autor, 10 s de vídeo levaram
  ~104 s, com 3,5 GB de memória de vídeo. Com a placa NVIDIA de 16 GB que o criador quer comprar, deve caber,
  mas **só vale depois de testar nela**.
- **No Mac:** a página do GEM-X lista macOS e ARM64, mas nada foi medido. Fica para o porte (ver o ESTADO.md,
  "Planos do criador para o futuro").

## O que não fazer
- Não baixar nem embutir SMPL, SMPL-X, SMPL-H ou MANO (a licença proíbe uso comercial e repasse).
- Não usar os pesos não comerciais "só para o criador" dentro do instalador vendido.
- Não dizer que a captura por vídeo funciona em alguma placa antes de rodar nela.

## Como ficou (issue #4, 30/11/2026)
- **Correção de contato (`fix_contact`)**: o Kimodo MotionCorrection (NVIDIA, Apache-2.0) foi trazido para
  `crates/fornalha-core/kimodo/` e compilado no núcleo (`build.rs`, com o Eigen, MPL 2.0). O Blender lê a animação
  (`fc_contato.py`), o núcleo corrige e o Blender grava, guardando a captura original (em `.contato/<personagem>/`). Os intervalos
  de contato são achados sozinhos (altura e velocidade do pé e da mão) ou vêm da IA/da janela; chão plano ou em
  níveis. Recibo `kimodo-motion-correction` no glb.
- **Fonte `video` no `import_motion`**: com `modelo` (gem-x, gvhmr, smpl-x...). O recibo do modelo fica em
  `Motion/video*/recibo_do_video.json`; a régua de licenças bloqueia num projeto à venda o que vier de modelo não
  comercial (`captura-video-nao-comercial`) ou desconhecido.
- **Captura por vídeo (`capture_motion`)**: o GEM-X + SOMA-X roda num processo à parte
  (`workers/gemx_fornalha.py`), instalado pela janela depois do aceite `nvidia-gem-x` (Licenças). O detector
  YOLOX do GEM-X não é baixado: a pessoa é achada por **subtração de fundo** (câmera parada; a pessoa precisa se
  mexer, ou vem a foto do fundo, ou a caixa). Sai o BVH no esqueleto SOMA em `Motion/video-gem-x/<nome>.bvh`, os
  contatos que o GEM-X prevê (`<nome>.contatos.json`), uma cópia do vídeo e o índice `capturas.json`. Com
  `personagem`, o banco passa o movimento para o esqueleto de jogo, o Kimodo trava o pé nos contatos do vídeo e a
  régua confere.
- **Estúdio de movimento (janela, estação Movimento → Estúdio 3D)**: o vídeo da captura aparece ao lado do boneco,
  no mesmo quadro; as faixas de contato (pé esquerdo, pé direito, mão esquerda, mão direita) vêm do vídeo ou da
  procura automática; arrastar marca um trecho, clicar apaga; chão plano (altura) ou em níveis (de/até o quadro,
  altura); "Aplicar correção" roda só o Kimodo sobre a captura original, sem rodar o vídeo de novo.
- **Provas**: testes do núcleo (Kimodo em Rust), teste do Blender no CI (pé escorregando corrigido e aprovado pela
  régua), teste com um GEM-X de mentira (`tests/workers_falsos/gemx`) que passa pela cadeia inteira, e a medição do
  GEM-X de verdade no processador do CI (workflow "Captura por vídeo"): 10 s de vídeo em ~2125 s (7,1 s por
  quadro, 4 núcleos), pessoa em 300 de 300 quadros, e a régua aprova o andar no personagem. Funciona sem placa,
  mas devagar; na placa NVIDIA o autor mediu ~104 s para 10 s (RTX 5090), ainda não provado numa placa nossa.
