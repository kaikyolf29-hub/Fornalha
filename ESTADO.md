# ESTADO do projeto Fornalha

> Toda retomada começa por aqui. Atualizado antes de cada pausa.

## Rumo novo (25/11/2026, combinado com o criador)
O trabalho segue o **[docs/PLANO_3_ETAPAS.md](docs/PLANO_3_ETAPAS.md)**: a Fornalha 3D é a bancada
da IA (Claude Code, Codex), e a **Erethea Engine é a principal**. A Fornalha continua fazendo tudo o
que faz hoje (conceito, 3D, APIs, dublagem, boca e olhos, música, efeitos, organização do projeto) e
ganha bancadas com imagens e medidas: 1) movimento para qualquer corpo e roupa por cima; 2) cabelo e
mapa; 3) guia para a IA dentro de cada projeto de jogo e a prova com um jogo pequeno completo.
Pendente da rodada anterior: a projeção do conceito na malha (`fc_projetar.py`) foi feita numa sessão
de outra conta e não chegou ao repositório até 25/11.

### Pedidos do criador para a versão definitiva (28/11, instalando no PC dele)
Só melhorar o que a pessoa vê; o que já funciona fica como está.
- **Ver o que está acontecendo em tudo** (Máquina, Licenças e o resto): cada botão mostra que começou, o
  andamento e, se falhar, o erro em português na própria linha. Achado no PC: os **pacotes de conteúdo**
  precisam do Python do Blender; sem o Blender baixado o clique em Baixar não fazia nada visível (o erro some
  num aviso rápido e o `pacote.log` só aparece enquanto baixa). Desabilitar o botão com "baixe o Blender
  primeiro" e mostrar a última linha do registro quando falhar. O mesmo cuidado no motor de imagem, no 3D
  pela IA e nos programas.
- **Python do sistema para o 3D pela IA:** o botão "Instalar o 3D pela IA (no processador)" precisa de um
  Python 3.10+ instalado (o do Blender serve para o motor Vulkan e os pacotes, não para o ambiente do
  ComfyUI); no PC do criador o botão só disse "Precisa do Python 3.10…". Dizer isso antes do clique, com o
  link e o "Add to PATH", ou a Fornalha instalar o Python sozinha (winget, só para o usuário).
- **Andamento dos downloads grandes:** o 100STYLE (1,5 GB) mostrou só "Baixando…" e a hora em que começou;
  mostrar a porcentagem, o tamanho baixado e a velocidade (vale para pacotes, programas, motor de imagem e 3D).
- **Botão que não diz se começou:** no "Instalar o 3D pela IA" o botão ficou cinza e a linha continuou "não
  instalado" (o erro do Python apareceu só no aviso do topo); mostrar o estado na própria linha logo depois
  do clique (começando, instalando com o andamento, erro com o motivo e "Tentar de novo").
- **Programa novo sem reiniciar a Fornalha:** depois de instalar o Python a pessoa teve de fechar e abrir a
  Fornalha para ela enxergar; reler o PATH do usuário (registro do Windows) na hora de procurar o Python, o
  Blender e a Erethea.
- **"Baixar de novo" confunde:** ao lado de "Instalado" parece erro. No definitivo: "Instalado ✓" em
  destaque, um "Reparar" discreto só quando faltar arquivo, e erro de verdade com a mensagem na linha e
  "Tentar de novo".
- **Licenças mais intuitivas:** um botão claro de aceitar (e de desfazer) no lugar da caixinha; o que cada
  aceite libera, dito na hora.
- **(Decidido em 28/11: sem assinatura.)** **Instalador definitivo de um clique, assinado:** o Controle Inteligente de Aplicativos do Windows 11
  bloqueou o instalador sem assinatura (o criador desligou a proteção para testar) e o navegador Brave
  avisou como malicioso. Assinatura digital (Fase 5) na Fornalha e na Erethea — mandar o mesmo pedido à Erethea.
- **Versão visível na janela:** todo instalador sai como 0.1.0, e o reinstalador só diz "Já instalado". Mostrar
  na janela (Ajustes e rodapé) a versão com a data e o código da compilação, para a pessoa saber se atualizou.

### Fazer por código completo (29/11, issue #2)
O `run_blender_code` ganhou as peças prontas da Fornalha: `material(nome, tipo, cor)` com os materiais PBR
CC0 do pacote (iguais aos da Forja; sem o pacote, cor lisa) e, com `entrada` = um personagem com esqueleto,
`ARMADURA`, `OSSOS`, `ANIMACOES`, `nova_animacao(nome, quadros, laco, base)`, `girar(osso, quadro, graus)` e
`ajustar(acao, edicoes)` (os ajustes do edit_motion). As animações que o código cria ou mexe passam pela
**mesma régua do check_motion** (com a correção automática; `conferir`/`corrigir` desligam) e voltam em
`movimento`, com a folha (`.movimento.png`) e as `regras_do_corpo`; as animações que o personagem já tinha
continuam no arquivo. Provado aqui com o Blender (tests/codigo.rs): personagem da Forja acenando (régua
aprova), capa com o material de couro no glb, tremedeira de propósito (régua reprova e diz "tremedeira"),
animação sem personagem dá erro com a linha. Guia (AGENTS.md) e descrição da ferramenta explicam. Falta
provar no PC do criador. Fica para depois: a lista na janela do que a IA fez por código.

### Fase 5 — venda (decidida em 28/11, começa numa sessão nova)
O criador pediu a venda. Decisões e a montagem estão em **[docs/PLANO_VENDA.md](docs/PLANO_VENDA.md)**:
código público (todos os direitos reservados), instalador pronto só para quem paga pelo site, versão de teste
grátis de **14 dias com tudo**, preço único de acesso antecipado **R$ 79 / US$ 15** (sem porcentagem sobre os
jogos), Stripe com real e dólar, Cloudflare (Pages, Worker, R2) e Supabase, subdomínio grátis por enquanto,
botão Apoiar pelo **GitHub Sponsors** (pedido pendente no GitHub), sem itch.io e sem assinatura. Stripe e
Cloudflare conectados; o Supabase o criador está conectando.

### Fase 5 — venda: montada e no modo real (28/11, noite)
Passo a passo do criador e o estado de cada conta: **[docs/VENDA_PASSO_A_PASSO.md](docs/VENDA_PASSO_A_PASSO.md)**.
Pedido do criador: "o máximo que você conseguir fazer"; conta da Stripe **"Sterling AI"** (é a dele) e **direto no
modo real**.
- **App:** módulo `acesso` (crates/fornalha-core/src/acesso.rs): teste de **14 dias** do primeiro uso
  (`config/acesso.json` + marca `dados/.fornalha-inicio`; vale a mais antiga; relógio voltando não devolve dias);
  depois, só as ferramentas que geram param (`teste_acabou`), na janela e pelo MCP. **Chave Ed25519**
  `FORNALHA-<dados>.<assinatura>` conferida no PC, sem internet; **a chave pública da loja está embutida**
  (`wk8jlLq5…`, a da função `loja`; `FORNALHA_CHAVE_PUBLICA` troca na compilação). Ajustes: situação, Comprar, Ativar,
  Procurar atualização, Apoiar (só abrem o navegador). Rotas só da pessoa: `/janela/acesso`.
- **Licenças de terceiros:** `scripts/avisos/gerar.sh` (cargo-about) → `app/ui/licencas-de-terceiros.html`, dentro do
  app (Ajustes), ao lado do exe e no site; o CI gera de novo e para se aparecer licença fora da lista.
- **Loja (sem chave secreta da Stripe):** links de pagamento da Stripe (modo real, preço USD 15 + BRL 79, Pix ativo) →
  webhook → função **`loja`** no Supabase (`site/supabase/functions/loja/index.ts` + `site/lib/loja.js`; publicada
  pelo conector, versão 2) → grava em `compras` e gera a chave com a privada guardada em `config` (criada pela própria
  função). Só compra dos **dois links da Fornalha** vira chave (a conta vende outros produtos). Banco em
  `site/supabase/banco.sql` (RLS sem policy em tudo). **Provado ao vivo:** aviso assinado com o segredo real →
  chave gerada e conferida com a pública; outro produto recusado; registro de teste apagado.
- **CI:** o instalador não sai mais como artefato do GitHub. **Instaladores → Run workflow → publicar_na_loja**: depois
  dos testes, envia .exe/.deb/.rpm (e o AppImage se couber em 50 MB) ao Storage privado com o **token OIDC do GitHub**
  (sem segredo; a função só aceita este repositório, id 1465016065, e só `workflow_dispatch`) e o job "Publicar na loja"
  aponta o site para o commit. **Ainda não rodado** (o envio ao Storage só se prova no CI).
- **Site** (`site/publico`, pt e en, a cara da janela, fotos reais): Cloudflare Pages só estático. Comprar → links da
  Stripe; baixar/obrigado/minha conta → função `loja`. Termos e privacidade em **rascunho** (não é orientação jurídica).
- **Contas:** Stripe "Sterling AI" (BR, pessoa física, Pix ativo). Supabase: `fornalha-loja` (epnhhtqishyideuxgdix,
  sa-east-1) criado; "matsu-loja" **pausado** (o criador pediu para excluir; o conector não exclui); "mirante" (app de
  notícias, em uso) intocado. Cloudflare: R2 `fornalha-instaladores` criado e vazio (reserva). GitHub Sponsors:
  revisão pendente; o site diz "em breve".
- **Site no ar pelo Cloudflare Workers (29/11):** o criador ligou o repositório pelo Workers Builds (não Pages): Worker
  `fornalha3d`, `wrangler.jsonc` na raiz servindo `site/publico` como arquivos estáticos; ramo de produção
  `claude/eloquent-brahmagupta-75ilfh`. **Endereço: https://fornalha3d.trama-kaiky.workers.dev** (no ar, conferido: páginas,
  fotos, fontes e cabeçalhos de segurança; `.html` redireciona para o endereço sem `.html` mantendo o `?session_id`). O app,
  os links de volta da Stripe e os documentos foram trocados para ele.
- **Primeira versão na loja (29/11, "pode publicar" do criador):** Run workflow do Instaladores com `publicar_na_loja`
  no commit `08eab23`: Windows (.exe, 4,9 MB), .deb e .rpm (7,9 MB) no Storage do Supabase e o **AppImage (86 MB) no R2**
  pelo Worker do site (`site/worker`, token OIDC conferido no próprio Worker; pedido do criador: "passou de 50 MB, manda
  pro R2"). Versão "0.1.0 acesso antecipado" publicada; os quatro downloads baixados daqui conferem com o SHA-256
  registrado. Achado e corrigido: um push cancelava a publicação em andamento (mesma fila); agora a publicação tem fila
  própria. Limite: o Worker grátis aceita até 100 MB por envio (o CI avisa e falha acima disso).
- **Supabase Auth (29/11, feito pelo criador):** Site URL `https://fornalha3d.trama-kaiky.workers.dev` e Redirect URL `https://fornalha3d.trama-kaiky.workers.dev/**` (conferido no print).
- **Compra de teste sem gastar (29/11, pedido do criador):** cupom de 100% `TESTEFORNALHA` (uso único, vence 30/11 ~02:40
  UTC, só o produto da Fornalha; coupon `y2u62L3r`, promo `promo_1Ugy2mD1K5eXbkaBLPRqZMSK`); o link em português aceita
  códigos promocionais (`allow_promotion_codes`). A loja passou a aceitar `payment_status = no_payment_required` (compra de
  R$ 0 por cupom; só o criador cria cupons). Função `loja` versão 4.
- **Versão 0.1.1 (29/11, "pode" do criador):** número sobe de 0.1.0 para 0.1.1 (Cargo.toml, tauri.conf.json, padrões
  do Instaladores e do loja-ci) — leva o "fazer por código" do issue #2 (e44d8a9) para a loja. Aqui: fmt, clippy -D
  warnings, cargo test --workspace e o teste do MCP verdes. Publicação pelo Instaladores com "publicar_na_loja" depois do
  CI verde no Windows e no Linux. **Publicada (29/11, ~06:00 UTC):** CI completo do 8810195 verde (inclusive as gerações
  de verdade), Instaladores com publicar_na_loja verde; a loja mostra "0.1.1 acesso antecipado" (commit 8810195) e os
  quatro downloads baixados daqui conferem com o SHA-256 do registro: Windows 4,9 MB, .deb e .rpm 8,0 MB (Supabase),
  AppImage 86 MB (R2).
- **Cupom da família (29/11, pedido do criador):** `FAMILIAFORJA`, 100%, até 5 usos, vence 31/12/2026 23:59 (Brasília), só
  o produto da Fornalha (coupon `22czZNeK`, promo `promo_1Ugyo5D1K5eXbkaB9tjmr01J`). Vale nos dois links (pt e en).
- **Conta primeiro? (29/11, pergunta do criador):** fica "comprar primeiro": o e-mail do pagamento vira a conta (Minha conta
  entra por link no e-mail). O site passou a dizer isso embaixo do botão Comprar (pt e en).
- **Cupons (29/11):** o link em inglês também aceita códigos promocionais (`allow_promotion_codes` ligado pelo conector).
  Cupom de canal (ex.: 30%) funciona: a compra sai "paid" e gera a chave. Recomendação ao criador: cupom em porcentagem
  (vale em BRL e USD) e preso ao produto da Fornalha (a conta Sterling AI vende outras coisas).
- **Alinhamento do site (29/11, pedido do criador):** revisão com agente (Sonnet, esforço baixo) + fotos de perto em 1440,
  768 e 390 px. Consertado em `estilo.css`/`site.js`: grade "O que ela faz" 3+3 (antes 4+2 com buracos), 2 colunas no tablet
  e 1 no celular; botões de baixar em grade de colunas iguais (antes larguras desencontradas; AppImage quebrava linha);
  tabela do SHA-256 sem rolagem lateral (hash quebra); rótulos pequenos sem a linha quebrada no celular; legenda da
  estação Agentes alinhada à esquerda; botões Comprar/Testar com a largura toda no celular; data da versão sem quebrar.
- **Nome e logo da Stripe:** o criador vai trocar o nome "Sterling AI"; nome escolhido (ele mandou eu decidir): **HavocStar**
  (Public business name `HavocStar`, prefixo da fatura `HAVOCSTAR`; "HAVOCSTAR* FORNALHA 3D" tem os 22 caracteres do limite).
  Não quebra nada (links, webhook e chaves não dependem do nome). O site não cita mais o nome da empresa na frase da fatura.
  Conferido pelo conector (29/11): outra sessão do criador já trocou — nome público "HavocStar Group", painel "HavocStar",
  logo/ícone novos, statement descriptor "HAVOCSTAR GROUP". Shortened descriptor = `HAVOCSTAR` **feito pelo criador e
  conferido pelo conector** (fatura: "HAVOCSTAR* FORNALHA 3D", 22 caracteres). Opcional: citar a Fornalha 3D na descrição
  do negócio da Stripe (hoje só fala do Valkode).
- **Falta (só o criador):** a compra de teste com o cupom `TESTEFORNALHA`; Minha conta; revisar termos e privacidade;
  TESTE_DO_CRIADOR 9h e 9i. **Eu faço quando ele mandar:** publicar versão nova na loja; link do GitHub Sponsors.

### Versão definitiva (28/11, noite): a janela mostra o que está acontecendo
O criador encerrou as rodadas de teste e pediu a versão definitiva. **Assinatura do instalador: decidido não
fazer** (o único caminho grátis é a Microsoft Store, que pede conta de desenvolvedor; o criador não quer).
Feito (testes verdes no Linux e checagem de tipos para Windows; falta o CI e o criador ver no PC):
- **Linhas de instalação (Máquina)**: programas, Python, pacotes, motor de imagem, 3D pela IA e modelos de
  placa têm o mesmo desenho — "Instalado ✓" (sem o "Baixar de novo"), "Começando…" na hora do clique,
  "Baixando…" com **barra, %, MB, velocidade e quanto falta**, a última linha do registro, "Não deu certo"
  com o motivo e **"Tentar de novo"** na própria linha, e "Falta um passo antes" com o botão desabilitado, o
  motivo e o atalho (Ir para Licenças, Ir para Programas, Instalar o Python). Os downloads dos pacotes e do
  instalador do motor/3D gravam `andamento.json` (baixado, total, arquivo) para isso.
- **Python**: linha própria em Programas, com **"Instalar o Python 3.12"** (winget, só para o usuário, em
  segundo plano) no Windows; a Fornalha acha o Python novo **sem reiniciar** (lê o PATH gravado no registro e
  as pastas padrão do python.org/winget). A janela sabe antes do clique se falta o Python.
- **Licenças**: no lugar da caixinha, "Li e aceito" / "Aceita ✓" + "Desfazer o aceite", com **o que cada
  aceite libera** e o link "Ler a licença" (campos `libera` e `url` nos grupos de aceite do manifesto).
- **Versão visível**: Ajustes e o rodapé da coluna mostram "compilada em <data> às <hora> (<código>)" (o CI
  dos instaladores passa o commit e a data na compilação).

### Rodada da tarde (28/11): o que o teste noturno achou para a Fornalha, e os pedidos novos do criador
Os relatórios do teste noturno (PC do criador: Ryzen 5 5500, RX 580 8 GB, 16 GB de RAM, Erethea 1.0.3) vieram
em duas partes; a parte da Erethea o criador já levou para o chat dela. Feito aqui (testes verdes no Linux; o
que depende do PC está em "falta provar"):
- **Memória num PC de 16 GB:** antes do 3D no processador a Fornalha solta a memória do ComfyUI (`/free`) e
  confere a RAM livre (precisa de ~9 GB; com menos, diz quanto há e o que fechar); depois do 3D solta de novo
  para o Blender. O humano realista também solta antes e, se o Blender cair por falta de memória, solta o
  motor de imagem e tenta mais uma vez. Se ainda falhar, **não finge**: o aviso diz "o humano realista NÃO
  saiu" e a resposta traz `rebaixado` (pedido, o que saiu, o motivo); o Teste Bruto reprova
  "saiu o nível pedido".
- **3D pela IA parado no 1º passo (1 h 40 min no Ryzen):** vigia do 1º passo (30 min; lê as barras do
  registro do ComfyUI, que gira, comparando pelo texto): se nada fechar, interrompe e explica (memória livre
  agora, o que fechar, as outras saídas). Interrompido/cancelado agora diz "interrompido", e o item diz que
  o 3D pela IA falhou e por quê, não "não há 3D pela IA aqui". O `comfyui.log` sai sem buffer
  (`PYTHONUNBUFFERED`), com o andamento. CI novo **"Ritmo do 3D no processador"**: mede os passos da 1ª etapa
  na máquina do CI com as instruções do servidor e imitando um Zen 3 (`ATEN_CPU_CAPABILITY=avx2`,
  `ONEDNN_MAX_CPU_ISA=AVX2`), para separar "processador sem AVX-512/VNNI" de "memória trocando com o disco".
- **Placa sem memória:** a mensagem diz quem está aberto segurando a placa (Erethea, Ignis, navegador).
- **Teste Bruto:** modo **rápido** (sem o 3D pela IA: minutos em vez de horas) e a **estimativa de tempo
  nesta máquina antes de começar** (janela: escolha Rápido/Completo e confirme; CLI `--rapido`, `--so-estimar`).
  `create_character` ganhou `sem_3d_pela_ia`.
- **`check_motion` e `edit_motion` devolvem `regras_do_corpo`.** O **contrato da engine se refaz sozinho**
  depois de create_character, generate_3d, generate_map, generate_blockout, import_to_engine, movimento,
  roupa e esqueleto, e traz as **regiões do mapa** (`regioes_do_mapa`, tamanho, spawn).
- **Cérebro por API:** pedido com no máximo 4 min (era 10), três novas tentativas no 429/503 (5, 15 e 45 s);
  o plano não sai mais com passo vazio (create_character ganha a descrição do pedido; generate_3d, o pedido e o
  tipo) e o cérebro é instruído sobre os argumentos de cada um. A ficha escrita por API vira arquivo
  (`<id>.ficha.json`) **com recibo** (claude-api / gemini-api).
- **Janela:** confere um sinal leve a cada 10 s (só visível, sem consultar a placa) e se pinta de novo quando
  algo muda pela API, MCP ou linha de comando. Versão da Erethea **"1.0.3 · 4.8.beta"** (a dela e a da Godot,
  como o criador gosta). Estação Testar com a Erethea como engine principal.
- **Chão:** sem mapa nem blockout, o `import_to_engine` monta um chão simples de 200 m e avisa.
- **Pequenos:** motor de imagem (sd-cli) em prioridade baixa; o nome do item sai do pedido e não sobrescreve o
  anterior (`bau-madeira-escura_conceito.png`, `_2`…); o Blender grava cada .glb num arquivo escondido e troca
  de uma vez (a Erethea aberta não importa pela metade); avisos de GDScript (divisão inteira, `tr`) consertados;
  o `check_style` mede o chão do mapa (grama, terra, rocha) à parte, em `chao_do_mapa`.
- **Fazer por código (`run_blender_code`)**, pedido do criador e do relatório: a IA manda o script Python do
  Blender; roda em segundo plano, prioridade baixa, tempo-limite (padrão 5 min, até 30), dentro da pasta do
  projeto; sai em .glb com prévia, o código fica guardado ao lado (`.codigo.py`), recibo `codigo-blender`
  (licença do estúdio, como a Forja; a página de licença do Blender não abriu para o agente — conferir antes
  da venda); erro volta com a linha. Provado aqui com o Blender: cadeira de 1,03 m, recibo, erro na linha 4,
  caminho fora do projeto recusado. Está no guia de cada projeto.
- **Pedidos novos do criador (28/11):** a **galeria** agora abre tudo — clique no cartão: 3D no visualizador,
  imagem grande, áudio com controles; botão "Abrir" no programa do sistema (música longa e vídeo vão para o
  player); o "Ver em 3D" não some mais quando a prévia carrega. **"Montar na engine" abre a Erethea** com o
  projeto (e o botão "Abrir na engine"; ferramenta `open_in_engine`, que não abre duas vezes). **Níveis
  explicados** em Máquina: um cartão por nível dizendo o que muda de verdade, o **recomendado para esta
  máquina** (pela placa e pela RAM: no PC do criador, Qualidade) e "Usar o recomendado".
- **Falta provar no PC do criador:** o vigia do 1º passo e a conferência de memória no Windows; a Erethea
  abrindo pelo botão; a galeria abrindo áudio/vídeo/3D; o sinal da janela; o Teste Bruto rápido com a
  estimativa; o `run_blender_code` no Windows.
- **CI "Ritmo do 3D" (resultado):** na mesma máquina de 16 GB do CI, a estrutura do TRELLIS.2 levou **~95 s
  por passo** com as instruções do servidor (AVX-512) e **~175 s** imitando um Ryzen só com AVX2 (1º passo em
  170 s e 250 s). Só AVX2 é ~2× mais lento — não explica o PC do criador (0/12 em 1 h 40, mais de 30× pior).
  A causa mais provável é **memória**: lá o processo tinha 11 GB e só 0,6–0,8 GB na RAM (trocando com o disco).
  Por isso o modelo bf16 **não** entra (é maior); o que resolve é a conferência de memória livre e o vigia do
  1º passo desta rodada. O vigia também foi provado ali: o andamento sai do registro do ComfyUI.
- **Itens no CI depois da frente refinada (3f6a12a):** a **espada passou** (conceito 17 min, malha 25 min,
  tudo em 1 h 50). O **baú** saiu com a **frente refinada limpa — um cadeado só, sem o fantasma** do conceito
  em três quartos, veio da madeira nítido —, mas a malha dele levou **4 h 36** e o CI cortou nas 6 h, no meio
  da 4ª vista (frente, esquerda e costas refinadas; a direita a meio). O tempo do 3D no processador depende
  do volume do objeto (espada 25 min × baú 4 h 36 no CI; num Ryzen, ~1,85× isso): a estimativa do Teste Bruto
  passou a ~3 h por caso (Qualidade) e a noite no Máximo. No CI dos itens o baú deu lugar a um escudo.
- **Roupa "mercenário" feminina** (a Lyra do teste): a bota saía na cor de detalhe (bege) e copiava os dedos —
  parecia descalça. Agora é couro escuro (a cor de detalhe só vale se já for escura) com bico arredondado e
  sola reta; a couraça de couro ficou rígida e lisa (mais folga e alisada), sem desenhar o corpo. Conferido
  aqui na prévia e na folha (frente, lado e costas).

### Rodada da noite (27/11): uso do processador, cérebro por API (Claude e Gemini), regras do corpo
- **Uso do processador (Ajustes):** todo trabalho pesado (Blender, modelos de placa, ComfyUI do 3D no
  processador) roda **sempre em prioridade baixa** (Windows: abaixo do normal; Linux: nice 10), então a
  pessoa pode trabalhar de dia com a Fornalha gerando. Opção nova **"Metade dos núcleos"**: o pesado usa só
  metade (threads do OpenMP/MKL/OpenBLAS e `-t` do Blender) e deixa a outra metade livre. Não há regra de
  "só à noite": a fila da noite é só um jeito de agendar. Testes e MCP verdes aqui; **falta provar no PC**.
- **Cérebro por API (opcional, pago; Agentes → Cérebro por API):** o Claude (API da Anthropic) ou o Gemini
  (API do Google), desligados por padrão, chave só pela janela (mesmo arquivo das APIs de 3D, nunca no
  estado nem na linha de comando: o `curl` do sistema recebe a configuração pela entrada padrão), um por
  vez, preço e termos à vista. A pessoa escolhe o modelo (botão "Atualizar lista" pergunta à API quais a
  chave enxerga). **Sugestão econômica:** Claude Haiku 5.5 (US$ 0,10/0,50 por milhão de tokens até 100 mil
  tokens por pedido) e Gemini 3.5 Flash-Lite (US$ 0,30/2,50); também Sonnet 5.5, Opus 5.5, Gemini 3.1
  Flash-Lite, 3.8 Flash e 4 Hydrogen (preços conferidos nas páginas em 27/11/2026). Dois usos: (1) quando o
  Ignis está fechado, ele escreve a ficha do personagem e o plano do pedido (`plan_request`), com o recibo
  dizendo qual cérebro foi; (2) **"Pedir à IA"**: o modelo conduz as próprias ferramentas da Fornalha (as 47
  do MCP), uma etapa por vez, com teto de gasto por pedido (padrão US$ 0,50), 40 voltas no máximo, botão
  Parar e o passo a passo na tela. Claude: Messages API com ferramentas, cache do prompt, esforço médio, o
  pensamento devolvido sem mexer; Gemini: `generateContent` com `parametersJsonSchema` e a assinatura do
  pensamento devolvida. Licença no manifesto (`claude-api`, `gemini-api`): Termos Comerciais da Anthropic
  (saída é do cliente, sem treino) e Termos da API do Gemini (o Google não reivindica a saída; no plano
  grátis usa os dados e pessoas podem ler). **Provado** contra um servidor falso em 127.0.0.1 que fala
  como as duas APIs (`tests/cerebro_api.rs`); **falta provar com a chave de verdade** (o criador tem
  ~US$ 100 de crédito na Anthropic).
- **Itens no CI com menos passos (run 46073386335, 28/11):** a **espada** passou de novo. O **baú** chegou
  perto: refino da forma em 2 h 23 (8 passos de ~18 min) e a textura em 5 de 8 passos (~10 min cada) quando
  bateu as 4 h — faltavam ~30 min; no app (limite de 8 h no fluxo reduzido) e no Ryzen 5 5500 ele deve
  sair. A **casa** não cabe no processador: forma básica em 1 h 07, mas o refino a 1024 levou **1 h 47 por
  passo** (8 passos ≈ 14 h). Construção grande vai por peças (`pecas`, blockout, kit de masmorra) ou pela
  placa NVIDIA/API; o CI dos itens ficou com a espada e o baú (5 h para o 3D). **Para o definitivo:** o
  `generate_3d` de construção grande no processador avisar antes (tempo estimado) e sugerir as peças.
- **Baú pelo caminho grátis passou no CI (run 46106060056, 28/11):** 5 h 40 no total no CI de 4 núcleos
  (conceito 17 min, malha do TRELLIS.2 4 h 31, quatro vistas e limpeza; 20 mil triângulos, 0,70 × 1,14 ×
  0,80 m). A forma ficou fiel (tampa curva, faixas com rebites, pés, cadeado e duas travas). **Defeito achado
  e corrigido:** o conceito do Z-Image saiu em três quartos e as quatro vistas o pintavam como se fosse a
  frente — a frente ficava "de vidro" com o cadeado em dobro (pior que a malha crua). Para **objetos**, a
  frente agora vem da própria malha, refinada pelo Z-Image como os lados e as costas
  (`vistas::REFINAR_OBJETO`, `fc_projetar` não alinha o conceito em objeto); o conceito já guiou a malha.
  Provado aqui na malha do CI (sem o Z-Image: a frente sai limpa); falta o CI com o refino da frente.
- **Contrato com a Erethea (recado dela de 27/11, para o pacote de IA dela):** cada projeto ganha
  `ai/contrato_da_engine.json` (refeito quando o projeto é criado ou aberto) e a ferramenta nova
  `get_engine_contract` (48 no MCP): eixos (+Y para cima, personagem olhando para +Z, `_l` em +X, metros,
  30 qps), os esqueletos `fornalha-jogo-1` (60 ossos no padrão da Unreal, 5 dedos por mão com 3 ossos cada,
  rosto com mandíbula e pálpebras; roupa e cabelo podem trazer ossos próprios) e `fornalha-forja-1` (23
  ossos, mão sem dedos), as regras do corpo, as animações (15 padrão com laço e o que é, 10 extras, 9 da
  Forja, as de cada personagem já feito), a conferência da cena (personagens, objetos, mapa, estilo e 8
  critérios com como medir: `take_screenshot` da Erethea → `check_style`/`compare_reference` da Fornalha,
  `run_test`/`get_errors`) e a montagem (`run_script` com o `montar.gd` com o editor aberto; `--script` sem
  ele). O teste do personagem realista confere que o glb de verdade tem os 60 ossos do contrato com os pais
  certos (o herói tem 64: os 4 a mais são da roupa). **Quando a Erethea lançar o `run_script`:** o
  `import_to_engine` passa a usar o MCP dela com o editor aberto e o `montar.gd` fica de alternativa —
  falta o nome e os argumentos exatos da ferramenta dela.
- **Itens pelo caminho grátis no CI (run 46036354882, processador de 4 núcleos):** a **espada** passou em
  1 h 40 no total (conceito 20 min, malha do TRELLIS.2 29 min, quatro vistas com os dois lados e as costas
  refinados, limpa em 20 mil triângulos e 1,1 m) e ficou fiel ao conceito (sulco na lâmina, guarda dourada
  com rebites, cabo de couro, pomo vermelho). O **baú** e a **casa** estouraram as 3 h do teste dentro do
  TRELLIS.2: objeto cheio tem muito mais superfície que uma lâmina fina (baú: refino da forma a 1024 com
  24 min por passo, 12 passos; casa: 1 h 54 só na forma básica). O refino não desce de 1024 (mínimo do nó
  do ComfyUI), então o fluxo reduzido do processador agora corta passos: forma básica 20 → 14, refino 12 →
  8, textura 12 → 8 (a textura é refeita pelas quatro vistas). O CI dos itens ganhou 4 h para o 3D. **Falta
  medir de novo** o baú e a casa; casa e construção grande no processador podem continuar passando de uma
  noite — para elas, as peças (`pecas`, blockout e kit de masmorra) continuam o caminho rápido.
- **Universal Animation Library 2 (Quaternius, CC0):** já estava no banco desde 25/11 — a versão grátis
  (Standard: 43 clipes, mais 46 da biblioteca 1 = 89). O kit de 130+ é a versão "Source" paga do autor
  (também CC0); se o criador comprar, entra pelo `import_motion` (mesmo esqueleto).
- **Regras do corpo (para a IA saber o que está fazendo):** a conferência ganhou **dedos** (5 por mão; cada
  junta só fecha para a palma; para trás, para o lado e torção com limite por junta; o polegar, que fecha
  atravessando a palma, só na torção) e **tremedeira** (osso que inverte o giro de um quadro para o outro).
  Calibrado nas capturas: nenhum clipe da UAL2 reprova; 24 de 60 tomadas do ACCAD tremiam de verdade (ruído
  de captura nos dedos do pé e nas mãos) e a correção nova (filtro leve 1-4-6-4-1 só no osso que treme)
  deixou 0 tremendo sem criar problema novo; dedo dobrado 60° para trás volta para dentro do limite. As
  regras em palavras voltam no `check_motion` (`regras_do_corpo`), estão no guia de cada projeto e no
  cérebro por API: a animação **não tem física** (equilíbrio, peso e contato são de quem anima), juntas
  dobram para um lado só, fluido = entrada e saída suaves, antecipação e continuação, sem tranco nem
  tremedeira, ciclo fechado.

### Rodada da madrugada (27/11): pedidos 13 a 15 da Erethea, templário mais detalhado, foco no grátis
**Decisão do criador (27/11):** por enquanto sem dinheiro para API paga e sem placa NVIDIA, o foco é a
**melhor qualidade pelo caminho grátis, no processador, no nível Máximo** (pode demorar). As APIs pagas e o
caminho NVIDIA ficam prontos no app para quando ele ligar. A referência de qualidade é o homem de jaqueta
feito pelo TRELLIS.2 no processador (CI de 26/11): bonito, mas meio borrado e menos fiel ao conceito,
porque o 3D só vê a frente. Próximo passo combinado: **quatro vistas** (girar o modelo nas 4 direções,
refinar cada vista pelo Z-Image imagem → imagem, a frente pelo próprio conceito, e projetar de volta na
textura), tudo grátis no processador.
- **Quatro vistas (`vistas.rs` + `fc_projetar.py`), o primeiro passo do caminho grátis:** depois da malha
  do TRELLIS.2 (nível Qualidade e Máximo, 3D local), a malha é vista de frente, dos dois lados e de costas
  sem luz (ortográfica, mesmo enquadramento); o conceito é alinhado à vista de frente pela silhueta (altura
  pelo pé e alto da cabeça; na largura, linha a linha e pedaço por pedaço — cada perna, braço e o tronco com
  o seu par —, com o chão do estúdio filtrado); os lados e as costas são refinados pelo Z-Image (imagem →
  imagem, denoise 0,35) e o **rosto em close** (recorte do conceito ampliado, denoise 0,42); tudo volta
  projetado na textura (peso pelo ângulo, ponto escondido não pega, confiança zero nos pés e na beira da
  silhueta, trava onde a vista foge demais da cor que a malha tinha), assada em 2048 (4096 no Máximo). Sem o
  Z-Image aberto, entram só o conceito e o rosto dele. **Provado aqui** (Blender 5.3, sem o Z-Image) na
  jaqueta do CI de 26/11: o rosto deixa de ser mancha (olhos, sobrancelhas, rugas), o couro ganha as
  rachaduras e o tom do conceito, a camisa os botões; pés limpos. Teste na forja (`quatro_vistas_...`).
  **Provado no CI "Quatro vistas" (27/11, sem placa):** a jaqueta de 26/11 com o Z-Image GGUF no processador
  de 4 núcleos — cada refino de vista levou ~19 min (lados e costas 640×1024, rosto 768×768; 1h17 no
  total), textura de 4096; o rosto refinado é a mesma pessoa, com olhos, poros e barba nítidos; lados e
  costas ganham o desgaste do jeans e a textura do couro. No PC do criador (Ryzen 5 5500, 6 núcleos) deve
  ser parecido ou menos.
- **Pesos da malha da IA (o jeans rasgava ao andar):** a regra da saia lia a membrana entre as coxas (a IA
  gruda as pernas) e a barra da jaqueta aberta como barra de túnica, e dava à calça peso de quadril com
  canela; a parte de trás da calça larga caía no peso do tronco ("pano atrás da perna é capa"); e a mão
  grudada na coxa esticava entre as duas. Agora: saia só com pano bem à frente das pernas (≥ 0,08 H) e
  comprido (barra ≥ 0,15 H abaixo do quadril); abaixo da virilha as pernas são separadas (a costura entre
  os lados se abre e cada lado perde o peso da outra perna); sem saia, a calça perto da perna volta para a
  perna; abaixo da axila o braço é solto do corpo. Medido na jaqueta (arestas esticadas mais de 3×): andar
  1.560 → 711, correr 2.712 → 1.546, sem as pontas e as manchas escuras no jeans; no templário da IA (saia e
  capa) fica como estava. Sobra: polegar grudado na mão e o encontro das coxas na virilha.
- **O joelho "estranho" da jaqueta (visto pelo criador):** não era só a dobra. (1) O mapa de normais assado
  da malha alta para a leve pegava, em alguns pontos, a superfície errada (a outra perna, uma camada de
  dentro) e virava manchas pretas e riscos no jeans; agora nenhuma normal inclina mais de 45° (o relevo de
  verdade fica abaixo disso). (2) O chão claro do estúdio no conceito vazava para a canela nas quatro vistas
  (remendo e linha clara): onde o conceito tem cor de fundo, com folga de alguns pixels, a confiança é zero.
  (3) A dobra do joelho passa da coxa para a canela aos poucos, pelo plano entre os dois ossos. Visto de
  perto: em repouso o jeans fica limpo; andando e correndo os joelhos dobram sem riscos escuros.
- **Todos os itens do jogo pelo caminho grátis (`generate_3d`):** arma, escudo, baú, barril, móvel, casa,
  torre, pedra, árvore — com `imagem` ou só com `pedido` em texto (a Fornalha faz o conceito pelo motor de
  imagem). O 3D sai pela placa NVIDIA, senão pela API ligada, senão pelo TRELLIS.2 no processador (no
  Máximo, o fluxo inteiro); nos níveis Qualidade e Máximo a textura é refeita pelas quatro vistas de objeto
  (sem rosto e sem a rampa dos pés) e o item é limpo (tamanho real, pivô no chão, triângulos, colisão).
  Antes, item a partir de imagem só saía com placa NVIDIA. Trava nova nas vistas: se a silhueta do
  conceito alinhado não casar com a da malha (menos de 75%), o conceito não entra na frente (a jaqueta dá
  95%). CI "Itens pela IA" com um baú, uma espada e uma casa, cada um numa máquina sem placa.
- **CI do Windows com a Erethea 1.0.2 pelo botão:** baixou, conferiu a soma e instalou sem perguntas; o
  teste dela (`--agent-test`) passou; três testes reprovaram só pelo erro de placa de som da máquina do CI
  (`WASAPI: init_output_device`), agora ruído como o PulseAudio no Linux.
- **Pedido 13 (guia do MCP da Erethea):** a linha da Erethea no AGENTS.md diz que o MCP liga sozinho na
  1.0.2, `ERETHEA_MCP_PORT` para outra porta e `editor/erethea_fornalha/mcp_server=false` para desligar.
- **Pedido 14 (instalador público):** Máquina → Programas baixa a Erethea 1.0.2 (instalador do Windows,
  SHA-256 conferido) e instala sem perguntas na pasta da Fornalha (`/VERYSILENT ... /DIR=`); `baixar-programa
  erethea` na linha de comando; o CI do Windows instala por esse botão e roda os testes de engine nela
  (`FORNALHA_TESTE_ERETHEA`).
- **Pedido 15 (cabelo fio a fio):** no nível Máximo o penteado também sai como `<id>_hair_strands`: malha
  sem faces, cada fio uma cadeia de arestas da raiz à ponta (até 16 pontos), presa à cabeça (ou com os
  pesos da malha-guia no cabelo comprido, que segue pescoço e costas), material `<id>_cabelo_fios_70`
  (0,7 mm). O exportador liga as arestas no glTF (`use_mesh_edges`, Blender 5.3) só quando há fios, e tira
  as arestas soltas das outras malhas (não viram linha na engine). No jogo (`fisica.gd`): na Erethea vira
  um `EretheaHairStrands` (largura pelo nome do material, cor da raiz e da ponta pelo material, `skin` e
  `skeleton` da malha importada) e os cards saem (o couro cabeludo e a camada de baixo ficam;
  `fornalha/cabelo/cards_com_fios = true` mantém os dois); na Godot comum as linhas ficam escondidas e os
  cards seguem. **Provado aqui:** o glb tem uma primitiva LINES com JOINTS/WEIGHTS e o material certo; na
  Erethea do `main` (dc68b4e, compilada aqui, renderizador de compatibilidade no Xvfb, sem placa) os fios
  aparecem fio a fio no lugar dos cards; na mesma Erethea sem os fios e na Godot, os cards. **Visto:** a
  coroa (perto da risca) fica escura nos fios, mesmo com os cards por baixo — vem do sombreamento dos fios
  nesse renderizador, não dos dados (pedido para a Erethea abaixo). Falta provar no Vulkan e numa placa.
- **Templário pelas peças no manequim (`create_garment`):** lâminas na ombreira, cotoveleira e sabatão
  (`laminas`), cintos cruzados (`inclinacao`), **rebites** pela beira das placas e tachas no cinto (tipo
  novo `rebites`), metal com riscos, manchas e pontos de uso (`desgaste`), cruz do peito assentada como
  decalque (`conformar`), correia pendente, broche, bainha com boca, ponteira, guarda e pomo, barra da
  sobreveste em V com bordado, pano sobre o ombro direito, **elmo fechado** (`forma: "elmo_fechado"`:
  frente chata, nervura, topo achatado) com fendas, respiro e testeira; `perto_de` para cotoveleira; erro
  do adorno diz onde a parte está. `dress_character` ganhou `arma` e `escudo`. A cadeia inteira pela linha
  de comando (roupa → vestir com espada → conferir e corrigir → golpe de espada → ver) **aprovada pela
  régua**. **Honesto:** não está igual à foto. A composição bate (cruzes, cintos, bainha, broche, barra), mas
  pano liso sem caimento, ombreira e manoplas sem articulação, porte do manequim básico; cascas no manequim
  têm esse teto. O templário pelo 3D da IA no processador (CI de 27/11, fluxo reduzido, 3,9 h) tem cara de
  armadura de verdade, mas seguiu o conceito do Z-Image (duas ombreiras, sem o capuz por cima do elmo) —
  por isso o próximo passo é a fidelidade ao conceito (quatro vistas) e, com a foto da pessoa, ela entra
  direto como imagem (sem conceito no meio).
- **Comparação com a referência (`compare_reference`):** o personagem entra na animação de parado (ou na
  pose de repouso), não no primeiro quadro do golpe; a esfera de 1 m que o importador de glTF cria para
  desenhar ossos saía na conta do enquadramento (personagem minúsculo) e agora sai logo depois de importar;
  sem céu HDRI, os reflexos veem um estúdio cinza (o metal saía preto contra o fundo escuro).

### Rodada da noite (26/11): as duas etapas — estúdio, régua visual, roupa no manequim, soco
Pedido do criador: separar o que falta em duas etapas e ir até o fim; a IA (e a pessoa) **verem** o
movimento e mexerem nele; roupa feita separada, com detalhe, depois vestida no manequim, depois o
movimento (um soco das bibliotecas); qualidade que cresce com mais recurso (API paga, placa melhor),
anime ou qualquer estilo; nada aprovado na mediocridade.
**Etapa 1 — o que não existia:**
- **Régua visual** na conferência (`fc_conferir`): reprova a **arma fora da mão** (a pegada tem de cair no
  volume da mão da malha) e a **mão/pé da malha que não segue o osso** (peso errado: a manopla ficava no
  antebraço). A correção conserta as duas (pesos firmes como no molde; arma presa de novo pela pegada, no
  repouso). Provado no templário: a espada 30 cm fora reprova e volta para a mão; a manopla com 55% no
  antebraço reprova e é firmada. Achou um defeito antigo: no personagem simples da Forja o cabo do machado
  ficava ~6 cm além do punho (agora a pegada vai no meio da mão da malha).
- **`show_motion`** (a IA vê): folhas em quadros grandes (no máximo 4 por linha, para a imagem não
  encolher), enquadramento fixo na animação inteira, rastro da mão, do pé e da ponta da arma, chão de 25 cm,
  esqueleto com o osso reprovado em vermelho, mão e pés de perto; estilos **material**, **barro** (só a
  forma) e **anime** (dois tons e contorno).
- **`edit_motion`** e o **Estúdio 3D** na janela (estação Movimento, three.js dentro do app, sem
  internet): ver de qualquer ângulo, tocar, quadro a quadro, ossos e rastro, girar um osso (arrastando ou
  de 5 em 5°), espalhar o ajuste nos vizinhos, gravar por cima ou como animação nova; o Blender aplica e
  confere de novo. **Provado de ponta a ponta** (Chromium + API + Blender): o que o estúdio mostra antes de
  gravar é o que o Blender grava, diferença máxima **0,04°** nos quadros 6 a 18.
- **`create_garment`** (roupa e armadura separadas, nascidas no corpo do manequim): casca (da pele da
  região, alisada, afastada, com espessura, borda e subdivisão; `convexa` para elmo, ombreira, braçal,
  greva, joelheira, sabatão e capuz), faixa (cinto, gola, punho pelo contorno real), saia (pelo contorno,
  abrindo, com fendas, abertura de capa, dobras e barra em ponta) e adorno colado na superfície (cruz,
  fivela, visor). Cota de malha com textura de anéis de verdade (imagem, vai no glb). Orçamento de
  triângulos por parte e no total (220 mil). Imagens: sozinha e no manequim de barro (frente, lado, costas
  em ortográfica e o tronco de perto). `create_character` com `roupa: {estilo: "manequim"}` faz o corpo sem
  roupa e com a pele inteira.
- **Vestir de verdade** (`dress_character`): cada parte da roupa é uma peça inteira (as ilhas do UV no
  mundo picavam a peça em centenas de "placas": era a cunha no cotovelo); placas convexas ficam rígidas no
  osso; saia e capa são pano solto (seguem o quadril, 40% das pernas; a barra que roça o chão não conta
  como "corpo no chão"); adorno colado copia os pesos da peça dele (a cruz anda com a saia); **a pele
  coberta pela roupa justa sai** (como nos jogos: não fura a cota no movimento).
- **Punho fechado** nos golpes (`apply_motion` `punho`, padrão nos golpes): a captura do ACCAD não tem
  dedos e o soco saía de mão aberta.
- **3D pela IA no processador** ao lado do motor Vulkan (RX 580): pasta e porta próprias (antes um
  apagava o outro). No nível **Máximo**, o TRELLIS.2 roda o fluxo inteiro no processador (até 14 h, uma
  noite); nos outros, o reduzido (2 a 4 h).
- **Blender 5.3.0** (o mais novo; saiu também o 5.2.5 LTS): baixado e conferido pela soma; a suíte `forja`
  (14/14) e a cadeia inteira da Etapa 2 passaram nele com o mesmo resultado do 5.2.4. **A Fornalha agora
  baixa o 5.3.0** (Máquina → Programas; soma SHA-256 publicada conferida); o CI baixa e prova no Windows e
  no Linux. Os scripts continuam rodando no 5.2 (quem já tem não precisa trocar).
**Etapa 2 — a cadeia pelas ferramentas de verdade (CLI/MCP):** manequim (`create_character`, manequim) →
templário da referência em 23 partes (`create_garment`: cota, mangas e calça de malha, coifa, saia de
malha, sobreveste com fendas e barra em ponta, dois cintos com fivela, cruzes, ombreira, braçais,
manoplas, joelheiras, grevas, sabatões, elmo com visor, capuz, capa) → `dress_character` (12 placas
rígidas, 13 panos, 12,7 mil vértices de pele escondidos) → `check_motion` com correção (**15 de 15**) →
`apply_motion` com o cruzado e o gancho de captura real do ACCAD (golpe recortado, punho fechado,
**aprovados**) → `show_motion` (material e anime). Olhado quadro a quadro: sem pele furando, cruz e
placas inteiras, punho fechado, pés no chão. **Falta em relação à foto:** lâminas da ombreira, cintos
cruzados, rebites e o metal com marcas de uso (a forma está lá; o detalhe fino é o próximo passo, e no
caminho do 3D pela IA/API).

### Rodada da tarde (26/11): armadura detalhada no manequim, movimento coerente, Joel mais perto
Pedido do criador (vendo o painel do Joel e a referência do templário): nada medíocre; a armadura no nível
alto que a ferramenta já fazia (o templário do 3D pela IA de 23/11), vestida no manequim e testada em
movimento, com as costas detalhadas; o movimento coerente; o Joel mais perto.
- **`create_skeleton` com o caminho de jogo:** com os pacotes, a malha de fora (TRELLIS.2, API, artista)
  recebe o **manequim do MakeHuman encaixado dentro como molde** (`fc_molde`): o mesmo esqueleto de jogo
  com dedos (57 ossos), pesos, capa com molas, saia, captura de movimento, conferência e correção, arma na
  mão (`arma`), vídeo. `simples: true` volta ao esqueleto de 23 ossos. Provado com o templário do 3D pela
  IA (artefato do CI de 23/11, 200 mil → 61 mil triângulos): **15 de 15 animações aprovadas**.
- **Pé travado que não segurava** (achado no andar do templário: 11 cm escorregando depois de 3 rodadas):
  o travamento agora é o último passo da correção (a passada final de trancos e o "assentar no chão"
  desfaziam) e se repete até estabilizar (a fase de apoio cresce quando o pé trava). A régua do chão
  ignora o pano solto (barra da saia e capa, que são assadas depois).
- **Manchas nas costas da malha da IA:** a IA vê só a frente no conceito e inventa as costas; no pano
  claro de trás, o que é bem mais escuro que a vizinhança vira a cor do pano (a frente não é tocada).
  No templário: 12 mil texels limpos na capa.
- **Golpes coerentes:** os de espada da biblioteca CC0 (UAL2) são estilizados — conferido no boneco
  original: estocada quase sentada, "defesa" de braços abertos — e no templário pareciam errados. Agora,
  com o pacote ACCAD, quem luta com espada, machado, martelo ou adaga recebe golpes de **captura real**
  na base de luta: gancho → corte horizontal, uppercut → corte subindo, cruzado → estocada, bloqueio alto
  → aparar com a espada (`golpes: "luta"`, padrão; `"biblioteca"` volta aos CC0). Conferidos e aprovados.
  Crédito ACCAD (CC BY 3.0) no recibo.
- **Joel:** controles novos `pele` (sardas, manchas, poros, rugas, bronzeado), `cabelo.rente` (encosta o
  penteado na cabeça medindo a distância até a pele) e `grisalho` no cabelo e na barba (antes saía 70% de
  fio branco pela idade). Com o formato do rosto pelos alvos (rosto mais longo, olhos fundos, sobrancelha
  pesada, nariz, maçãs) a 6ª volta ficou bem mais perto no rosto, cabelo e barba (diferença de cor 0,074
  no meio corpo). **A jaqueta não chega:** casca sobre o corpo (sem volume, dobra, costura). O caminho
  para roupa nesse nível é o do templário (conceito → TRELLIS.2 → manequim como molde): disparado no CI
  (`ComfyUI 3D`, ~4 h no processador) com um pedido de texto de jaqueta de camurça, camisa jeans e barba
  grisalha (sem copiar o personagem).

### Rodada da noite (25→26/11): cabelo realista, barba, controles finos, referência e liberdade
Pedido do criador: cabelo e barba no nível da referência (Joel, TLOU2) sem preset; a IA com mais liberdade
para chegar perto de qualquer referência (personagem, arma, casa, mundo); coerência entre tudo; não aprovar
nada medíocre. **Feito aqui** (Linux, sem placa; testes `forja`, `geracao`, Teste Bruto):
- **Cabelo** (`fc_cabelo.cards_guiados`): mapa de normais dos fios no atlas, tom por card (cor de vértice
  "Col"), volume e mechas (agrupamento), camada interna densa (35%), ondas, frizz e fios soltos, direção do
  penteado (`saindo` da coroa, `para_tras`, `para_frente`) e fluxo pela textura do pacote com confiança (a
  coroa do comprido não quebra mais). Base mais escura **assada na imagem** (o nó de multiplicar não ia
  para o glTF: aparecia mancha laranja na coroa). Couro pintado só debaixo do penteado, nunca na testa (a
  faixa encardida de borda irregular sumiu em 26/11) nem na nuca/ombros. Godot: `cabelo.gdshader` com
  `normais` e `COLOR`.
- **Barba** (`fc_cabelo.barba_em_cards`): atlas próprio (fios mais grossos e ondulados), máscara suave
  pela malha, densidade por cm², redemoinhos, 3 camadas, pesos da mandíbula. `barba`: cheia ou curta
  (cards), rala (pintada na pele, com a cor da barba).
- **Controles finos no `create_character`** (por parâmetro, não preset): `cabelo` (penteado da lista do
  pacote, cor, volume_cm, agrupamento, ondulacao, frizz, densidade, direcao), `barba` (tipo, cor,
  comprimento_cm, densidade, ondulacao, volume), `idade` em anos, `genero`, `corpo_humano` (altura, peso,
  musculo, proporcoes), `rosto` (alvos do MakeHuman), `cor_olhos`, `sobrancelha`, `referencia`. O que a IA
  pede vale mais que o padrão do tipo (zumbi com barba pedida fica com ela). Testes de unidade.
- **`compare_reference`** (MCP, `fc_comparar.py`): referência × resultado lado a lado (modelo renderizado na
  mesma vista ou captura da engine), paleta das duas, diferença de cor, proporção da silhueta,
  enquadramento corpo/busto/rosto, dica. `create_character` e `generate_3d` com `referencia` já devolvem a
  comparação. Teste com Blender: cor perto × cor longe.
- **Montagem livre por peças no `generate_3d`** (`fc_pecas.py`): caixa com chanfro, cilindro, esfera, torno
  (perfil girado), extrusão de contorno com **gume** (lâmina que afina até o fio), tubo por pontos (sem torcer:
  transporte paralelo), rotação, espelhar, materiais com tipo PBR. Arma de pé com encaixe na origem; objeto
  no chão. A IA monta a forma da referência e ajusta pela comparação. Provado: espada longa, machado
  barbado, casa de pedra (imagens na sessão). **Mapa:** `regioes[].casas` faz a vila usar as casas montadas
  (teste: a vila usa `casa_teste` e avisa a que falta).
- **Visual anime pela bíblia** (`guia_visual.render = "anime"`): no jogo, personagens, armas e construções
  ganham luz em faixas (sombra puxada para a cor escolhida), brilho de borda, especular recortado e
  contorno (`anime.gdshader` + `contorno.gdshader`, trocados em `fisica.gd`/`principal.gd`); o relatório
  do `run_test` traz `visual`. Provado aqui na Godot 4.6.1 (Xvfb, compatibilidade): 149 materiais trocados,
  0 erro de shader, capturas com o contorno. Para referência anime: o personagem pela imagem (TRELLIS.2 na
  NVIDIA ou API paga) ou o humano com os controles, e o render anime.
- **Pedidos 10 a 12 da Erethea (26/11) atendidos:** (10) a Fornalha só deixa de rodar o `montar.gd` quando
  a Erethea diz `monta_cenas` **e** está com o mesmo projeto aberto (o último "ola" vale); (11) a linha
  `FORNALHA_MONTAR {"ok","cenas","erros"}` continua no fim, com os caminhos que o `montar.gd` salva;
  (12) `directional_shadow_blend_splits = true` no sol do mapa.
- **Cabelo (26/11, manhã):** com direção pedida (`para_tras`/`para_frente`) os fios seguem o rumo penteado
  deitado na superfície (o UV/textura do pacote só dá variação): acabou o "rabisco" de fios cruzando em
  zigue-zague. Fio grisalho mais fino. Camada de baixo com a borda sumindo aos poucos. **Barba:** cards
  mais finos e densos (26/cm²), raiz estreita e ponta afinando (sem "lasca" de borda reta), deitados na
  borda: deixou de parecer palha colada. Nível leve (sem pele em alta): o cabelo do pacote sai limpo
  (preso à cabeça, não à mandíbula) e denso.
- **Roupa moderna** (`roupa.estilo = "jaqueta"`): camisa de brim com colarinho e botões de pressão, jaqueta
  de couro fosco (camurça) aberta, gola de tecido grosso, bolsos com aba no peito, jeans e botas. `roupa`
  virou controle do `create_character` (estilo + cores). Teste no CI (`roupa_moderna_de_jaqueta`).
- **Comparação melhor:** enquadramento `meio_corpo` (cabeça à cintura), braços baixados da pose T antes da
  foto, fundo com faixa preta de cinema reconhecido (a paleta da referência deixou de pegar o fundo).
- **Manequim do Joel (pedido do criador, 26/11):** feito só com os controles (idade, penteado, cor, barba,
  cenho franzido e olhar apertado pelos alvos de expressão, jaqueta) e 4 voltas do ciclo de comparação
  (diferença de cor 0,136 → 0,088). Painel em `scratchpad/manequim4/painel_joel.png` (a imagem do Joel é
  só referência de teste, não entra no repositório). **Nota honesta:** cabelo ~60/100 (penteado e grisalho
  certos, mas volumoso demais nas têmporas e sem mecha caindo na testa), barba ~60/100 (forma e grisalho
  certos, menos densa e definida), rosto/expressão ~45/100 (o rosto base do MakeHuman não é o do Joel;
  pele lisa demais), roupa ~35/100 (a ideia certa, mas casca sobre o corpo: sem costura, dobra e volume de
  pano). É nível de NPC de jogo indie/AA, não de herói AAA. Para chegar perto do AAA faltam: roupa com
  malha própria (TRELLIS.2/API na NVIDIA ou simulação de pano + escultura), cabelo fio a fio (Erethea #40)
  com o groom da Fornalha, e pele escaneada.
- **Jogo de prova (Etapa 3, item 4), rodado aqui em 26/11** (`testes/mcp-e2e/jogo_de_prova.mjs`, só pelo
  MCP, nível qualidade): projeto com o guia → espada e casa montadas por peças → herói com barba, idade e
  penteado → três inimigos (orc, zumbi, orc-2) → mapa (vila com a casa montada, floresta, cripta, rio)
  aprovado nas medidas → duas músicas e os efeitos → cena curta de 3 linhas → montar → `run_test`: passou,
  andou, inimigo perseguiu e caiu (física), 3 inimigos, cena curta tocada, 139 FPS no modo sem janela,
  todo arquivo com recibo. **Não provado aqui:** as fotos de cada região (nesta máquina sem placa a janela
  com render por software passa do tempo-limite com 4 personagens realistas e cai para o modo sem janela;
  ficaram 4 capturas) e a dublagem com boca (sem o Ignis aqui, a cena saiu só com legenda). No PC com placa
  e o Ignis aberto: `FORNALHA_PROVA_VOZ=1`. **Achado e corrigido pelo jogo de prova:** sem o Ignis e sem
  nome, todo inimigo virava "Inimigo" e o segundo apagava o primeiro; agora sai com o nome do tipo e
  número.
- **Teste Bruto** verde nos 4 casos (protagonista, inimigo, zumbi, dragão). Consertos: régua de "cabelo em
  camadas" aceita o caminho guiado; cobertura do couro medida na pose de descanso (o zumbi curvado tirava
  os pontos da malha dos raios e reprovava sem motivo).
**Falta provar:** cabelo e barba no Forward+ com TAA numa placa e a **aprovação do criador** comparando com
a referência; mola nas mechas.

### Etapa 1 — bancada de movimento (25/11, em andamento)
**Feito e provado aqui** (Linux, Blender 5.2.4, sem placa; testes `cargo test --test forja`):
- **Conferência do movimento** (`fc_conferir.py`, MCP `check_motion`): por animação mede torção de osso
  além do natural (braço virado), cotovelo/joelho ao contrário ou de lado, tranco (osso que vira de um
  quadro para o outro), corpo sólido (cápsulas por osso: braço no tronco, pernas se cruzando), pé
  escorregando (acha sozinho a velocidade do chão: captura no lugar ou parada), corpo abaixo do chão ou
  flutuando. Vale para o esqueleto de jogo, o da Forja e as criaturas. Devolve números, o pior quadro e
  imagem com os ossos ruins em vermelho.
- **Correção automática** (`fc_corrigir.py`), em até 3 rodadas: trancos, dobradiças endireitadas (o osso
  de cima gira no próprio eixo, sem salto entre quadros), torção da mão passada para o antebraço com
  limite, torção limitada, membro afastado do corpo, **pé travado no chão por IK** (o ponto que toca o
  chão; o pé pode girar na ponta) e quadril assentado. Roda sozinha no fim do `create_character`
  (humano, malha da IA, criaturas e dragão): o templário sai com as 15 animações aprovadas (antes: 13 de
  15 reprovadas na régua nova; rolamento e morte entravam ~70 cm no chão). Custa ~20 s a mais.
- **Banco de movimento** (`fc_banco.py`, MCP `list_motions`, `apply_motion`, `import_motion`):
  Quaternius (89 clipes), **ACCAD** (pacote novo `accad`, 299 BVH, CC BY 3.0, com socos, chutes,
  bloqueios, esquivas, passos), **100STYLE** (pacote `100style`, 1,5 GB, CC BY 4.0) e o que a pessoa
  trouxer (Mixamo, CMU, própria) em `Motion/<fonte>/`; etiquetas em português; catálogo guardado.
  `apply_motion`: retarget **por pose** (a fonte é posta na pose de descanso do alvo osso por osso; BVH de
  descanso esquisito é calibrado pelo quadro mais parecido com o descanso do alvo — acabou o pescoço
  torcido 180° do ACCAD), começa de frente e no centro, `ciclo` acha o laço numa tomada longa, `no_lugar`,
  recorte e velocidade; depois confere e corrige. Provado: chute circular, soco e corrida do ACCAD no
  templário, aprovados, com vídeo.
- Licenças conferidas nas páginas: ACCAD CC BY 3.0 (crédito "Open Motion Project by ACCAD/The Ohio State
  University"), 100STYLE CC BY 4.0 (crédito "The 100STYLE Dataset - Ian Mason"); créditos voltam no
  resultado do `apply_motion`. **Mixamo:** o criador autorizou em 25/11 ("Mixamo pode usar"); a página da
  Adobe recusou a leitura automática, então entra como `captura-mixamo` com aceite da pessoa pela janela
  (regra do CLAUDE.md), arquivos trazidos com a conta Adobe dela (`import_motion`).
- **Tronco (25/11, achado pelo criador no vídeo da corrida):** a corrida do ACCAD saía com o peito
  girado e a barriga torcida e a régua tinha aprovado (ela não media o tronco). Causas: (1) o quadril era
  alinhado pela direção quadril→coluna, que no MakeHuman já é inclinada 24°: todo personagem saía com o
  quadril girado (Quaternius também); agora é pela vertical; (2) o BVH era calibrado por um quadro do
  próprio clipe (o corredor inclinado virava o "normal"); agora pela pose em pé da mesma sessão de
  captura (ACCAD `Male2_A1_Stand`). A conferência ganhou a medida do tronco (giro do peito em relação ao
  quadril até 55°, dobra até 75°): a corrida foi de 86° de dobra para 17°. **Regra:** "aprovado" quer
  dizer que a régua não achou o que ela mede; não quer dizer pronto. Pronto só depois de olhar o vídeo
  (e, no fim, o teste do criador).
- **Esqueleto editado pela IA** (`fc_esqueleto.py`, MCP `show_skeleton`, `edit_skeleton`): imagem
  (frente, lado, cima) com a malha clara e os ossos coloridos e numerados, lista com avisos (osso que não
  mexe nada, longe do corpo, lados diferentes); mudanças mover/criar/apagar/renomear/pai/espelhar pelo
  nome ou número; pesos refeitos só perto do que mudou. Ossos `mola_<grupo>_1..N` viram mola na
  Godot/Erethea (`movimento.gd`), com rigidez por grupo (cabelo, cauda, asa).
- **Roupa por cima** (`fc_vestir.py`, MCP `dress_character`): a roupa/armadura recebe os pesos do corpo
  que já se mexe; peça pequena de um osso só fica rígida nesse osso (teste: placa do peito no `Chest`,
  braçadeira no `LeftLowerArm`), pano grande dobra; a conferência roda com a roupa.
- **Estação Movimento na janela**: conferir e corrigir, ver o esqueleto, banco com etiquetas/licenças e
  "Pôr no personagem", vestir.
- **Visual novo da janela (25/11, pedido do criador):** clássico/premium — Cormorant Garamond (OFL, dentro
  do app) nos títulos e números, versalete nos rótulos, latão nos filetes, brasa só na ação principal;
  temas Forja (escuro), Pergaminho (claro) e **Preto e branco** (escuro ou claro pelo sistema), em
  Ajustes → Visual. Só aparência: os ids e o app.js são os mesmos.
- **Erethea é a engine padrão** dos projetos novos (decisão do criador); sem ela instalada, a Fornalha usa
  a Godot e avisa. O CI da Fornalha ainda testa na Godot 4.6.1; a Erethea (fork da 4.8 beta) está sendo
  compilada aqui para rodar o mesmo teste nela.
- **Provado na Erethea (25/11):** a Erethea do `main` (commit c4993bf, base Godot 4.8-beta4) foi compilada
  aqui (Linux, editor, sem placa: `erethea.linuxbsd.editor.x86_64`, "Erethea Engine v4.8.beta"). Com
  `FORNALHA_TESTE_ERETHEA`, os testes de engine da Fornalha passam nela (6 de 6) e o templário realista
  (MakeHuman, captura, IK dos pés, olhar, golpe andando) roda: andou 7,77 m, pés parados ≤ 1,3 cm, 0 erros
  e 0 avisos da engine. O `run_test` na Erethea agora roda os dois testes (o `--agent-test` dela, com
  desempenho e avisos, e o da Fornalha, com o jogador andando e o inimigo reagindo) e junta. O aviso da
  4.8 sobre ponto do BlendSpace sem nome foi corrigido (`_ponto_no_blend`, que continua valendo na 4.6).
  Desde 27/11 a Erethea tem instalador público (Windows, 1.0.2): a Fornalha baixa e instala pelo botão
  (Máquina → Programas, SHA-256 do `digest` da release conferido) e o CI do Windows roda os testes de
  engine também nela (`FORNALHA_TESTE_ERETHEA`), além da Godot 4.6.1. No Linux ainda não há build público.
Falta na Etapa 1: o CI das gerações verde no Windows e no Linux, e o teste no PC do criador.

### Teste no PC do criador (RX 580 2048SP, Windows 11, 25/11) — relatório da sessão local
**Provado na placa de verdade:** detecção (8170 MB, nível Leve, Vulkan sim); motor de imagem pelo Vulkan
instalado pela Fornalha sem Python/Git (149 s) e gerando **na placa** (13 imagens de 1024 px, 353–467 s
cada; GPU Compute 60–106%, VRAM até ~7,5 GB); bancada de movimento (templário humano com espada, 15 de 15
aprovadas com 9 corrigidas sozinhas; `apply_motion` do chute do ACCAD aprovado sem correção, com vídeo); o
jogo na Godot 4.6.1 em **modo normal a 74,4 FPS** sem vídeo (0 erros; IK dos pés ≤ 0,08 cm); **Teste
Bruto nível Qualidade passou** (72 min). Não testado lá: `cargo test` (o Smart App Control do Windows 11
barra os binários de teste sem reputação), Erethea (não instalada no PC), Teste Bruto Máximo.
**Corrigido depois do relatório (25/11):**
- 3 imagens por personagem (~20 min na RX 580) sem guiar o 3D: o motor Vulkan contava como "3D pela IA
  disponível". Agora a folha de modelo e o conceito para a malha só saem quando o 3D pela IA roda de verdade
  (API ligada, ou ComfyUI com o aceite do DINOv3); no 3D da Forja sai só o conceito (`folha_de_modelo`
  força).
- Prompt do conceito: o estilo vem do guia visual, senão do estilo do projeto ("realista" deixa de virar
  "estilizada"); sem "Paleta: ." vazio; conceito avulso de personagem pede um único personagem de corpo
  inteiro (saíam seis cavaleiros numa mesa).
- Vulkan sem memória de vídeo (`ErrorOutOfDeviceMemory`, 2 imagens do caso inimigo com o Ignis reabrindo):
  espera, reserva de novo e tenta mais duas vezes (a última em 768 px); o Teste Bruto passa a reprovar o
  caso quando o motor existe e a imagem falhou ("imagens do motor sem falha").
- `check_motion` "todas" mostra até 24 animações (mostrava 12); `list_motions` acha pela etiqueta em
  português ("chute" achava 0).
- `run_test` avisa quando nenhum inimigo reage; `FORNALHA_TESTE_COM_PLACA=1` roda o teste de engine com a
  placa (era sempre o modo de compatibilidade); TESTE_DO_CRIADOR com o aviso do Smart App Control.
**Ainda aberto do relatório:** a VRAM do sd.cpp esvazia e enche ~5 vezes por imagem com pouca RAM livre
(medir com mais RAM ou deixar o `sd-server` aberto); vídeo e imagens do Blender no processador (na RX 580 o
Cycles não usa a placa; avaliar EEVEE com placa); assinatura dos executáveis (Fase 5) por causa do Smart
App Control. **Resolvido:** QA do templário com 7 faces degeneradas e pés −2,7 cm (o `acabar_malhas` tira
as faces de área zero e põe o personagem no chão antes do QA; conferido aqui: QA tudo ok).

### Etapa 2 — cabelo médio e comprido: cards guiados (25/11, noite)
- **Caminho novo** (`fc_cabelo.cards_guiados`): o cabelo do pacote MakeHuman (CC0) guia a forma e a direção
  dos fios (pelo UV dele) e vira a camada de baixo (mais escura e densa); por cima, cards traçados SOBRE a
  superfície dele, da raiz à ponta, com o atlas de mechas da Fornalha (3 camadas, raiz fina na risca, leve
  torção, ponta afinando). Nada espeta para fora do penteado; a costura do UV (a risca) não vira emaranhado.
  Os pesos vêm da malha-guia, limpos (só cabeça, pescoço, costas e clavícula: o pacote punha braço, quadril e
  coxa nas pontas do comprido). Padrão no caminho de qualidade para médio e comprido
  (`"cabelo_em_cards": false` volta ao do pacote); o curto segue o caminho fio a fio de antes.
- **Medidas novas na régua (QA):** "cabelo preso só à cabeça, pescoço e costas" e **couro aparecendo pela
  opacidade** (cada raio atravessa as camadas somando o alfa da textura até a pele, só onde o penteado cobre).
  Conferida a régua: cabelo ralo de propósito reprova (90% de couro aparecendo); o do pacote sozinho 0,7%;
  com os cards 0%. Comprido: 500 cards, 61 mil triângulos, 73 cm de média; médio (bob01): 21 mil.
- **Visto:** render do Blender (frente, lado, costas) parece cabelo de verdade; na Godot (compatibilidade,
  sem placa) forma e cor certas, mas granulado pelo alfa por pontilhado (sem TAA). **Falta:** ver no
  Forward+ com TAA numa placa, cabelo em movimento (mola nas mechas), barba pelo mesmo caminho, e a
  **aprovação do criador** (curto, médio, comprido e barba) — regra do plano. O bob01 do pacote cobre um olho
  (é o penteado dele); para personagem de jogo, o bob02 ou outro.

### Etapa 2 — bancada de mapa (25/11)
- **`generate_map`** (MCP e CLI): a IA escreve o plano (tamanho, relevo, clima, hora, regiões com centro ou
  posição, rio, estradas, início); sem plano usa o último (`World/mapa/plano.json`) ou as áreas da bíblia.
  O Blender (`fc_mapa.py`, numpy) faz: relevo por ruído e cristas com borda irregular que fecha o mapa,
  **erosão hidráulica** (gotas em paralelo), morro da montanha, masmorra cortando o pé de um morro,
  patamar plano da vila/arena, **rio que só desce** (segue o terreno baixo, serpenteia, foge da vila e do
  lago, margem sem degrau), **lago de margem torta**, **estradas por A\*** com rampa limitada (curvas para
  subir), presas ao chão das regiões, com **ponte** de margem a margem (tabuleiro, postes, corrimão, pilares),
  **chão pintado** (grama, terra, rocha, areia ou neve) por inclinação, altura e água, **vegetação por regras**
  (nada em barranco, na água ou na estrada; floresta densa, bosques, mata ciliar; pinheiros no frio),
  **vila com ruas** (casas dos dois lados, de frente para a rua, praça com poço), morros baixos no horizonte,
  luz e névoa pela hora e pelo clima, e os pontos de foto de cada região (pela estrada, na altura dos olhos).
- **Medidas** com aprovado/reprovado e onde está o problema: área andável, regiões sem ligação (busca a pé
  a partir do início), estradas sem caminho, rampa máxima da estrada, árvores em barranco / na água / na
  estrada, mais árvores perto da água (no chão livre), chão das construções, rio só desce. Devolve também
  `mapa.png` (visto de cima) e duas vistas do Blender (alta e chegada).
- **Engine** (`montar.gd`): terreno com `terreno.gdshader` (4 camadas pela `pintura.png`, texturas CC0 do
  pacote de materiais copiadas com recibo, rocha triplanar, sem repetição aparente), colisão por
  `HeightMapShape3D` (`colisao.res`), água com `agua.gdshader` (cor pela espessura, ondas), construções,
  vegetação em MultiMesh por bloco de 128 m com distância de corte (as posições ficam no `vegetacao.gd`:
  a Godot sem tela não guarda o MultiMesh), troncos com colisão, paredes invisíveis na borda, céu e névoa
  da hora. O `run_test` tira uma **foto de cada região** com o FPS ali (`fotos_mapa`).
- **Provado aqui** (Linux, sem placa): 4 planos × 3 sementes + 8 sementes do mapa pequeno — todos aprovados,
  menos um plano feito à mão com a vila colada no rio (a medida da rampa reprova e diz onde); teste na
  Godot: o jogador pisa no terreno, anda, não cai, sem erro da engine; fotos conferidas no modo
  compatibilidade (software). **Falta provar:** FPS e aparência no Forward+ numa placa de verdade (RX 580 e
  NVIDIA), as texturas do chão no Forward+, e mapas grandes (1–2 km).
- **Masmorra por peças encaixadas** (`fc_masmorra.py`): grade de 4 m com 2 a 4 salas ligadas por corredores,
  paredes com fiadas e coroa de ruína, pilar em cada canto, portal com arco e degraus virado para quem chega,
  tochas, inimigos nas salas e baú na última; cabe no patamar do morro. Sem teto (câmera em terceira pessoa).
- **Janela:** estação **Mapa** (muda tamanho, relevo, clima e hora do último plano, gera de novo ou com outra
  semente, mostra o mapa, as vistas e as medidas). `generate_map` ganhou `mudar` (muda só alguns campos).
- **Ainda não fiz:** grama em tufos, vento nas árvores, árvores melhores (as de hoje são low-poly da Forja),
  masmorra subterrânea (o terreno por mapa de altura não tem buraco), ler mapas do Tilemap 3D do primo.

### Etapa 3 — cena curta como receita (25/11)
- **`create_cutscene`** (MCP e CLI): o roteiro (quem, fala, enquadramento close/medio/aberto/ombro/dois,
  animação, para quem olhar, duração) vira `Cutscenes/<id>.cena.json`; cada fala é dublada pelo Ignis com
  a curva da boca (ou só legenda com `sem_voz`, para rascunho). Quem ainda não é personagem vira aviso.
- **Na engine:** autoload `CenasCurtas` (`cena_curta.gd`): `tocar("id")` põe a câmera no enquadramento
  de cada linha pela cabeça de quem fala, vira os dois um para o outro, toca a animação e a fala (boca pela
  curva, olhos piscando e olhando para quem escuta), mostra a legenda; jogador e inimigos esperam
  (`em_cena`) e o controle volta no fim (sinal `terminou`). O `run_test` toca a primeira cena do projeto e
  tira uma foto de cada linha (`cena_curta` no relatório).
- **Provado aqui:** a cena toca até o fim e devolve o controle (Godot, mapa); no humano realista
  (MakeHuman) a boca acompanha a fala na cena. O personagem procedural da Forja não tem ossos de rosto
  (lá a boca não mexe, e o relatório diz `tem_rosto: false`). **Falta provar:** com a voz do Ignis de
  verdade numa cena completa no PC, e olhar as fotos dos enquadramentos com dois personagens.

### Etapa 3 — guia para qualquer IA em cada projeto (25/11, adiantado)
- Todo projeto novo nasce com o **AGENTS.md** (o padrão aberto que Codex, Cursor, Copilot, Gemini CLI,
  Windsurf e outros leem): Erethea principal + Fornalha ajudante, como conectar os dois MCP (Fornalha
  `127.0.0.1:11480/mcp`, Erethea `127.0.0.1:11481/mcp`), ordem das receitas (bíblia → personagem →
  movimento → roupa → armas/mundo → som/dublagem → montar/testar → licenças) e as regras (licença
  comercial, aceite só pela janela, "aprovado pela régua" ≠ pronto, placa só com prova).
- Ponteiros para quem lê outro arquivo: `CLAUDE.md` (`@AGENTS.md`), `GEMINI.md`,
  `.github/copilot-instructions.md`, `.cursor/rules/fornalha.mdc`, `.windsurfrules`; MCP pronto em
  `.mcp.json` (Claude Code), `.cursor/mcp.json`, `.vscode/mcp.json`, `.gemini/settings.json`; o trecho do
  Codex (`~/.codex/config.toml`) está no guia.
- O bloco da Fornalha no AGENTS.md é marcado e atualizado a cada `open_project` (projeto antigo ganha o
  guia); o que a pessoa escreve fora do bloco e os ponteiros que ela já tinha não são tocados.
- Testado: teste de unidade (`guia::testes`) e o MCP de ponta a ponta (stdio e HTTP). Falta provar com
  cada agente de verdade abrindo a pasta (Codex, Gemini, Cursor) — não dá para rodar aqui.

### Etapa 2 — começo (25/11)
- **Cabelo médio e comprido:** experimento com o caminho fio a fio + cards (opção `cabelo_em_cards` na
  ficha; o padrão continua o cabelo do pacote MakeHuman). Feito: assentamento dos fios que pendem
  (gravidade, comprimento preservado, liso, colisão com cabeça/pescoço/ombros por campo de distância).
  **Ainda feio** (render conferido): os fios longos andam colados no crânio até o queixo (parece puxado
  para trás), poucos caem pela nuca, cards soltos espetados na silhueta, linha da testa serrilhada e uma
  mancha clara no alto. Próximo: raiz descolando com volume, queda começando na coroa, orientação dos
  cards pela superfície do cabelo (não da cabeça), máscara da testa em resolução maior, e as medidas da
  bancada (couro aparecendo, fio atravessando) antes de virar padrão.
  **Rodada 2 (25/11):** os fios agora estão certos (desenhados crus, de frente e de lado): o comprido se
  solta do crânio atrás da orelha e cai como um lençol; queda em uma passada só (cada ponto segue o
  anterior, vira para baixo e contorna a pele); "dentro" do corpo só vale perto da pele (longe dela o
  sinal do campo era lixo e fazia laços); fio que sai da grade da cabeça solta em vez de ser puxado
  (eram os fios disparando para trás). Cards do comprido: mechas agrupadas pelo caminho inteiro, card no
  fio-guia, orientados para fora do eixo da cabeça, menos cards e mais largos, normais de cápsula.
  **Ainda não está aceitável** no render: sobram lascas claras/acinzentadas em volta (não é a normal;
  suspeitas: variantes claras do atlas nas bordas, alfa visto de lado), cruzamentos no alto da cabeça,
  e a linha da testa serrilhada. Continua atrás de `cabelo_em_cards`; o padrão segue o cabelo do pacote.

## Situação (21/11/2026, fim da tarde)
**Fases 0 a 4 implementadas e testadas sem placa de vídeo; gerações de verdade provadas no CI
do Windows e do Linux.** Falta o teste do criador na máquina dele (TESTE_DO_CRIADOR.md) e falta
provar, numa placa NVIDIA de verdade, os três modelos de placa (TRELLIS.2, UniRig, HY-Motion).
Fase 5 (venda e atualização privada) não começou: só quando o criador pedir.
O app é para **Windows e Linux** (nada específico do Matsu OS, a pedido do criador).

| Fase | O que entrega | Situação |
|---|---|---|
| 0 · Base | Bíblia, recibos, placa e 4 níveis, API local e MCP | pronta |
| 1 · Primeiro personagem | Conceito (Ignis), 3D com esqueleto e animações (Forja no Blender), engine | pronta sem placa; TRELLIS.2/UniRig ligados, falta prova em placa NVIDIA |
| 2 · Mundo, armas e estilo | Blockout pela bíblia, armas na mão, objetos com colisão, checagem do guia visual (cores) | pronta; checagem de forma/conteúdo espera o modelo de visão do Ignis |
| 3 · Áudio | Efeitos por evento, música por área em laço, dublagem pt-BR (Chatterbox no Ignis) e boca | pronta |
| 4 · Agente completo | 33 ferramentas no MCP, "crie um inimigo novo" testado na engine, pedido livre pelo cérebro, fila da noite | pronta |
| 5 · Venda | Trailer, chave de ativação, atualização privada | não começou (só quando o criador pedir) |

## Rodada de qualidade (Fornalha 3D, 21/11/2026, a pedido do criador)
Meta do criador: personagens, armaduras, armas, cenário e movimento no nível das referências
(templário, cavaleiro de placas, rosto realista, captura de movimento fluida tipo GTA/Resident Evil).
- **Pacotes de conteúdo CC0** (Máquina → Pacotes, ou `fornalha-cli baixar-pacote`): MakeHuman
  (malha base, formas, esqueleto de jogo, pele, olhos, cabelo), Quaternius Universal Animation
  Library 1 e 2 (89 animações de jogo) e ambientCG (texturas PBR e céus HDRI). Baixam **só no clique
  da pessoa**; o núcleo continua sem HTTPS de saída (o download é um script Python à parte).
- **Humano realista**: corpo e rosto do MakeHuman lidos por código próprio (o código do MPFB não roda;
  a sessão barrou executar extensão baixada e o caminho por dados é mais seguro), pele com SSS e poros
  no render, olhos, sobrancelhas, cílios, dentes, cabelo, esqueleto de jogo (nomes Unreal) e pesos.
- **Roupa medieval PBR**: cota de malha, sobreveste com cruz, cinto, botas, luvas, capa com pregas.
- **Armadura de placas** (`cavaleiro_placas`): placas rígidas por osso, superfície convexa sobre o
  corpo, borda chanfrada, lâminas com rebites (ombreiras, faldas, sapatos, dedos), elmo com fendas e
  respiros; espada longa com lâmina em losango e escudo de pipa com a cruz.
- **Movimento**: retarget de captura (Quaternius; também lê Mixamo e CMU em BVH) entre poses de descanso
  diferentes; 15 animações por personagem. No jogo: sequência de golpes com memória de comando, pique,
  no ar e aterrissar, **capa simulada por mola** (SpringBoneSimulator3D) e **ragdoll** na morte.
- **Render do jogo**: céu HDRI, AgX, SSAO/SSIL, SDFGI, névoa volumétrica e TAA (Forward+).
- **Janela**: nome exibido Fornalha 3D, pacotes em Máquina, visualizador 3D girável na Galeria.
- Provado aqui: personagem realista criado pelo MCP, montado na Godot 4.6.1 e testado (0 erros, o
  jogador andou ~12 m, inimigos derrotados caindo pela física, "pode vender").
- **Armadura, segunda passada** (commit d9165a5): contorno das placas alisado e **borda virada**;
  placas "moldadas" (forma lisa de metal batido, sem anatomia); **elmo armet** (viseira em bico,
  fenda, respiros, pivôs) e **elmo de barril**; a armadura vira **uma malha com atlas** e o desgaste
  (quinas polidas, fuligem, ferrugem, oclusão entre placas) é **assado** em cor, rugosidade e normal,
  então o glb e a engine recebem o mesmo que o render. Estilo **templário** (cota inteira, sobreveste
  longa com cruz pátea costurada, cintos com fivelas de latão, placas nos membros, manto). Câmera por
  cima do ombro. Provado aqui: o templário criado pelo MCP rodou na Godot (passou, 0 erros).
- **Avaliação honesta do criador (21/11):** ainda está **muito abaixo** das referências AAA (templário
  branco, rosto Snappers, velho). Código sozinho no Blender não chega lá; o caminho combinado é:
  1. **por etapas**, cada parte levada ao máximo e comparada lado a lado com a referência antes da
     próxima: rosto → corpo e pele → cabelo → armadura peça por peça → objetos → cenário/castelo;
  2. peças e texturas de alta qualidade **com licença comercial** (o criador autorizou baixar; sem conta
     no Sketchfab, então só fontes sem login);
  3. IA de 3D local quando houver placa que rode (hoje o criador tem RX 580; a NVIDIA ainda não foi
     comprada; também vai testar numa RX 6600 e pensa numa RX 9060 XT 16 GB). Regra do criador:
     "quanto mais forte a máquina, melhor funciona", mas tem de funcionar para todo mundo.

Falta para chegar nas referências (próximas rodadas):
1. **Cenário**: já tem terreno com relevo (colisão acompanha), árvores (pinheiros e folhosas com casca),
   pedras, casas medievais (térreo de pedra, enxaimel, empena, telhado de telha, chaminé, janelas) e tudo
   em PBR com grama, terra, pedra, reboco, vigas e telha. Falta: castelo/muralha, interiores, objetos de
   rua (carroças, bancas), grama em tufos, água e uma vila com ruas em vez do anel atual.
2. **Armadura**: feito na segunda passada (borda virada, moldagem, elmos, atlas com desgaste). Falta o
   nível das referências: gravações, couro e costuras, ombreira de verdade (hoje parece "inflada"),
   manoplas articuladas, sobreveste com caimento de pano de verdade e capuz.
3. **Rosto** (etapa 1 do plano por etapas): detalhe de pele (poros, rugas por idade) assado em mapa
   normal 4K, pele com variação de cor, olhos, barba rala; cabelo melhor.
4. **Mais movimento**: a base saiu na etapa 1.6 (veja "Movimento base" abaixo). Falta: 100STYLE
   (CC BY 4.0, 100 estilos de andar) e CMU (lutas), importar Mixamo baixado pela pessoa, root motion,
   strafe (BlendSpace2D), travamento do pé pela curva de contato.
5. **Máximo com placa NVIDIA**: TRELLIS.2 / Step1X-3D (Apache 2.0) para peças únicas a partir da arte.
6. Futuro (criador): captura de movimento pelo Kinect ou por webcam.

## O que está pronto
- **Núcleo** (`crates/fornalha-core`):
  - `projeto`, `licencas` + `manifest/modelos.json`, `niveis`, `recibos`, `api`, `mcp` (Fase 0);
  - `externas`: acha e roda o **Blender**, a **Godot** e a **Erethea Engine** (caminho escolhido, variável de ambiente, pastas padrão do Windows e do Linux, Steam, PATH);
  - `forja` + `blender/*.py`: a **Forja** — personagem low-poly de 7 tipos com esqueleto padrão (nomes do perfil humanoide da Godot), pesos, arma na mão e 9 animações (parado, andar, correr, pular, atacar, defender, esquivar, dano, morrer); 7 armas e 9 objetos com colisão; mundo em blockout com 15 tipos de área, caminhos e pontos de nascimento; limpar malha de fora; esqueleto em malha de fora; copiar animações; recolorir pela paleta; **assar textura** (cor por vértice → textura, sem o nvdiffrast); **movimento SMPL** → animação no esqueleto padrão; prévia, folha de modelo e vídeo;
  - `engine` + `godot/*.gd`: projeto Godot/Erethea com o código do jogo (jogador em terceira pessoa, inimigo com perseguir/atacar/morrer, HUD, sons), cenas montadas pela própria engine, plugin de ponte no editor, `run_test` (o jogador anda, pula e ataca sozinho; erros, FPS, polígonos, capturas e vídeo); sem tela, roda sem janela;
  - `audio`: síntese de 14 efeitos com variações, compositor de música por situação com laço sem emenda, WAV normalizado e curva da boca;
  - `ignis`: cérebro (ficha e plano em JSON com `json_schema`), imagem (Z-Image Turbo) e voz (Chatterbox) do Ignis 0.4.0;
  - `geracao`: as gerações encadeadas, todas com recibo;
  - `workers` + `workers/*.py`: **modelos de placa** — TRELLIS.2 (imagem → 3D, cor tirada dos voxels e textura assada no Blender), UniRig (esqueleto de criatura), HY-Motion (texto → movimento), cada um num ambiente Python só dele, instalados pela janela ou pela linha de comando; sem placa ou sem instalar, a Fornalha usa a Forja, o esqueleto padrão e a biblioteca;
  - `fila`: **fila da noite** (agora ou das 23h às 7h, uma tarefa por vez, sobrevive a fechar o app);
  - `plano`: **pedido livre** → plano pelo cérebro (conferido contra o esquema de cada ferramenta) ou por regras com o Ignis fechado → fila;
  - `estilo`: **checagem do guia visual** — cores de cada png e glb contra a paleta da bíblia.
- **App** (`app/`, Tauri 2): visual próprio (grafite, cobre e brasa; fonte Archivo), estações Projeto, Forjar (moldes, pedido livre, fila), Galeria (prévias e guia visual), Testar, Licenças, Máquina (placa, programas, modelos de placa, níveis), Agentes e Ajustes; bandeja, janela em processo separado, instância única, `fornalha --mcp`.
- **CLI** (`crates/fornalha-cli`): `mcp`, `servir`, `detectar`, `chamar`, `ferramentas`, `modelos`, `instalar-modelo`.
- **CI**: `ci.yml` (fmt, clippy, testes, MCP com o SDK oficial e o job **Gerações de verdade** no Windows e no Linux, com Blender 5.2.4 e Godot 4.6.1 baixados e artefato com o projeto gerado) e `instaladores.yml`.

## Provado vs. falta provar
- **Provado no CI** (Windows Server e Ubuntu, sem placa):
  - run 44892635516 (commit b8a36cc), job "Gerações de verdade (Windows)": a Forja fez herói, orc, espada e mundo; a Godot 4.6.1 montou as cenas e rodou o jogo — jogador andou 8,17 m, o inimigo perseguiu, **0 erros**, 5 capturas e vídeo; `check_licenses` → pode vender; artefato `geracoes-Windows` com 130 arquivos. O mesmo no Linux;
  - run 44908546429 (commit f2c14c3), tudo verde: os testes dos **workers de placa** de ponta a ponta com modelos de mentira de mesma interface (TRELLIS.2 → textura assada → recibo; HY-Motion → animação nova; verificação "sem nvdiffrast" liberando o TRELLIS.2 em projeto comercial);
  - run 44910393345 (commit 0f6b23f), tudo verde: fila da noite, pedido livre (plano por regras e conferência do plano do cérebro), checagem do guia visual e o pedido livre gerando de verdade pela fila (goblin, lança e música da masmorra) no Windows e no Linux;
  - instaladores (NSIS no Windows; .deb, .rpm e AppImage no Linux) instalados e abertos a cada commit.
- **Provado aqui** (Linux, sem placa): o Ignis 0.4.0 de verdade — voz pela Chatterbox, ficha pelo Qwen3, imagem de conceito pela Z-Image no processador, e o **plano de um pedido livre feito pelo Qwen3 0.6B** (orc → música → montar → testar, com argumentos conferidos); o jogo com janela numa tela virtual; o painel da janela.
- **Falta provar** (só na máquina do criador ou numa placa NVIDIA):
  - TRELLIS.2, UniRig e HY-Motion **de verdade** (instalação, a geração, a orientação da malha do TRELLIS.2, o formato de saída do HY-Motion e se o TRELLIS.2 roda com o nvdiffrast substituído);
  - Erethea Engine de verdade (o CI testa a Godot 4.6.1; a Fornalha procura a Erethea e usa a mesma linha de comando);
  - detecção da RX 580 e da placa nova, bandeja e Aero Snap do Windows 11, memória em repouso, Claude Code do criador.

## Decisões
- Do plano (20/11): nome Fornalha; Windows primeiro, Linux também; repositório público sem licença aberta; engine Godot ou **Erethea Engine** (opção na bíblia e em Máquina).
- Fase 0: porta 11480; projeto nasce comercial; recibos em JSON Lines; aceite de licença e receita só pela janela; nomes das ferramentas em inglês, textos em português.
- Fases 1–4 (21/11):
  - **Forja** no Blender como gerador 3D que roda em qualquer computador (o plano previa só modelos de placa; sem a Forja, a RX 580 não teria 3D);
  - biblioteca de animações **procedural** da Fornalha (no lugar das capturas da CMU, que não entraram);
  - efeitos e música por **síntese própria** quando não há modelo de áudio liberado;
  - **TRELLIS.2 sem o nvdiffrast**: a cor sai dos voxels e a textura é assada no Blender; o nvdiffrast recebe um substituto vazio; em projeto comercial o TRELLIS.2 só entra depois que a verificação da instalação comprova, na máquina, que ele não foi carregado;
  - UniRig só para criaturas que não são humanoides (humanoide usa o esqueleto padrão, que recebe as animações);
  - HY-Motion precisa de CUDA e do aceite da licença da Tencent na janela;
  - fila da noite das 23h às 7h (muda em Ajustes/config), uma tarefa por vez;
  - plano do cérebro sempre conferido: argumento que não existe sai, o obrigatório que falta vem das regras, arquivo que não existe sai, e o que as regras acham no pedido e o cérebro esqueceu entra (ordem: gerar, montar, testar);
  - checagem do guia visual por cor (ΔE em Lab, 40% dos pixels coloridos na paleta); forma e conteúdo esperam o modelo de visão.

## Achado: TRELLIS.2 e o nvdiffrast
Os pesos do TRELLIS.2 são MIT, mas a textura oficial usa o **nvdiffrast** (licença só de pesquisa).
A Fornalha resolve sem ele (veja Decisões) e o catálogo continua bloqueando o TRELLIS.2 em projeto
comercial até a verificação passar na máquina. Outras notas: ACE-Step 1.5 é MIT, mas o repositório
dos pesos ainda não traz o LICENSE; HY-Motion e Hunyuan3D têm a regra de território da Tencent
(não vale na União Europeia, no Reino Unido e na Coreia do Sul).

## Pesquisa de modelos e bibliotecas (21/11/2026)
Feita por um agente lendo as páginas de licença (nada baixado nem executado). Pontos que valem:
- **Corrigido:** o pipeline.json oficial do TRELLIS.2 pede o removedor de fundo **RMBG-2.0 (CC BY-NC,
  não comercial)**; o worker agora força o **BiRefNet (MIT)** e recusa o outro (commit 181708b).
  O DINOv3 que o TRELLIS.2 usa permite uso comercial, mas pede aceite da própria pessoa no Hugging
  Face e o crédito "Built with DINOv3".
- **3D local (só CUDA hoje):** TRELLIS.2 e Pixal3D (MIT, até 1536³ com PBR 4K; oficial pede 24 GB);
  Direct3D-S2, Hi3DGen e TripoSG (MIT, só forma); Hunyuan3D-2.1 (Tencent: não vale na UE, Reino Unido
  e Coreia do Sul); Step1X-3D e MV-Adapter pedem nvdiffrast. Nenhum aberto chega ao Meshy "Flagship".
- **Rig e movimento:** SkinTokens (MIT, 14 GB), Puppeteer (Apache 2.0); **Kimodo-SOMA-RP** da NVIDIA
  (licença aberta comercial, cobre combate, < 3 GB com o texto no processador; falta conferir o
  codificador de texto).
- **Captura de movimento comercial:** CMU, 100STYLE (CC BY 4.0), **ACCAD** (CC BY 3.0, artes marciais),
  Mesh2Motion (CC0), Quaternius (CC0). **Não podem:** Bandai Namco, LAFAN1, ZEGGS, Motorica, BONES-SEED.
- **Bibliotecas:** Poly Haven (CC0; API liberada para uso comercial com crédito "Powered by Poly Haven"
  e User-Agent próprio), ambientCG (CC0), Megascans no Fab (grátis de novo desde 05/11/2026, usável
  fora da Unreal, mas sem redistribuir e pela conta da pessoa).
- **Rosto e corpo:** MHR da Meta (Apache 2.0, 72 expressões FACS), FLAME 2023 Open (CC BY 4.0), ICT
  FaceKit light (MIT), Anny (Apache 2.0), cabeça escaneada Lee Perry-Smith (CC BY 3.0).
- **Nuvem:** Meshy 7.1 (API a partir de US$ 20/mês; no pago o modelo é do cliente), Rodin Gen-2.5
  (até 10M de faces; texto da licença tem um campo vazio). Depende da decisão abaixo.

## Plano em 2 etapas (22/11/2026)
Tudo o que falta (Plano 1, as 3 etapas antigas, a bíblia técnica, o complemento técnico de corpo/
rosto/cabelo/criaturas/teste bruto e os pedidos da Erethea) está em
[docs/PLANO_2_ETAPAS.md](docs/PLANO_2_ETAPAS.md) — a seção "Onde estamos" diz o que está feito, o que
está em andamento e a ordem. Régua técnica: [docs/BIBLIA_TECNICA_AAA.md](docs/BIBLIA_TECNICA_AAA.md).
- **Etapa 1** — Fornalha 3D completa e pronta para o Teste de Fogo na RX 580 (Windows). Em andamento.
  Feito: look-dev/QA, pele 4K, cabelo curto em cards, pano simulado, movimento base (juntado do
  agente), ComfyUI (conector, instalador pela placa, teste real no processador do CI), pedidos 1–7 da
  Erethea, dragão com esqueleto próprio, suíte de Teste Bruto (MCP `run_brute_test`, CLI
  `teste-bruto`, botão Máquina → Teste de Fogo), reserva da placa no Ignis antes do ComfyUI/workers.
  Também: Teste Bruto verde no CI (Windows e Linux), folha de modelo pelo motor de imagem, pano com
  desgaste assado (lama na barra, pingos, sujeira nas dobras, bainha), cabelo mais denso.
  **RX 580 pelo Vulkan (22/11):** o ComfyUI tirou o DirectML em 11/11/2026 (commit c5751c8, "o último
  PyTorch com DirectML é o 2.5") e o teste do CI acusou ("unrecognized arguments: --directml"). A RX 580
  e as outras AMD/Intel sem CUDA nem ROCm agora geram imagem pelo **stable-diffusion.cpp** (MIT) com
  Vulkan, com os mesmos arquivos GGUF do Z-Image Turbo: Máquina → Motor de imagem → Instalar baixa o
  executável (versão fixa master-1045-6225bf8, 30 MB, conferida pelo SHA-256) e os modelos; a Fornalha
  chama o `sd-cli` na hora de gerar (com a placa reservada no Ignis e VAE em blocos em 8 GB). Provado:
  teste com executável falso (argumentos, recibo `z-image-turbo-gguf-vulkan`, folha larga) e o
  executável de verdade no CI Linux (instalado pelo instalador da Fornalha, gerou o templário em 256 px
  em 101 s — no processador: o sd.cpp não usa o Vulkan por software do Mesa) e no CI Windows com o
  mesmo executável que vai para a RX 580 (sem placa, no processador): templário, dragão, castelo e
  folha de modelo de 3 vistas em 512 px, ~14–16 min cada (metade disso lendo os 6 GB de modelo do
  disco a cada imagem — próximo ganho: deixar o `sd-server` aberto entre as imagens). Falta provar: o
  Vulkan numa placa de verdade, a RX 580 (TESTE_DO_CRIADOR 0b).
  **Preparar a máquina (22/11):** Máquina → Programas → Baixar traz o Blender 5.2.4 e a Godot 4.6.1
  para `<dados>/ferramentas` (curl e tar do sistema — no Windows os de System32 —, soma publicada
  conferida: SHA-256 do Blender, SHA-512 da Godot), `fornalha-cli baixar-programa`, e o CI de gerações
  passou a usar esse botão em vez do script. Sem Python no sistema, os downloads de pacotes e do motor
  Vulkan usam o Python que vem dentro do Blender. Provado aqui: download real dos dois no Linux.
  **Zumbi realista (22/11):** tipo próprio "zumbi" (antes virava o esqueleto da Forja) no caminho do
  humano MakeHuman: pele de morto assada (pálida e acinzentada puxando para o verde, veias só em
  algumas regiões, manchas de decomposição e hematomas, olheiras fundas, lábios roxos, sangue
  escorrendo do canto da boca em fios verticais e mordidas abertas com relevo), olhos leitosos com
  vestígio de íris, túnica de linho encardida até a coxa (mais folgada, sem marcar o peito) e calça
  escura com lama subindo, encardido e sangue seco, botas alisadas (antes copiavam os dedos), e as
  animações de zumbi da biblioteca CC0 no lugar de parado/andar/atacar. Entrou como 3º caso do Teste
  Bruto (agora 4 casos), que também passou a conferir que a tela do jogo mostra a cena (variação de
  brilho das capturas). Provado aqui: caso zumbi de ponta a ponta com o jogo na Godot.
  **Mudança de rumo (22/11, pedido do criador):** o 3D feito só no Blender (dragão, personagens)
  ficou abaixo das referências; as imagens do motor de IA estão no nível certo. O 3D passa a sair da
  IA: TRELLIS.2 nos nós nativos do ComfyUI (PyTorch puro, roda até no processador), a partir da
  imagem do conceito e da folha de modelo, por partes (cabeça em close, depois o corpo), e o Blender
  fica com rig, animação e malha de jogo. **O criador aceitou a licença do DINOv3 (Meta) para os
  testes no CI em 22/11/2026** (pela pergunta no chat); no PC dele o aceite é pela janela. A
  Fornalha converte os fluxos oficiais do ComfyUI (formato da interface) para o formato da API com a
  lista de nós do próprio ComfyUI (`comfyui_ui.rs`). Página ao vivo do que falta:
  https://claude.ai/artifact/MGUnTUeKzEvVzYp5TJDLFY.
  **Provado (23/11):** o TRELLIS.2 no processador do CI gerou o templário (200 mil triângulos com
  textura) em 2,5 h, muito parecido com o conceito; a malha recebe o esqueleto de jogo (`fc_rig_ia`:
  juntas pelas proporções medidas na malha, pernas pelos pés, pesos por regiões — mão só no braço,
  capa e saia no quadril com mistura gradual) e a mesma captura de movimento do humano (o criador
  aprovou o vídeo de movimento). create_character usa esse caminho quando o 3D pela IA está
  instalado e aceito (ou a API da Meshy ligada). Olhos e pálpebras do rig do MakeHuman no humano
  (piscar e olhar testados no render) e o modificador "Rosto" na Godot (piscar, olhadas, boca pela
  curva da fala). API da Meshy pronta (desligada por padrão; chave e liga/desliga na janela; teste com
  servidor falso). **Provado (23/11, CI no processador):** o templário da referência do criador
  (conceito pelo motor de imagem → TRELLIS.2 em 3,4 h: elmo, cota, cruz preta na frente e na barra,
  cintos vermelhos, ombreiras, capa longa, espada na bainha) e o dragão (1,4 h: serpe vermelha de asas
  abertas, chifres, cauda enrolada). Os dois ganharam esqueleto e vídeo aqui (enviados ao criador): o templário com o
  esqueleto de jogo e a captura do humano; o dragão com `fc_rig_criatura` (pés pela fatia do chão,
  raiz da asa onde a membrana encosta no corpo, pulso no topo da asa, dedos nos picos mais longe do
  pulso, focinho, topo do crânio, cauda pelas fatias de baixo; serpe ou quadrúpede detectado pelos
  pés; pesos por regiões) e as animações do dragão da Fornalha (bater de asas centrado na pose da
  malha). create_character faz o dragão pela IA quando o 3D pela IA está pronto; senão, a Forja de
  criaturas. Tripo e Rodin prontas como a Meshy. O download do Blender tenta os espelhos oficiais
  (Berkeley, NLUUG) quando o site principal recusa a máquina de nuvem (403 no CI de 23/11); a soma
  SHA-256 é conferida igual.
  **Por partes (23/11):** a cabeça é recortada do conceito do corpo (`partes.rs`: figura pelo fundo
  liso, fundo de cada linha pelas bordas), refinada em close pelo Z-Image (imagem → imagem, denoise
  0,5: mesmo desenho, mais detalhe), vira malha própria no TRELLIS.2 e entra no lugar da cabeça do
  corpo antes do esqueleto (`fc_partes`: escala pela altura do recorte, posição pelo alto da cabeça,
  corte no pescoço). Testado aqui com uma cabeça de escala trocada (a troca acerta sozinha). No CI
  (processador): o recorte e o refino saíram certos (mesmo elmo, mais detalhe no metal, 54 min), mas a
  malha da cabeça estourou as 5h50 do CI (a textura leva ~29 min por passo com a grade cheia). Por isso
  create_character só faz a cabeça por partes com placa (CUDA/ROCm), nos níveis Qualidade e Máximo.
  O pedido com "capuz por cima do elmo" foi reforçado e o motor de imagem ainda põe o capuz caído
  atrás (limite do Z-Image com esse pedido). A arma na malha da IA gira em volta do eixo da mão para a lâmina
  apontar para a frente no parado e no andar.
  **Mais (23/11):** saia pela malha (a barra é achada onde o pano liga as pernas na frente; entre a
  barra e o quadril o pano fica no quadril e a parte de baixo segue as coxas/canelas aos poucos); o
  alisamento dos pesos agora roda (antes falhava calado: o operador pede o modo de pintura de pesos);
  mapa de normais da malha alta assado na leve (malha de jogo); capa com três ossos e mola na Godot
  (SpringBoneSimulator3D com colisão nas pernas, testado sem tela: parada mexe 8 mm, andando fica até
  43 cm para trás e volta); janela com o conceito de corpo inteiro para aceitar ou refazer antes do 3D
  (create_character parar_no_conceito / refazer_conceito); escudo erguido no parado de quem tem escudo.
  Duas mãos no cabo ficou de fora: a captura CC0 só tem golpes de uma mão (precisa de captura própria).
  **Mapa (23/11):** a grama do chão saía branca no jogo (a 1ª cor da paleta do projeto, o creme das
  paredes, tingia a grama): agora a grama e as folhas só pegam da paleta uma cor que seja verde, e
  chão/rocha/casca guardam a cor da foto (tom leve). Chão com cor por vértice (terra batida nos
  caminhos e no largo, grama seca em manchas, baixadas mais escuras) e tufos de grama com vento ao abrir
  o jogo (MultiMesh por blocos de 18 m, some a 48 m). Testado na Godot 4.6.1 (capturas).
  **Movimento para qualquer personagem (24/11, pedido do criador: "tem que funcionar para todos"):**
  o personagem humanoide da IA agora usa o MESMO esqueleto do humano do vídeo aprovado (com dedos):
  `fc_molde` encaixa um corpo-molde do MakeHuman nas juntas medidas na malha e passa os pesos pela
  superfície (com regras de região: manopla justa, capa e saia fora dos braços e pernas, elmo inteiro na
  cabeça). Achado e corrigido: a mão da malha da IA caía na regra da saia (ficava presa no quadril e a
  espada "andava sozinha"). Criaturas de qualquer corpo (`fc_rig_generico`): patas achadas pelos pés e
  seguidas na malha, passada com IK e fases pelo número de patas, coluna e cauda em onda, bote, dano e
  morte; o dragão da IA anda com a mesma passada. create_character aceita `imagem` (PNG pronto, do
  Gemini ou de onde for; vira o 3D sem ser refeito) e `corpo` (auto, humanoide, alado, quadrupede,
  aranha, inseto, serpente). Em prova no CI: fera de quatro patas e aranha gigante pela IA.
  **Braço pelo volume da malha (`fc_eixo`, 24/11):** a malha da IA vem partida nas costuras de textura
  e com normais trocadas; agora ela vira voxels pela paridade dos raios (sem depender de normal), com
  campo de distância até a superfície. O braço é seguido pelo cume desse campo do ombro à ponta da mão
  (antes uma linha reta até a "ponta" das fatias, que no cavaleiro de referência caía na bainha
  pendurada: o osso da mão ficava 10 cm atrás da manopla e o pano ia junto). O volume é dividido entre
  os ossos por divisor de águas (a manopla e a sobreveste encostadas se separam no vale entre elas) e o
  braço fica rígido por segmento, com transição curta no cotovelo e no pulso. Saia: a faixa abaixo da
  barra (que seguia a canela e virava um "lençol" na corrida) entrou na saia, e um osso "saia" gravado em
  cada ação segue o quadril mas fica de pé. **Fera de quatro patas pela IA** (CI, 4,7 h no processador):
  esqueleto achado sozinho, anda, corre e morde (vídeo enviado). O TRELLIS marcou a fera toda como metal
  (o pelo saía prata) e clareou o pelo: o mapa de metal todo em 1 é descartado e a luminância da textura
  é casada com a do conceito (só quando destoa; cores fortes ficam). A aranha passou do tempo do CI no
  processador (só com placa). Falta: projetar o conceito na malha (os tufos da juba ainda saem claros),
  mola da saia na Godot, qualidade da passada da fera.
  Próximo: vídeos do cavaleiro, da fera, da aranha e do dragão; mapa; cabelo; luta.
- **Etapa 2** — depois do Teste de Fogo: mundo, combate, todos os estilos, placas fortes.
Decisões do criador em 22/11: teto RE4 Remake / Elden Ring / Tales of Fantasy (pode levar horas);
foco no Windows; o trabalho segue sozinho entre um limite de uso e outro.

## Pedidos da Erethea para a Fornalha (22/11/2026)
1–7 feitos (commit "Pedidos da Erethea"): `<situacao>.musica.json`; `Sons.tocar_musica(situacao)` com o
grupo `erethea_musica`; `boca.json` com `personagem` e `texto` e `Sons.falar(personagem, arquivo)`;
mandíbula `jaw` e `"boca": {"osso": "jaw", "eixo_modelo": [1,0,0], "graus_aberta": 20}` no
`<id>.forja.json`; campo opcional `acustica` na área; WebSocket `/fornalha/ponte/ws` (e `websocket` no
GET da ponte; com `monta_cenas` a Fornalha não roda o montar.gd); `--agent-test` no run_test (saída 2
cai no teste da Fornalha). Falta o 8 (prévia LibGodot na Galeria), quando a Erethea tiver.
Personagens da Forja simples (não MakeHuman) ainda saem sem mandíbula.

## Movimento base (etapa 1.6, 22/11/2026)
Código novo em `crates/fornalha-core/godot/movimento.gd` (entra no projeto pela lista de scripts e é
usado pelo jogador e pelo inimigo; o caminho antigo por nome fica para modelo sem esqueleto conhecido).
- **Locomoção por AnimationTree feito em código:** BlendSpace1D pela velocidade real (parado → andar →
  correr → pique). A velocidade natural de cada ciclo é **medida nos pés** da própria animação (o ponto
  da sola que está no chão corre para trás na velocidade do corpo): no templário, andar 1,17 m/s,
  correr 6,35 m/s, pique 9,79 m/s; no low-poly da Forja, andar 1,23 e correr 3,02. Os ciclos ficam na
  mesma fase (linha do tempo normalizada, começando com o pé esquerdo na frente) e o ritmo é velocidade
  ÷ distância do ciclo, então a passada não patina. O som de passo sai do ciclo. O corpo ganhou
  aceleração e frenagem (inércia).
- **Camadas:** golpes e defesa da cintura para cima (filtro de ossos a partir da coluna), com as pernas
  seguindo o golpe só quando parado (atacar andando funciona); ações de corpo inteiro (pular, esquivar,
  dano, aterrissar) por cima, com fade; sem ragdoll, a morte fica no estado "morto".
- **Pés no chão:** TwoBoneIK3D (classe da Godot 4.6) por perna, entre dois SkeletonModifier3D próprios:
  raios no calcanhar e na ponta, rampa × degrau (a diferença de altura que a inclinação não explica é
  degrau), tornozelo girado para a normal, pelve descendo pela diferença; liga parado ou andando devagar
  e desliga suave no ar, na esquiva e na morte.
- **Olhar:** LookAtModifier3D na cabeça (o pescoço só entra se o eixo dele for vertical; o do MakeHuman é
  inclinado e entortava a cabeça), seguindo a câmera no jogador e o jogador no inimigo, limite de ±65°,
  volta para a frente quando o alvo fica atrás do corpo.
- **Erethea:** IK e olhar são criados pelo nome (ClassDB); numa engine sem essas classes o jogo roda com a
  locomoção e as camadas, sem IK nem olhar (não provado: falta a Erethea de verdade).
- **Provado aqui** (Linux, Godot 4.6.1, renderizador de compatibilidade, sem placa):
  - banco de testes com o templário realista: chão plano, rampa de 20° subindo e de lado, degrau de 21 cm:
    pés a ≤ 0,02 cm do chão com IK (sem IK: −9/+8 cm na rampa subindo, −7,6/+7,5 cm de lado, 21 cm no
    degrau, ~1 cm no plano); pelve desceu 11 cm na rampa e 21 cm no degrau; cabeça virou 57° com a câmera
    a 70° e 0° com a câmera atrás;
  - `cargo test --test engine` (herói e orc low-poly da Forja): 5 de 5, 0 erros, andou 7,83 m, 1 de 6
    inimigos derrotado, árvore + IK + olhar + golpe andando conferidos, pés parados a no máximo 0,07 cm
    em 17 quadros (sem IK: 0,58 cm);
  - teste realista (templário e inimigo criados pelo MCP, `personagem_realista`): passou, 0 erros, andou
    7,78 m, 1 de 4 inimigos derrotado, conferências do movimento todas verdes, pés parados a no máximo
    1,25 cm (média 0,09 cm) em 208 quadros, contra até 1,24 cm (média 1,06 cm) sem IK; o pior quadro é
    logo depois de parar, com a mistura ainda assentando. A rodada com janela e vídeo passou do tempo-limite
    de 228 s (renderização por software a ~1 quadro/s nesta máquina carregada) e o teste refez sem janela,
    como já previsto no código; só a lógica custa ~0,7 ms a mais por quadro para os 5 personagens;
  - `cargo test --workspace` (198 testes), clippy, fmt e o teste do MCP (`testes/mcp-e2e`) verdes.
    Falta o CI no Windows e no Linux (sem push nesta rodada).
- **Achado (para a frente da física):** os ossos do ragdoll (PhysicalBone3D) ficam na camada do mundo
  enquanto seguem a animação. O CharacterBody3D do inimigo usava o braço do jogador no meio do golpe como
  "plataforma", herdava ~120 m/s e voava para longe (por isso os golpes não acertavam). O `movimento.gd`
  faz os corpos ignorarem os ossos físicos dos outros personagens, e os raios dos pés também (o pé não pisa
  no corpo caído). O certo é o `fisica.gd` pôr esses ossos numa camada própria enquanto não simulam.
- **Falta:** a sola é tirada dos ossos (pose de descanso), não da malha: o QA da Forja acusou o ponto mais
  baixo das peças do templário 2,7 cm abaixo da origem, e isso aparece igual com ou sem IK (correção no
  gerador); root motion (as capturas são no lugar), BlendSpace2D/strafe com orientation warping,
  travamento do pé pela curva de contato, IK também correndo, inércia (inertialization) nas trocas,
  bibliotecas 100STYLE/CMU/ACCAD, ragdoll misturado em golpes; o criador sentir na mão
  (TESTE_DO_CRIADOR.md, parte 6).

## Decisões que são do criador
- **APIs de geração (decidido em 21/11):** o criador autorizou APIs (Gemini imagem, Rodin, Meshy,
  Tripo e outras do plano). Entram como opção desligada por padrão, com a chave digitada na janela,
  preço e licença mostrados antes de cada geração e recibo. Continua sem telemetria.
- **App do primo:** o criador quer que a Fornalha aproveite o que o app do primo faz melhor (sem
  copiar). O zip no Drive tem 575 MB e não passa pela ferramenta do Drive: falta um zip só com o
  código-fonte ou um repositório. Código só entra com a permissão do primo.
- **Rede**: o CLAUDE.md diz que a Fornalha só fala com 127.0.0.1. Os pacotes CC0 e os modelos de placa
  baixam de sites de fora **só quando você clica** (nada é enviado). Se preferir, eles podem ir dentro
  do instalador (fica ~500 MB maior).
- **Nome do instalador**: a janela e a bandeja já dizem Fornalha 3D; o instalador e a pasta continuam
  "Fornalha" para não mudar caminhos antes da Fase 5.

## Pedidos para o Ignis
Já entregues no Ignis 0.4.0 e usados pela Fornalha: voz comercial (Chatterbox), imagem (Z-Image
Turbo), reserva da placa, `uso_comercial` nos modelos, aceleradores em `/motor/estado` e
`response_format` com `json_schema`. Continuam valendo:
1. **Cabeçalho do WAV da voz:** o `/v1/audio/speech` devolve o WAV com o cabeçalho de stream (tamanhos
   do RIFF e do `data` errados). A importação da Godot trava com esse arquivo. A Fornalha já reescreve
   o cabeçalho, mas o certo é o Ignis gravar os tamanhos reais quando a resposta não é streaming.
2. **Modelo de visão leve** (pedido 7 do plano): para a checagem do guia visual olhar forma e conteúdo
   (o "evitar" da bíblia), não só as cores.
3. **Dois modelos carregados** (pedido 8 do plano): o cérebro e a imagem juntos, para o pedido livre
   não descarregar um para usar o outro.
4. **Imagem guiada pela forma (para texturizar o 3D da Fornalha):** gerar imagem condicionada a mapa de
   profundidade ou de normais (ControlNet ou equivalente com licença comercial) e com máscara
   (inpainting), local. A Fornalha manda a vista do modelo 3D e projeta a imagem de volta na textura.
   É o que mais aproxima o detalhe das referências em placas sem CUDA.
5. **Textura PBR que repete sem emenda:** gerar textura "seamless" por texto (pedra, couro, tecido
   bordado, metal gravado) e tirar dela os mapas de normal e rugosidade, local e com licença comercial
   (a pesquisa achou FLUX.2 klein Apache 2.0 e Marigold OpenRAIL++, conferir no Ignis).
6. **Placas AMD:** rodar a imagem (Z-Image ou a do pedido 4) na RX 580 e na RX 6600 por Vulkan, e na
   RX 9060 XT 16 GB pelo que for mais rápido, com o mesmo endpoint.

## Pedidos para a Erethea Engine (o criador leva para o chat da Erethea)
**Atualização 26/11 (HANDOFF do main em f81a616):** a Erethea 1.0.0 saiu em 25/11 e já tem, além do que
está abaixo: cabelo fio a fio (#40), pele que segue a superfície (#39), terreno partes 1 a 3 (#38, #42,
#50), sombras por ray tracing e de contato, materiais do glTF que a Godot ignora (coat, anisotropia, sheen
do cabelo e da córnea da Fornalha, #44) e a ponte de 26/11 (#54: roda o `montar.gd` do projeto quando há
`World/mapa/mapa.json`). Os pedidos 10 a 12 dela para a Fornalha foram atendidos (ver a rodada da noite).
**Resposta da Erethea (28/11): saiu a 1.0.3.** O pedido 7 (coroa escura no cabelo fio a fio) era defeito da
Godot no renderizador de compatibilidade: o esqueleto aplicado na placa perdia a tangente de toda malha com
esqueleto (as fitas abriam de lado e a luz de dois lados invertia a normal). Corrigido na 1.0.3, junto com
os personagens com mapa de normais nesse renderizador (na Godot 4.6.1 do nosso CI o defeito continua). Sem
piso de luz. O pedido 6 (anime nativo) entra depois do teste do criador. Caminhos e argumentos iguais
(`--agent-test=<pasta>`, sempre com "=", que a Fornalha já usa). **O botão da Fornalha agora instala a
1.0.3** (SHA-256 `7d93e408…12d11`, conferido no arquivo baixado e no HANDOFF dela). **Provado no CI** (run 46106059974,
commit e1a446e, tudo verde): no Windows a Erethea 1.0.3 foi baixada e instalada pelo botão (soma conferida
contra a release) e os testes de engine rodaram nela; testes, MCP e gerações verdes nos dois sistemas.
**Resposta ao recado de 27/11 (pacote de IA da Erethea):** o contrato (`get_engine_contract` e
`ai/contrato_da_engine.json`) leva o esqueleto, as animações e os critérios da conferência; a Fornalha usa o
`run_script` quando ele sair (nos mandem o nome e os argumentos) e mantém o `montar.gd`.
**Pedido novo (27/11, noite): o teste dos dois juntos** — roteiro em TESTE_DO_CRIADOR.md (9g, item 5):
projeto feito pela Fornalha aberto na Erethea, os dois MCP ligados no mesmo agente, `montar.gd` sem janela,
cabelo fio a fio, `--agent-test`, anime e mapa. A Erethea confere o lado dela (o que abre, o que a ponte vê).
**Pedido novo (27/11):**
7. **Cabelo fio a fio escuro perto da risca:** com o penteado da Fornalha (`<id>_hair_strands`, ~10 mil
   fios de 0,7 mm, pedido 15 de vocês atendido), no renderizador de compatibilidade (Xvfb, sem placa) a
   região da coroa perto da risca sai quase preta nos fios, mesmo com os cards e a camada de baixo atrás; os
   cards no mesmo lugar ficam claros. Parece a luz/normal dos fios quase deitados na risca. Confiram no
   Vulkan; se for do construtor das fitas, um piso de luz ambiente nos fios resolveria.
**Pedido de 26/11:**
6. **Visual anime nativo:** contorno por pós-processo (profundidade + normal, grossura em pixels) e luz em
   faixas como opção de material/ambiente. A Fornalha já faz no script do jogo (`anime.gdshader` +
   `contorno.gdshader` pela casca invertida, ligado por `guia_visual.render = "anime"` na bíblia); com a
   Erethea fazendo o contorno na tela, a casca pode sair (mais barato e sem linha falhando em malha
   aberta). Avise o nome da opção para a Fornalha ligar quando a bíblia pedir anime.

Conferido no `HANDOFF.md` da Erethea em 25/11/2026 (main de 23/11, commit c4993bf).
Já feitos na Erethea:
- **Upscalers** AMD FSR 3.1/4, XeSS e DLSS (`modules/erethea_upscale/`), presets de qualidade e
  pós-processo (LUT, lens flare, motion blur, grão).
- **Raios de luz** (`EretheaLightShafts`, PR #32). A névoa de altura é a do `Environment` da Godot
  (`fog_enabled` + `fog_height_density`), sem código novo.
- Ponte com a Fornalha (importa o `game.project.json`, elo ao vivo, `--agent-test`), MCP do editor
  (cena, `take_screenshot`, `run_test`, `get_errors`, `build_fornalha_scenes`) e som (WAV da
  dublagem, eco por área, música no fim do compasso).

Ainda na fila da Erethea (Fase 4 e 5 dela, não começados em 23/11):
1. **Cabelo fio a fio nativo** (fitas viradas para a câmera ou curvas, com alfa por hash e brilho
   anisotrópico), para a bancada de cabelo da Fornalha mandar o penteado direto (Fase 4, item 5).
2. **SSS de pele melhor** (perfil de espalhamento por canal e mapa de espessura) e sombra de contato
   (Fase 4, item 5).
3. **Terreno nativo** compatível com Terrain3D (clipmap, 32 materiais, detiling, triplanar) e
   **vegetação** com LOD, impostores e vento (Fase 4, itens 6 e 7).
4. **Geometria virtual / LOD contínuo** (estilo Nanite) para cenário denso (Fase 5).
5. Prévia com LibGodot dentro da Fornalha (pedido 8; PR #31 da Erethea, quase pronto em 23/11).
Divisão combinada em 25/11 (veja o PLANO_3_ETAPAS.md): o que roda no jogo é da Erethea; as bancadas
que a IA usa para criar (movimento, roupa, cabelo, plano do mapa) são da Fornalha. O retarget e a
locomoção previstos no item 8 da Fase 4 da Erethea podem usar o banco e o esqueleto da Fornalha.
A Fornalha usa o que a Erethea tiver e cai para o caminho da Godot quando não houver.

## Notas para a Erethea Engine
A Fornalha trata a Erethea como a Godot: procura `erethea.console.exe`/`erethea.exe` em
`%LOCALAPPDATA%\Erethea` (ou o caminho escolhido em Máquina, ou `FORNALHA_ERETHEA`) e usa
`--headless --import`, `--script`, `--write-movie` e o plugin de ponte do editor. Se a Erethea mudar
algum desses, avise aqui.

## Próximo passo
0. [PLANO_3_ETAPAS.md](docs/PLANO_3_ETAPAS.md): as três etapas estão feitas no código e provadas aqui
   (Linux, sem placa). Falta: **aprovação do criador** no cabelo, barba e manequim do Joel (ver no Forward+
   com TAA no PC), mola nas mechas, a linha do cabelo (ainda com fio avermelhado de sombra na pele), a roupa
   com volume de pano de verdade, e o teste do criador no PC (mapa, cena curta, anime e cabelo na placa).
   O jogo de prova está em `testes/mcp-e2e/jogo_de_prova.mjs` (ver a rodada da noite).
1. Criador: rodar o TESTE_DO_CRIADOR.md no Windows (e, se quiser, no Linux).
2. Com a placa NVIDIA nova: instalar os modelos de placa em Máquina e rodar a parte 9 do teste.
3. Fase 5 (venda): pedida em 28/11 — seguir o [docs/PLANO_VENDA.md](docs/PLANO_VENDA.md) numa sessão nova.

### Erethea 4.8.0-beta.2 e o pacote de IA dela (29/11)
A sessão da Erethea avisou (HANDOFF dela, PRs #69 a #71) as ferramentas novas do MCP do editor:
`run_script` (`source`/`path`, com `undo`/`redo`), `create_animation` (poses-chave → clipe `.glb` em
`res://.erethea/clips/<modelo>/` e um pedido pronto do `apply_motion` no campo `fornalha`), `check_scene`
(lê o `ai/contrato_da_engine.json` e mede a cena: personagens, animações, esqueleto, objetos, mapa) e
`take_screenshot` com `save_to`. Feito aqui: o botão Baixar a Erethea passou para a **4.8.0-beta.2**
(o número agora segue o da Godot; SHA-256 `e766a2ac…` do arquivo da release); a versão na janela lê o
formato novo ("4.8.0-beta.2 · 4.8.beta"); o guia de cada projeto e os critérios do contrato mandam usar
`check_scene`, `run_script`, `take_screenshot` com `save_to` e o `create_animation` → `apply_motion` (o
`apply_motion` já aceita o pedido dela: `id` = caminho do clipe, `como`, `laco`). Falta provar: o pedido
do `create_animation` rodando de ponta a ponta no PC do criador, com a Erethea aberta.

### Versão 0.1.2 (29/11, "Pode" do criador)
Leva para a loja o de42205 (botão Baixar a Erethea na 4.8.0-beta.2 e o pacote de IA dela no guia e no contrato). Número
0.1.1 → 0.1.2 (Cargo.toml, tauri.conf.json, padrões do Instaladores e do loja-ci). Aqui: fmt, clippy -D warnings,
cargo test --workspace e o teste do MCP verdes. Publicação pelo Instaladores com "publicar_na_loja" depois do CI completo
verde no Windows e no Linux.
**Publicada (29/11, ~11:50 UTC):** CI completo do cd03308 verde (inclusive as gerações de verdade e os testes de engine
na Erethea 4.8.0-beta.2), Instaladores com publicar_na_loja verde; a loja mostra "0.1.2 acesso antecipado" (commit
cd03308) e os quatro downloads baixados daqui conferem com o SHA-256 do registro: Windows 4,9 MB, .deb e .rpm 8,0 MB
(Supabase), AppImage 86 MB (R2).

### Site atualizado com o que a Fornalha faz hoje (30/11, pedido do criador)
Texto da página inicial (pt e en, `site/gerar/inicio.py`) conferido no código e atualizado: **49 ferramentas**
no MCP (antes "mais de 30"); fala = dublagem em português pela Chatterbox (MIT) **pelo Ignis**, com a boca
acompanhando, e cenas curtas com câmera e legenda; efeitos e música saem da síntese da própria Fornalha;
"fazer por código" (`run_blender_code`) com a mesma régua do movimento; humano realista com roupa e armadura PBR;
capturas livres (CMU, Quaternius, ACCAD, 100STYLE) e a régua que reprova braço torcido, pé escorregando e
tremedeira; mapa pelo plano (erosão, rio, estradas com ponte, vila, masmorra); comparar com a referência; item
novo da Erethea Engine (a IA confere a cena, roda script e cria animação no editor); requisito novo "Ignis aberto
para a dublagem e o cérebro no PC"; pergunta nova "Quais modelos de IA ela usa?" (só os ligados no código).
`npm test` do site verde; conferido no navegador em 1440, 768 e 390 px sem rolagem lateral.

### Planos do criador para o futuro: placa NVIDIA, Mac e duas máquinas juntas (30/11)
Ideias anotadas a pedido do criador, **sem data e sem trabalho agora**. Ele vai fazer o jogo dele (estilo
cinematográfico, foco em qualidade visual dos personagens e do mundo, muita referência) no PC atual e, com o
tempo e o dinheiro, trocar de máquina.
1. **Placa NVIDIA de 16 GB:** o caminho da Fornalha para NVIDIA existe, mas nunca foi provado numa placa de
   verdade. Quando chegar, o primeiro passo é o item 2 do "Próximo passo" (modelos de placa em Máquina e a parte 9
   do TESTE_DO_CRIADOR.md).
2. **Porte para o Mac (Mac Studio ou MacBook com muita memória, 64 a 128 GB):** o criador quer abrir o Claude
   Code no próprio Mac (app ou terminal), ligar o repositório, pedir o porte e **testar ali mesmo, na máquina
   dele**. Não é versão nova: é **um instalador a mais na mesma versão** (como hoje saem Windows, .deb, .rpm e
   AppImage com o mesmo número). Pontos a conferir na época:
   - A janela (Tauri), o núcleo em Rust e o Blender têm versão para Mac. A **Erethea** hoje só sai para Windows
     (`erethea-setup-x86_64.exe`): a versão Mac vira pedido para a sessão da Erethea.
   - O **3D pela IA** (TRELLIS.2) hoje roda em placa NVIDIA ou no processador. No Mac (Apple Silicon) tem de ser
     medido; não dizer que funciona antes da prova no Mac.
   - O **Ignis** (dublagem e cérebro) também precisa de versão Mac. Com 64 a 128 GB de memória dá para pensar
     num cérebro local grande (Qwen ou outro). A licença comercial de cada modelo é conferida na página dele na
     época, como manda a regra.
   - O CI do GitHub tem máquinas Mac: o instalador do Mac pode ser montado e testado lá antes. Mas "funciona no
     Mac" só vale depois do teste no Mac do criador.
   - **Sem conta de desenvolvedor** (decisão de 28/11): o Mac avisa que o app é de desenvolvedor não
     identificado. A pessoa libera em Ajustes do Sistema → Privacidade e Segurança → "Abrir Mesmo Assim". A
     conta da Apple é paga por ano; decidir na época.
3. **Duas máquinas juntas:** a Fornalha no Mac usando também o PC com a placa NVIDIA, separado, para as partes
   pesadas (3D e imagem pela IA), dividindo o trabalho entre os dois. Hoje a Fornalha já fala com o ComfyUI e o
   Ignis por endereço (127.0.0.1 e porta). A "máquina ajudante" seria esse mesmo caminho apontado para o outro
   PC da rede de casa. **Decisão do criador antes de fazer:** a regra atual é falar só com 127.0.0.1. Proposta:
   só a rede de casa, desligado por padrão, o endereço digitado na janela, nada pela internet e sem telemetria.
4. **Os outros apps do criador** (Ignis e os demais) também iriam para o Mac, cada um na sessão dele.

### Captura de movimento por vídeo: estudo para a próxima atualização (30/11)
O criador mostrou o RGB MoCap (github.com/toyxyz/toyxyz_RGBMocap, código MIT). Estudo em
[docs/CAPTURA_POR_VIDEO.md](docs/CAPTURA_POR_VIDEO.md) e a lista do que fazer na issue #4 (etiqueta "próxima
atualização"). Resumo: a maior parte dos modelos dele é **não comercial** (SMPL-X, SMPL-H e MANO, ExMR, GVHMR,
FlowHMR, VGGT-Omega e outros) e não entra. O caminho comercial achado é o **GEM-X + SOMA-X** da NVIDIA (NVIDIA
Open Model License; feito para placa NVIDIA, medir no processador do CI) e a correção de contato **Kimodo
MotionCorrection** (Apache-2.0, processador), que melhora também as capturas que a Fornalha já tem. Nada
implementado ainda.

### Issue #4: correção de contato, captura por vídeo e estúdio de movimento (30/11)
Pedido do criador (issue #4), na ordem a → d, no ramo `claude/project-thread-pnwumq`. Licenças conferidas de novo
nas páginas em 30/11 e registradas no `manifest/modelos.json` (`kimodo-motion-correction`, `gem-x` com o aceite
`nvidia-gem-x`, `captura-video-nao-comercial` bloqueada em projeto comercial). Nada de SMPL, SMPL-X, SMPL-H,
MANO, ExMR, GVHMR, FlowHMR ou VGGT-Omega; do RGB MoCap só a ideia da tela (nenhum código dele).

**Feito**
- **a) `fix_contact`**: o Kimodo MotionCorrection (NVIDIA, Apache-2.0) compilado no núcleo (`build.rs` + Eigen
  MPL 2.0). Trava pé e mão no chão por intervalo (achados sozinhos ou pedidos), chão plano ou em níveis; guarda
  a captura original e corrige de novo a partir dela. Serve para as capturas do banco e para o que o
  `edit_motion` mexe. Recibo `kimodo-motion-correction`.
- **b) Fonte `video` no `import_motion`** com o modelo no recibo (`recibo_do_video.json`): modelo não comercial ou
  desconhecido é bloqueado em projeto comercial e liberado para estudo.
- **c) `capture_motion`**: GEM-X + SOMA-X (NVIDIA Open Model License) num processo à parte
  (`workers/gemx_fornalha.py`), instalado pela janela depois do aceite (instalador `instalar.py gem-x`, CPU ou
  CUDA). O detector YOLOX do GEM-X (treinado em dados de pesquisa) não é baixado: a pessoa é achada por
  subtração de fundo (câmera parada; com a pessoa quase parada no lugar, mandar a foto do lugar vazio em
  `fundo`). O BVH (esqueleto SOMA) vai para `Motion/video-gem-x/`, passa pelo banco para o esqueleto do
  personagem (**fornalha-jogo-1 e agora também fornalha-forja-1**), o Kimodo trava o pé nos contatos que o
  GEM-X previu e a régua confere.
- **d) Estúdio de movimento** (estação Movimento → Estúdio 3D): vídeo da captura ao lado do boneco no mesmo
  quadro, faixas de contato (pés e mãos) para arrastar e apagar, chão plano ou em níveis e "Aplicar correção"
  (só o Kimodo, sem rodar a captura de novo); "Capturar de um vídeo…" chama o `capture_motion`.
- Consertos que o CI achou: o Kimodo travava a ponta do pé na altura do descanso e girava o pé ~65° (agora
  trava na altura do chão da própria captura); a captura que fica flutuando no corpo de pernas mais curtas
  desce ao chão (régua); se os contatos do vídeo deixarem o pé escorregando, o `capture_motion` corrige de
  novo com os apoios que a régua acha; o banco não passava captura nenhuma para o personagem da Forja (0 ossos
  reconhecidos), a régua contava o cano da bota como pé, e a segunda correção não achava a original guardada
  (nome do arquivo diferente entre o Rust e o Blender).
- Avisos: Kimodo (Apache-2.0) e Eigen (MPL 2.0) na página de licenças do instalador e do site; GEM-X, SOMA-X e
  DINOv3 no AVISOS.md. Guia da IA com `fix_contact` e `capture_motion`. Texto do site: 52 ferramentas (só a
  fonte; o site não foi publicado).

**Provado**
- Testes do núcleo (Kimodo em Rust, recibo do vídeo, índice das capturas), `cargo test --workspace`, clippy e o
  teste do MCP (`testes/mcp-e2e`, 52 ferramentas) verdes; CI completo verde no Windows e no Linux (gerações de
  verdade incluídas) no commit 5670c15.
- Blender 5.3.0 (o do botão da Fornalha), no CI e aqui: pé escorregando 22 cm → 0 depois do Kimodo, e o `check_motion` aprova; corrigir de novo com a
  mão presa parte da original (teste `correcao_de_contato_trava_o_pe_que_escorrega`).
- Cadeia inteira com um GEM-X de mentira (`tests/workers_falsos/gemx`): aceite pela janela exigido, BVH SOMA,
  banco, Kimodo, régua e recibos.
- GEM-X de verdade no processador do CI (Linux, 4 núcleos): instalação pelo instalador da Fornalha em ~110 s; um vídeo de 10 s (300
  quadros) do humano da Forja andando no lugar, renderizado pelo Blender 5.3.0, foi capturado em ~2125 s no
  worker (7,1 s por quadro; a maior parte é a leitura 2D das juntas, ~1240 s) e ~2230 s com o banco, o Kimodo
  e a régua. Pessoa achada em 300 de 300 quadros (com a foto do lugar vazio), movimento no esqueleto
  fornalha-jogo-1, pé escorregando 2,7 cm no máximo e **a régua aprova** (workflow "Captura por vídeo",
  commit 5670c15). Conclusão: no processador funciona, mas é lento (cerca de 3,5 minutos por segundo de
  vídeo nesse processador de 4 núcleos); para uso de verdade, placa NVIDIA.

**Falta provar no PC do criador**
- O GEM-X numa placa NVIDIA (o autor mediu ~104 s para 10 s de vídeo na RTX 5090). Não dizer que funciona antes.
- Captura de um vídeo de verdade (gente de verdade, celular parado) e o estúdio na janela com esse vídeo.
- No PC atual (RX 580, sem CUDA) o GEM-X só roda no processador: deve ficar perto do medido no CI (minutos por segundo de vídeo, dependendo
  dos núcleos). Medir lá com um vídeo curto.

**Versão 0.1.3** ("sim" do criador em 30/11, 21:11 de Brasília, para instalador, site e loja): número 0.1.2 → 0.1.3
(Cargo.toml, tauri.conf.json, padrões do Instaladores e do loja-ci). Publicação: junta no ramo principal (o site sai
sozinho pela Cloudflare) e Instaladores com "publicar_na_loja" depois do CI verde. O resultado fica anotado abaixo.

**Engine:** recado para a Erethea (o que mudou e os arquivos novos de captura; nada quebra do lado dela) no
`HANDOFF.md` do repositório dela, por pull request.

**Publicada (01/12, 02:50 UTC):** CI completo do aefdaca verde no Windows e no Linux (testes e gerações de verdade);
o aefdaca foi juntado no `claude/eloquent-brahmagupta-75ilfh` (avanço direto), e a Cloudflare publicou o site
(Workers Builds verde). O Instaladores com "publicar_na_loja" (rodada 46563117611) testou o instalador do Windows e
os do Linux instalados e enviou os quatro para a loja; o "Publicar na loja" respondeu que a loja entrega
"0.1.3 acesso antecipado" (commit aefdaca: `Fornalha_0.1.3_x64-setup.exe`, `.deb` e `.rpm` no Supabase, AppImage no
R2). Daqui da sessão o site não abre (bloqueado pela rede dela), então não baixei os arquivos para conferir o SHA-256
como na 0.1.2: vale abrir a loja e conferir que mostra a 0.1.3. Recado da Erethea: PR #74 no repositório dela
(só o `HANDOFF.md`, CI verde), esperando o merge pela sessão da Erethea ou pelo criador.

### Versão 0.1.4 (01/12): Fornalha e Erethea juntas na 4.8.0-beta.3
A Erethea lançou a `v4.8.0-beta.3` em 30/11 (22:47 UTC; logo novo, o mascote em pixel art, sobre a beta.2; nada muda
no MCP nem nos argumentos) depois que a 0.1.3 já apontava para a beta.2. Pedido do criador em 01/12 ("Ele já fez o
instalador novo já"): o botão "Baixar a Erethea" passa para a beta.3 (`ERETHEA_VERSAO` e a soma SHA-256
`a98a64f8…b427` do digest da release, conferida também pelo passo do CI que compara com a release) e a Fornalha sobe
para 0.1.4. Aqui: fmt, clippy -D warnings, cargo test --workspace e o teste do MCP verdes. Publicação como na 0.1.3:
CI verde, avanço do ramo principal (site) e Instaladores com "publicar_na_loja". O resultado fica anotado abaixo.
**Publicada (02/12, 00:13 UTC):** CI completo do e4f908d verde no Windows e no Linux; no Windows as gerações de verdade
baixaram a Erethea 4.8.0-beta.3 pelo botão (soma fixada igual à publicada) e rodaram o jogo nela. O e4f908d foi
juntado no `claude/eloquent-brahmagupta-75ilfh` (site: Workers Builds verde) e o Instaladores com "publicar_na_loja"
(rodada 46775739255) testou os instaladores e a loja respondeu que entrega "0.1.4 acesso antecipado" (commit e4f908d).
O site não abre daqui (rede da sessão): conferir na loja que aparece a 0.1.4.

### Versão 0.1.5 (02/12): consertos da 0.1.4 e controle de qualidade contra regressão
Pedido do criador (02/12, ia gravar um vídeo criando um jogo e foi travado por erros que não existiam antes): corrigir,
lançar versão nova (site e loja, como a 0.1.4) e criar regras para atualização nunca quebrar o que funcionava.
- **3D pela IA (no processador):** "No pyvenv.cfg file" (código 106) em toda tentativa — o instalador reaproveitava o
  venv só porque o `python.exe` existia. Agora `instalacao_segura.preparar_venv` confere `pyvenv.cfg`, se o Python
  abre, a versão e o pip, e cria de novo (apaga, ou tira do caminho como `venv.quebrado-…` se algo estiver preso). O
  ComfyUI e o ComfyUI-GGUF ficam em **versão fixa** (`v0.46.0` e `6ea2651`, os do CI de 28/11 que gerou com o
  TRELLIS.2) em vez de `git pull` (que trouxe a 0.47.0); o PyTorch do processador fica em 2.15.0. Um venv quebrado
  depois de instalado aparece como erro com "Tentar de novo" (antes ficava "Instalado ✓" e o ComfyUI não abria).
- **Cliques repetidos:** cada clique abria outro instalador na mesma pasta (git "Cannot fast-forward to multiple
  branches", código 128). Agora `vez::Vez` (núcleo: lista em memória + marca com batida a cada 20 s; marca sem
  batida há 2 min é sobra velha e não prende a linha) e `instalacao_segura.Trava` (trava do sistema no script), nas
  instalações do ComfyUI e dos workers, nos pacotes e nos programas.
- **100STYLE "File is not a zip file":** o link do Zenodo continua certo (record 8127870, `100STYLE.zip`, CC BY 4.0,
  md5 `3cf62785…9583` conferido na página em 02/12); o download cortado era aceito e aberto como zip. Agora
  `baixar_arquivo` confere tamanho, soma (MD5 do Zenodo), zip inteiro, continua de onde parou (Range) e apaga o
  arquivo ruim. Vale para todos os pacotes e para os modelos do motor de imagem/3D (antes um modelo cortado ficava
  "já baixado" para sempre; arquivos antigos sem a marca nova são conferidos pelo tamanho do site, e sem internet
  ficam como estão).
- **Máquina → Programas espremido** (uma letra por linha na janela não maximizada): `.item` agora quebra a linha e
  os botões descem. O teste novo achou o mesmo em **Licenças** (1320 px) e a **barra de cima cortando o botão
  Fechar** abaixo de ~1100 px: consertados (estações encolhem e rolam; os botões da janela nunca saem).
- **Controle de qualidade:** regras em [docs/QUALIDADE.md](docs/QUALIDADE.md) (e no CLAUDE.md). Testes novos:
  `testes/instalacao` (12: venv quebrado, trava, download cortado, página no lugar do zip, soma errada, arquivo velho
  bom e ruim, git fixo por cima do clone antigo, 100STYLE de ponta a ponta), `testes/janela` (Chromium com a API de
  verdade, as 10 estações em 900/1100/1320 px; reprova o CSS da 0.1.4), CI "Atualizar por cima da versão anterior"
  (instalador da 0.1.4 → quebra igual ao PC do criador → instala com a nova com dois pedidos juntos → ComfyUI
  0.46.0 abre com os nós do TRELLIS.2, no Windows e no Linux) e "Links de download" (cada link entrega o arquivo
  certo; 100STYLE inteiro pela soma), também todo dia (`links.yml`).
- Aqui: fmt, clippy -D warnings, cargo test --workspace, MCP, testes/instalacao e testes/janela verdes.
- **CI do 83459dc (run 46960935097) todo verde no Windows e no Linux**: testes, janela, gerações de verdade, links
  (100STYLE inteiro conferido pelo MD5) e a atualização por cima da 0.1.4 (registro: "ambiente Python quebrado (sem o
  pyvenv.cfg): criando de novo"; segundo pedido: "Já tem uma instalação em andamento"; ComfyUI 0.46.0 com 1072 nós e o
  TRELLIS.2). Instaladores verde. **ComfyUI 3D (imagem para malha) verde no bd69946**: o TRELLIS.2 gerou a malha no
  processador com o ComfyUI v0.46.0 e o PyTorch 2.15.0 fixos (2 h 15 min).
- **Achado fora dos três erros (não consertado nesta versão):** o workflow "Captura por vídeo (GEM-X no processador)"
  reprovou no bd69946: a instalação do GEM-X passou (com o venv conferido), mas a régua achou o pé escorregando 7,3 cm
  (limite 5; no aefdaca de 01/12 era 4,0 a 4,6). Nada do código de movimento mudou; o GEM-X é instalado do repositório
  dele **sem versão fixa** (regra 4 do QUALIDADE.md), então o mais provável é mudança de fora. Próximo passo: fixar o
  commit do GEM-X e o PyTorch dele e medir de novo.
- Publicação como na 0.1.4 (principal com o 9a48a40 do login do site juntado antes). Falta provar no PC do criador:
  TESTE_DO_CRIADOR 9k.
- **Publicada (02/12, ~22:00 UTC):** o 8a4a3d4 (= 83459dc testado + o 9a48a40 do site + ESTADO) foi para o
  `claude/eloquent-brahmagupta-75ilfh` (avanço direto; Workers Builds verde) e o Instaladores com "publicar_na_loja"
  (rodada 46976751700) testou os instaladores do Windows e do Linux instalados; a loja respondeu que entrega
  "0.1.5 acesso antecipado" (commit 8a4a3d4). O site não abre daqui: conferir na loja que aparece a 0.1.5.
  `VERSAO_ANTERIOR` do job de atualização passou para 8a4a3d4 (a próxima versão é testada por cima desta).

## Loja fora do ar: compra sem chave (22/12/2026)
- **Sintoma:** depois da compra, a página Obrigado dizia "Algo deu errado". O endereço da loja no Supabase
  (`epnhhtqishyideuxgdix.supabase.co`) não existe mais no DNS, igual ao de um projeto pausado do criador. O conector do
  Supabase desta sessão está em outra conta, sem acesso ao `fornalha-loja`: a pausa é a causa provável, não confirmada
  no painel.
- **Compras sem chave:** duas, de 20 e 22/12 (R$ 0, com cupom), com o aviso da Stripe ainda pendente. Quando a loja
  voltar, a Stripe reenvia sozinha por até 3 dias da compra; depois, **Resend** no painel (até 15 dias).
- **Prevenção:** o Worker do site consulta `/versao` (lê o banco) a cada 2 horas (`triggers` no `wrangler.jsonc`). O
  `links.yml` diário não serve para isso: agendamento do GitHub só roda no ramo padrão, onde ele não existe.
- **Falta:** o criador reativar o projeto; publicar o Worker; conferir as duas chaves e a execução agendada no painel
  da Cloudflare.
