# Qualidade: atualização nunca quebra o que já funcionava

Regra do criador (02/12/2026), depois que a 0.1.4 travou o vídeo dele com três erros que não
existiam antes: **quem atualiza a Fornalha não pode perder nada que já funcionava.** Toda sessão de
IA segue estas regras antes de entregar ou publicar uma versão.

## O que aconteceu na 0.1.4 (para não repetir)
| Erro na máquina do criador | Causa | Regra que nasceu dele |
|---|---|---|
| "3D pela IA": `venv\Scripts\python.exe -m pip …` → "No pyvenv.cfg file" (código 106) em toda tentativa | o instalador via o `python.exe` e reaproveitava o venv sem conferir; a pasta tinha ficado sem o `pyvenv.cfg` | 1, 2 |
| "Tentar de novo" várias vezes → `git` "Cannot fast-forward to multiple branches" (código 128) | cada clique abria mais um instalador na mesma pasta | 3 |
| O ComfyUI mudou sozinho de versão | `git pull` sem versão trouxe a 0.47.0 (com outro requirements.txt) | 4 |
| 100STYLE: "File is not a zip file" | o download cortado no meio era aceito e aberto como zip; nada conferia tamanho nem soma | 5 |
| Máquina → Programas: descrição com uma letra por linha na janela não maximizada | a linha punha dois botões de largura fixa ao lado do texto, sem deixar quebrar | 6 |

## As regras
1. **Nada que uma versão antiga deixou no disco é usado sem conferir.** Venv, pasta de código,
   modelos, `instalacao.json`, marcas: confere se funciona (o Python abre? o arquivo está inteiro?)
   e conserta sozinho quando não. Use `workers/instalacao_segura.py` (`preparar_venv`, `ja_baixado`).
2. **Conserta, não apaga o que é da pessoa.** Recriar um venv ou trocar o código do ComfyUI nunca
   apaga modelos baixados, projetos ou ajustes. Se algo estiver preso, tira do caminho
   (`venv.quebrado-…`) e diz em português o que fazer.
3. **Uma tarefa longa por pasta.** Instalação e download passam por `vez::Vez` (núcleo) e
   `instalacao_segura.Trava` (script). O segundo clique ouve "já está rodando"; marca velha de uma
   tarefa cortada não prende a janela.
4. **Tudo de fora em versão fixa.** Código (git) por etiqueta ou commit, programas e executáveis
   com soma conferida. Nunca `git pull`, `pip install` de "última versão" de um repositório, ou
   link que muda sozinho. Subir de versão é uma mudança no código, provada no CI.
5. **Download conferido.** Tamanho igual ao anunciado, soma quando o site publica (SHA-256 ou MD5),
   zip de verdade antes de abrir; continua de onde parou e apaga o arquivo ruim. Use
   `instalacao_segura.baixar_arquivo`. Todo link novo entra em `testes/downloads/conferir_links.py`.
6. **A janela funciona em qualquer largura a partir de 900 px.** Texto nunca fica espremido ao lado
   de botões (`.item` quebra a linha); sem rolagem para o lado. `testes/janela` abre todas as
   estações em 900, 1100 e 1320 px e reprova.
7. **Cada erro que chega ao criador vira teste** antes do conserto (o teste falha no código antigo e
   passa no novo) e entra na tabela acima.

## O que roda antes de entregar (tudo verde, no Windows e no Linux)
- `cargo fmt --all -- --check`, `cargo clippy --workspace --all-targets -- -D warnings`,
  `cargo test --workspace` e o teste do MCP (`testes/mcp-e2e`);
- `python testes/instalacao/teste_instalacao_segura.py` (venv quebrado, trava, download cortado,
  página no lugar do zip, soma errada, arquivo velho bom e ruim, git fixo por cima do clone antigo);
- `testes/janela` (Chromium, as 10 estações em 3 larguras);
- CI, job **"Atualizar por cima da versão anterior"**: instala com o instalador da versão publicada
  antes, quebra do jeito que quebrou no PC do criador (venv sem `pyvenv.cfg`, sobra de git), instala
  com a versão nova com dois pedidos ao mesmo tempo e confere que o ComfyUI abre na versão fixa com
  os nós do TRELLIS.2;
- CI, job **"Links de download"**: cada link dos pacotes e dos modelos responde com o arquivo certo
  (zip de verdade, tamanho); o 100STYLE é baixado inteiro e conferido pela soma. Também roda todo dia
  (`links.yml`), para um site que mudou o link aparecer antes de chegar a alguém.

## Antes de publicar uma versão
1. Tudo acima verde no commit que vai para a loja (CI completo, inclusive as gerações de verdade).
2. Ao subir a versão, troque `VERSAO_ANTERIOR` no job de atualização do `ci.yml` pelo commit da
   versão que está na loja (é sobre ela que as pessoas vão atualizar).
3. O ESTADO.md separa o que foi provado (CI) do que falta provar na máquina do criador
   (TESTE_DO_CRIADOR.md).
