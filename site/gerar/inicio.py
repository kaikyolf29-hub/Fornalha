#!/usr/bin/env python3
"""Gera site/publico/index.html (pt-BR) e site/publico/en/index.html a partir do mesmo modelo.
Rode depois de mudar o texto: python3 site/gerar/inicio.py"""
import os
AQUI = os.path.dirname(os.path.abspath(__file__))
# links de pagamento da Stripe (modo real), iguais a LINKS_DA_FORNALHA em site/lib/loja.js
COMPRA = {"pt": "https://buy.stripe.com/6oUdR8h1GabufJf362cjS01", "en": "https://buy.stripe.com/00w7sKfXC4RafJf8qmcjS02"}
PUB = os.path.join(AQUI, "..", "publico")

ICONES = {
 "pessoa": '<svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.5"/><path d="M5 21c0-4 3-7 7-7s7 3 7 7"/></svg>',
 "movimento": '<svg viewBox="0 0 24 24"><circle cx="14" cy="4.5" r="2"/><path d="M8 21l3-6 3 2 1 4M11 15l1-6 4 3 3-1M12 9L8 10l-2 3"/></svg>',
 "mapa": '<svg viewBox="0 0 24 24"><path d="M3 19l6-10 4 6 3-4 5 8z"/><circle cx="17" cy="6" r="2"/></svg>',
 "som": '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11"/></svg>',
 "ia": '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="12" rx="2"/><path d="M8 21h8M9 10l2 2-2 2M13 14h3"/></svg>',
 "recibo": '<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
 "cadeado": '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>',
 "chip": '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="1.5"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
}

T = {
 "pt": dict(
  lang="pt-BR", arq="index.html", raiz="/", outra="/en/", outra_nome="English", outra_lang="en", conta="/conta.html",
  termos="/termos.html", priv="/privacidade.html", desc="Bancada de criação de jogos 3D com IA no seu próprio computador: personagens, movimento, mapa, som, música e fala, com recibo de licença por asset e 52 ferramentas para o Claude Code e o Codex.",
  nav=[("#o-que-faz","O que faz"),("#testado","Onde foi testada"),("#comprar","Preço"),("#perguntas","Perguntas")], nav_conta="Minha conta",
  h1="A forja onde a IA faz <em>o seu jogo 3D</em>",
  lead="A Fornalha 3D dá ao Claude Code, ao Codex ou a qualquer agente as ferramentas, as imagens e as medidas para criar personagens, objetos, movimento, mapa, som, música e fala, e testar tudo no jogo, na placa de vídeo ou no processador do <strong>seu</strong> computador.",
  cta1="Comprar · R$ 79", cta2="Testar 14 dias grátis",
  selos=["Windows e Linux","Sem telemetria","Recibo de licença por asset","Venda o seu jogo: 0% para nós"],
  alt_forjar="A janela da Fornalha 3D na estação Forjar: pedido livre e moldes de personagem, inimigo, arma, objeto, mundo, efeitos, música, fala e conceito.",
  cap_forjar="A janela de verdade, na estação Forjar.",
  r_como="Como funciona", h_como="Você pede. A IA forja. O arquivo sai com recibo.",
  passos=[("Você pede","Em português, no Claude Code, no Codex ou na própria janela: “um orc com martelo, e testa no jogo”."),
          ("A IA usa a Fornalha","Pelo MCP, a IA chama as 52 ferramentas: conceito, 3D com esqueleto, animação, roupa, mapa, som, fala e, quando nada pronto serve, código. Tudo no seu PC."),
          ("Sai pronto para a engine","Arquivos .glb, sons, cenas e o código do jogo para a Erethea Engine ou a Godot, cada um com o recibo da licença. A IA roda o jogo e confere.")],
  r_faz="O que ela faz", h_faz="Tudo o que um jogo 3D precisa, numa bancada só",
  cards=[("pessoa","Personagens e objetos","Conceito em imagem, 3D pela IA (TRELLIS.2) ou pela Forja no Blender, humano realista com roupa e armadura PBR, esqueleto, armas e objetos com colisão."),
         ("movimento","Movimento, roupa e cabelo","Milhares de capturas de movimento livres para qualquer corpo, com uma régua que reprova braço torcido, pé escorregando e tremedeira. Roupa vestida por cima e cabelo."),
         ("mapa","Mapa e mundo","Do plano ao mundo: relevo com erosão, rio, lagos, estradas com ponte, mata por regras, vila com ruas e masmorra, com medidas de aprovado ou reprovado."),
         ("som","Som, música e fala","Efeitos por evento e música em laço feitos pela própria Fornalha, dublagem em português (Chatterbox, pelo Ignis) com a boca acompanhando, e cenas curtas com câmera e legenda."),
         ("ia","Feita para a IA","52 ferramentas no MCP e na API local (só 127.0.0.1). Quando nada pronto serve, a IA escreve o código do Blender e a mesma régua confere. A IA conduz; você decide."),
         ("recibo","Licença em primeiro lugar","Num jogo à venda só entram modelos que deixam vender. Cada asset tem recibo e o relatório de créditos sai pronto.")],
  r_conc="Do conceito ao 3D", h_conc="Comece pela imagem, termine no jogo",
  p_conc="A imagem de conceito guia tudo: o 3D pela IA, as peças da armadura vestidas no manequim e a conferência das medidas. Estas são as referências do templário que a Fornalha usa nos testes do 3D pela IA.",
  conc_lista=["3D pela IA a partir da imagem (TRELLIS.2), também no processador","Armadura e roupa por peças, vestidas no corpo","Régua visual: o resultado lado a lado com a referência, com cores, paleta e silhueta medidas","Prévia em 3D na própria janela antes de mandar para a engine"],
  alt_templ1="Referência de conceito: templário de armadura com túnica branca e cruz preta.", alt_templ2="Conceito: templário com túnica branca e cruz vermelha.",
  cap_templ="Referências de conceito usadas nos testes do 3D pela IA.",
  r_ia="Para o Claude Code e o Codex", h_ia="Uma linha e a sua IA tem uma oficina",
  p_ia="A estação Agentes mostra o comando pronto para copiar. A IA enxerga as mesmas ferramentas que você, e só você aceita licenças, pela janela.",
  ia_lista=["Claude Code com a Fornalha aberta ou fechada","Codex e qualquer agente com MCP","Feita junto com a Erethea Engine: a IA confere a cena, roda script e cria animação no editor","Fila da noite: deixe gerando enquanto dorme","Cérebro por API (Claude ou Gemini) opcional, com preço antes"],
  alt_ag="Estação Agentes: comandos para conectar o Claude Code e o Codex à Fornalha.", cap_ag="Estação Agentes: copiar e colar no terminal.",
  r_test="Com honestidade", h_test="Onde ela foi testada (e onde não foi)",
  th=("Máquina","Situação"),
  linhas=[("PC do criador: Windows 11, AMD Ryzen 5 5500, <strong>AMD Radeon RX 580 8 GB</strong>, 16 GB de RAM","provado","Usada e testada de verdade"),
          ("Só o processador, sem placa de vídeo (Windows e Linux)","provado","Testado a cada mudança no CI (máquinas do GitHub) e no PC do criador"),
          ("Placas <strong>NVIDIA</strong>","falta","Nunca testada numa NVIDIA de verdade. O caminho existe no código, mas não prometemos que funciona."),
          ("macOS","falta","Não há versão para Mac.")],
  nota_test="Gerar 3D pela IA no processador é lento: pode passar de uma hora por objeto num PC como o do criador. Os 14 dias de teste existem para você ver como fica na sua máquina antes de pagar.",
  r_req="Requisitos", req=["Windows 10 ou 11 (64 bits) ou Linux 64 bits (.deb, .rpm ou AppImage; feito em Ubuntu 22.04)","16 GB de RAM recomendados","Placa de vídeo opcional; programas e modelos opcionais somam vários GB no disco","Internet só para baixar o instalador, os programas e os modelos, quando você pede","Para a dublagem e o cérebro no seu PC: o Ignis aberto no mesmo computador","Para usar com IA: Claude Code, Codex ou outro agente com MCP (assinatura deles à parte)"],
  r_preco="Preço", h_preco="Um pagamento. Sem assinatura. Sem porcentagem.",
  p_titulo="Acesso antecipado", p_valor="R$ 79", p_sub="no Brasil · US$ 15 fora do Brasil",
  p_lista=["Pagamento único: as atualizações novas estão incluídas","O que você fizer é seu: venda o jogo sem nos pagar porcentagem","Chave conferida no seu PC, sem internet","Pagamento pela Stripe, na moeda do seu país"],
  comprar="Comprar", idioma="pt", nota_pagamento="Não precisa criar conta antes: o e-mail que você digita no pagamento vira a sua conta. Depois é só entrar em “Minha conta” com ele para ver a chave e baixar de novo. O botão abre a página de pagamento da Stripe (cartão ou Pix); na fatura aparece “FORNALHA 3D” junto com o nome da empresa.",
  t_titulo="Versão de teste", t_valor="14 dias", t_sub="com tudo liberado",
  t_texto="Depois, a Fornalha pede a chave para continuar gerando; os seus projetos continuam abertos e seus.",
  carregando="Carregando…",
  aviso_ass="O instalador não tem assinatura digital: o Windows (SmartScreen) e alguns navegadores podem avisar. Clique em “Mais informações” → “Executar assim mesmo”. Confira o SHA-256 se quiser.",
  r_faq="Perguntas comuns", h_faq="Antes de comprar",
  faq=[("Como ativo depois de comprar?",'A chave aparece na página logo depois do pagamento e em <a href="/conta.html">Minha conta</a> (entre com o e-mail da compra). Na Fornalha: Ajustes → Ativar → cole a chave. A conferência é feita no seu PC, sem internet.'),
       ("Preciso pagar a IA à parte?","A Fornalha funciona com os modelos gratuitos no seu PC. O Claude Code, o Codex e as APIs pagas de geração (opcionais) são cobrados por eles, não pela Fornalha."),
       ("Quais modelos de IA ela usa?","Imagem: Z-Image Turbo. 3D: TRELLIS.2 ou a Forja no Blender (e, se você ligar, as APIs pagas da Meshy, da Tripo e da Rodin). Esqueleto: o do Blender e o UniRig. Movimento: capturas livres (CMU, Quaternius, ACCAD, 100STYLE) e o HY-Motion. Voz: Chatterbox. Cérebro: Qwen3 no Ignis, ou Claude e Gemini por API. Efeitos e música saem da própria Fornalha. Cada modelo mostra a licença antes de baixar."),
       ("Posso vender o jogo que eu fizer?","Sim, sem porcentagem. Num projeto marcado como comercial, a Fornalha só usa modelos com licença que permite vender e guarda o recibo de cada asset."),
       ("O código é aberto?","O código está público no GitHub para leitura, com todos os direitos reservados (não é licença aberta). O instalador pronto, a chave e as atualizações são para quem compra."),
       ("Como recebo atualizações?","Na Fornalha, Ajustes → “Procurar atualização” abre este site. Entre em Minha conta e baixe a versão nova. A Fornalha não procura nada sozinha na internet."),
       ("Funciona na minha placa NVIDIA?","Ainda não sabemos: nunca foi testada numa NVIDIA de verdade. Use os 14 dias de teste para ver."),
       ("E se eu trocar de computador?","A chave é sua: ative no computador novo. Em Ajustes dá para tirar a chave de um PC."),
       ("Reembolso?",'Escreva para nós com o e-mail da compra em até 7 dias (direito de arrependimento). Veja os <a href="/termos.html">termos</a>.')],
  h_final="Acenda a forja", p_final="Teste 14 dias com tudo liberado. Se a Fornalha servir para o seu jogo, a chave custa menos que um almoço de domingo.",
  r_apoiar="Apoiar", p_apoiar="Quer ajudar além da compra? O apoio vai ser pelo GitHub Sponsors, assim que o GitHub aprovar a conta do criador. Enquanto isso, comprar e contar para alguém já ajuda muito.",
  rod=[("/termos.html","Termos de uso"),("/privacidade.html","Privacidade"),("/licencas.html","Licenças de terceiros"),("https://github.com/kaikyolf29-hub/Fornalha","Código no GitHub")],
  rod_txt="Fornalha 3D · todos os direitos reservados. Este site não usa rastreadores nem cookies de propaganda.",
 ),
 "en": dict(
  lang="en", arq="en/index.html", raiz="/en/", outra="/", outra_nome="Português", outra_lang="pt-BR", conta="/en/conta.html",
  termos="/en/terms.html", priv="/en/privacy.html", desc="A workbench for making 3D games with AI on your own computer: characters, motion, maps, sound, music and voice, with a license receipt for every asset and 52 tools for Claude Code and Codex.",
  nav=[("#o-que-faz","What it does"),("#testado","Where it was tested"),("#comprar","Price"),("#perguntas","FAQ")], nav_conta="My account",
  h1="The forge where AI makes <em>your 3D game</em>",
  lead="Fornalha 3D gives Claude Code, Codex or any agent the tools, images and measurements to create characters, props, motion, maps, sound, music and voice, and test it all in the game, on the graphics card or processor of <strong>your</strong> computer.",
  cta1="Buy · US$ 15", cta2="Try it free for 14 days",
  selos=["Windows and Linux","No telemetry","License receipt per asset","Sell your game: 0% for us"],
  alt_forjar="The Fornalha 3D window on the Forjar (Forge) station: free request and templates for character, enemy, weapon, prop, world, effects, music, voice and concept.",
  cap_forjar="The real window, on the Forge station. The app is in Brazilian Portuguese for now.",
  r_como="How it works", h_como="You ask. The AI forges. Files come with a receipt.",
  passos=[("You ask","In Claude Code, Codex or the window itself: “an orc with a hammer, and test it in the game”."),
          ("The AI uses Fornalha","Through MCP the AI calls the 52 tools: concept, rigged 3D, animation, clothing, map, sound, voice and, when nothing ready-made fits, code. All on your PC."),
          ("Ready for the engine",".glb files, sounds, scenes and game code for Erethea Engine or Godot, each with its license receipt. The AI runs the game and checks it.")],
  r_faz="What it does", h_faz="Everything a 3D game needs, on one workbench",
  cards=[("pessoa","Characters and props","Concept image, AI 3D (TRELLIS.2) or the Forge in Blender, realistic humans with PBR clothing and armor, rigs, weapons and props with collision."),
         ("movimento","Motion, clothing and hair","Thousands of free motion captures for any body, with a ruler that rejects twisted arms, sliding feet and jitter. Clothing dressed over the body, and hair."),
         ("mapa","Maps and worlds","From plan to world: eroded terrain, rivers, lakes, roads with bridges, rule-based vegetation, a village with streets and a dungeon, with pass/fail measurements."),
         ("som","Sound, music and voice","Event effects and looping music made by Fornalha itself, Portuguese dubbing (Chatterbox, through Ignis) with lip sync, and short cutscenes with camera and subtitles."),
         ("ia","Made for AI","52 tools over MCP and the local API (127.0.0.1 only). When nothing ready-made fits, the AI writes Blender code and the same ruler checks it. The AI drives; you decide."),
         ("recibo","Licenses first","In a game for sale only models that allow selling are used. Every asset has a receipt and the credits report is ready.")],
  r_conc="From concept to 3D", h_conc="Start with the image, end in the game",
  p_conc="The concept image guides everything: AI 3D, armor pieces dressed on the mannequin and measurement checks. These are the templar references Fornalha uses in its AI 3D tests.",
  conc_lista=["AI 3D from the image (TRELLIS.2), on the processor too","Armor and clothing piece by piece, dressed on the body","Visual ruler: the result side by side with the reference, with colors, palette and silhouette measured","3D preview in the window before sending to the engine"],
  alt_templ1="Concept reference: armored templar with white tunic and black cross.", alt_templ2="Concept: templar with white tunic and red cross.",
  cap_templ="Concept references used in the AI 3D tests.",
  r_ia="For Claude Code and Codex", h_ia="One line and your AI has a workshop",
  p_ia="The Agents station shows the command ready to copy. The AI sees the same tools you do, and only you accept licenses, in the window.",
  ia_lista=["Claude Code with Fornalha open or closed","Codex and any MCP agent","Built alongside Erethea Engine: the AI checks the scene, runs scripts and creates animation in the editor","Night queue: keep generating while you sleep","Optional API brain (Claude or Gemini), price shown first"],
  alt_ag="Agents station: commands to connect Claude Code and Codex to Fornalha.", cap_ag="Agents station: copy and paste into the terminal.",
  r_test="Honestly", h_test="Where it was tested (and where it wasn't)",
  th=("Machine","Status"),
  linhas=[("Creator's PC: Windows 11, AMD Ryzen 5 5500, <strong>AMD Radeon RX 580 8 GB</strong>, 16 GB RAM","provado","Really used and tested"),
          ("Processor only, no graphics card (Windows and Linux)","provado","Tested on every change in CI (GitHub machines) and on the creator's PC"),
          ("<strong>NVIDIA</strong> cards","falta","Never tested on a real NVIDIA card. The code path exists, but we don't promise it works."),
          ("macOS","falta","There is no Mac version.")],
  nota_test="AI 3D on the processor is slow: it can take over an hour per object on a PC like the creator's. The 14-day trial exists so you can see how it runs on your machine before paying.",
  r_req="Requirements", req=["Windows 10 or 11 (64-bit) or 64-bit Linux (.deb, .rpm or AppImage; built on Ubuntu 22.04)","16 GB of RAM recommended","Graphics card optional; optional programs and models take several GB of disk","Internet only to download the installer, programs and models, when you ask","For dubbing and the on-PC brain: Ignis open on the same computer","To use with AI: Claude Code, Codex or another MCP agent (their subscription is separate)"],
  r_preco="Price", h_preco="One payment. No subscription. No revenue share.",
  p_titulo="Early access", p_valor="US$ 15", p_sub="outside Brazil · R$ 79 in Brazil",
  p_lista=["One-time payment: new updates included","What you make is yours: sell your game, no cut for us","Key checked on your PC, offline","Payment through Stripe"],
  comprar="Buy", idioma="en", nota_pagamento="No need to sign up first: the e-mail you type at checkout becomes your account. Later, sign in to “My account” with it to see your key and download again. The button opens Stripe\u2019s payment page; your statement shows “FORNALHA 3D” next to the company name.",
  t_titulo="Trial", t_valor="14 days", t_sub="everything unlocked",
  t_texto="Afterwards Fornalha asks for the key to keep generating; your projects stay open and yours.",
  carregando="Loading…",
  aviso_ass="The installer is not digitally signed: Windows SmartScreen and some browsers may warn. Click “More info” → “Run anyway”. Check the SHA-256 if you like.",
  r_faq="FAQ", h_faq="Before you buy",
  faq=[("How do I activate after buying?",'The key appears on the page right after payment and in <a href="/en/conta.html">My account</a> (sign in with the purchase e-mail). In Fornalha: Ajustes (Settings) → Ativar → paste the key. It is checked on your PC, offline.'),
       ("Do I pay for the AI separately?","Fornalha works with free models on your PC. Claude Code, Codex and optional paid generation APIs are billed by them, not by Fornalha."),
       ("Which AI models does it use?","Image: Z-Image Turbo. 3D: TRELLIS.2 or the Forge in Blender (plus the paid Meshy, Tripo and Rodin APIs if you turn them on). Rigging: Blender's own and UniRig. Motion: free captures (CMU, Quaternius, ACCAD, 100STYLE) and HY-Motion. Voice: Chatterbox. Brain: Qwen3 in Ignis, or Claude and Gemini by API. Effects and music are made by Fornalha itself. Every model shows its license before downloading."),
       ("Can I sell the game I make?","Yes, no revenue share. In a project marked commercial, Fornalha only uses models whose license allows selling, and keeps a receipt for every asset."),
       ("Is the code open source?","The code is public on GitHub to read, with all rights reserved (not an open license). The ready installer, the key and updates are for buyers."),
       ("How do I get updates?","In Fornalha, Ajustes → “Procurar atualização” opens this site. Sign in to My account and download the new version. Fornalha never checks the internet by itself."),
       ("Does it work on my NVIDIA card?","We don't know yet: it was never tested on a real NVIDIA card. Use the 14-day trial to find out."),
       ("What if I change computers?","The key is yours: activate it on the new computer. In Ajustes you can remove the key from a PC."),
       ("Refunds?",'Write to us with the purchase e-mail within 7 days. See the <a href="/en/terms.html">terms</a>.')],
  h_final="Light the forge", p_final="Try it for 14 days with everything unlocked. If Fornalha works for your game, the key costs less than a lunch out.",
  r_apoiar="Support", p_apoiar="Want to help beyond buying? Support will be through GitHub Sponsors as soon as GitHub approves the creator's account.",
  rod=[("/en/terms.html","Terms of use"),("/en/privacy.html","Privacy"),("/licencas.html","Third-party licenses"),("https://github.com/kaikyolf29-hub/Fornalha","Code on GitHub")],
  rod_txt="Fornalha 3D · all rights reserved. This site uses no trackers or advertising cookies.",
 ),
}

def janela(img, alt, w=1600, h=1012, cls=""):
    return f'<div class="janela {cls}"><div class="barra"><i></i><i></i><i></i></div><img src="{img}" alt="{alt}" width="{w}" height="{h}" loading="lazy" decoding="async"></div>'

def pagina(t):
    nav = "".join(f'<a href="{h}">{n}</a>' for h, n in t["nav"])
    selos = "".join(f'<span class="selo">{s}</span>' for s in t["selos"])
    passos = "".join(f'<div><b>{i}</b><h3>{a}</h3><p>{b}</p></div>' for i, (a, b) in enumerate(t["passos"], 1))
    cards = "".join(f'<div class="cartao">{ICONES[ic]}<h3>{a}</h3><p>{b}</p></div>' for ic, a, b in t["cards"])
    lis = lambda xs: "".join(f"<li>{x}</li>" for x in xs)
    linhas = "".join(f'<tr><td>{m}</td><td class="{c}">{s}</td></tr>' for m, c, s in t["linhas"])
    faq = "".join(f"<details><summary>{q}</summary><p>{r}</p></details>" for q, r in t["faq"])
    rod = "".join(f'<a href="{h}">{n}</a>' for h, n in t["rod"])
    return f'''<!doctype html>
<html lang="{t["lang"]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fornalha 3D</title>
<meta name="description" content="{t["desc"]}">
<meta property="og:title" content="Fornalha 3D">
<meta property="og:description" content="{t["desc"]}">
<meta property="og:image" content="/img/janela-forjar.webp">
<meta name="theme-color" content="#100e0c">
<link rel="icon" href="/icone.png">
<link rel="alternate" hreflang="{t["outra_lang"]}" href="{t["outra"]}">
<link rel="preload" href="/fontes/cormorant-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/estilo.css">
</head>
<body>
<!-- gerado por site/gerar/inicio.py: edite lá -->
<header class="topo"><div class="largura">
  <img src="/icone.png" alt=""><strong>Fornalha<small>3D</small></strong>
  <nav>{nav}<a href="{t["conta"]}">{t["nav_conta"]}</a><a href="{t["outra"]}" hreflang="{t["outra_lang"]}">{t["outra_nome"]}</a></nav>
</div></header>
<main>
<section class="abertura"><div class="largura grade-abertura">
  <div>
    <h1>{t["h1"]}</h1>
    <p class="lead">{t["lead"]}</p>
    <div class="acoes"><a class="botao quente" href="#comprar">{t["cta1"]}</a><a class="botao" href="#baixar">{t["cta2"]}</a></div>
    <div class="selos">{selos}</div>
  </div>
  <figure>{janela("/img/janela-forjar.webp", t["alt_forjar"], cls="inclinada").replace('loading="lazy"', 'fetchpriority="high"')}<figcaption>{t["cap_forjar"]}</figcaption></figure>
</div></section>

<div class="largura">
<section class="bloco" id="como">
  <p class="rotulo">{t["r_como"]}</p><h2>{t["h_como"]}</h2>
  <div class="passos">{passos}</div>
</section>

<section class="bloco" id="o-que-faz">
  <p class="rotulo">{t["r_faz"]}</p><h2>{t["h_faz"]}</h2>
  <div class="grade">{cards}</div>
</section>

<section class="bloco vitrine">
  <div>
    <p class="rotulo">{t["r_conc"]}</p><h2>{t["h_conc"]}</h2>
    <p class="lead">{t["p_conc"]}</p>
    <ul class="lista-check">{lis(t["conc_lista"])}</ul>
  </div>
  <figure><div class="conceitos">
    <img src="/img/templario-referencia.webp" alt="{t["alt_templ1"]}" width="640" height="960" loading="lazy">
    <img src="/img/templario-conceito.webp" alt="{t["alt_templ2"]}" width="512" height="512" loading="lazy">
  </div><figcaption>{t["cap_templ"]}</figcaption></figure>
</section>

<section class="bloco vitrine invertida">
  <div>
    <p class="rotulo">{t["r_ia"]}</p><h2>{t["h_ia"]}</h2>
    <p class="lead">{t["p_ia"]}</p>
    <ul class="lista-check">{lis(t["ia_lista"])}</ul>
  </div>
  <figure>{janela("/img/janela-agentes.webp", t["alt_ag"])}<figcaption>{t["cap_ag"]}</figcaption></figure>
</section>

<section class="bloco" id="testado">
  <p class="rotulo">{t["r_test"]}</p><h2>{t["h_test"]}</h2>
  <div class="tabela"><table><tr><th>{t["th"][0]}</th><th>{t["th"][1]}</th></tr>{linhas}</table></div>
  <p class="nota">{t["nota_test"]}</p>
  <h3 style="margin-top:36px">{t["r_req"]}</h3>
  <ul class="lista-check">{lis(t["req"])}</ul>
</section>

<section class="bloco" id="comprar">
  <p class="rotulo">{t["r_preco"]}</p><h2>{t["h_preco"]}</h2>
  <div class="precos">
    <div class="cartao destaque">
      <h3>{t["p_titulo"]}</h3>
      <div class="preco">{t["p_valor"]}</div><p>{t["p_sub"]}</p>
      <ul class="lista-check">{lis(t["p_lista"])}</ul>
      <div class="acoes"><a class="botao quente" href="{COMPRA[t["idioma"]]}" rel="noopener">{t["comprar"]}</a></div>
      <p class="nota">{t["nota_pagamento"]}</p>
    </div>
    <div class="cartao" id="baixar">
      <h3>{t["t_titulo"]}</h3>
      <div class="preco">{t["t_valor"]}</div><p>{t["t_sub"]}</p>
      <p>{t["t_texto"]}</p>
      <div id="baixar-area"><p class="nota">{t["carregando"]}</p></div>
      <p class="nota">{t["aviso_ass"]}</p>
    </div>
  </div>
</section>

<section class="bloco" id="perguntas">
  <p class="rotulo">{t["r_faq"]}</p><h2>{t["h_faq"]}</h2>
  {faq}
</section>

<section class="chamada" id="apoiar">
  <h2>{t["h_final"]}</h2>
  <p class="lead" style="margin:0 auto">{t["p_final"]}</p>
  <div class="acoes"><a class="botao quente" href="#comprar">{t["cta1"]}</a><a class="botao" href="#baixar">{t["cta2"]}</a></div>
  <p class="nota" style="max-width:560px;margin:8px auto 0"><strong>{t["r_apoiar"]}:</strong> {t["p_apoiar"]}</p>
</section>
</div>
</main>
<footer><div class="largura">{rod}<p>{t["rod_txt"]}</p></div></footer>
<script src="/site.js"></script>
</body>
</html>
'''

for t in T.values():
    with open(os.path.join(PUB, t["arq"]), "w", encoding="utf-8") as f:
        f.write(pagina(t))
    print("gerado", t["arq"])
