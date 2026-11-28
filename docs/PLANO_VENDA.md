# Plano da venda (Fase 5) — decidido com o criador em 28/11/2026

> A sessão que fizer a venda começa por aqui e pelo ESTADO.md. Nada vai ao ar sem o criador ver.

## O que o criador decidiu
- **Código continua público** no GitHub, com **todos os direitos reservados** (a licença não muda). Quem
  sabe compilar, compila: aceito.
- **O instalador pronto é para quem paga**, baixado pelo site (não pelo GitHub). Há uma **versão de teste
  grátis** para a pessoa experimentar (o limite dela está em "Falta decidir").
- **Preço único de acesso antecipado**, sem porcentagem sobre o que a pessoa ganhar com os jogos: quem pagou
  pode vender os jogos que fizer. Faixa combinada: **R$ 79 a 99** no Brasil e **US$ 15 a 20** fora (o valor
  exato está em "Falta decidir").
- **Real para quem está no Brasil e dólar para quem está fora**, pela Stripe (preço com as duas moedas).
- **Acesso antecipado:** quem compra agora recebe as atualizações novas.
- **Sem itch.io.** **Sem assinatura do instalador** (sem conta de desenvolvedor da Microsoft).
- **Botão "Apoiar":** Apoia.se quando a conta sair (pedido feito em 14/11, ainda sem resposta) e, se
  quiser, GitHub Sponsors. É extra, não a fonte principal.
- **Domínio:** por enquanto o subdomínio grátis da Cloudflare (`*.pages.dev`); o domínio próprio vem depois.
- **Contas:** o criador já tem Stripe, Cloudflare e Supabase e conecta na sessão nova.

## Falta decidir (perguntar ao criador)
1. **Limite da versão de teste:** 14 dias com tudo liberado, ou sem prazo mas só "Projeto de teste" (sem
   marcar "Jogo à venda"), ou os dois.
2. **Valor exato:** em reais (79, 89 ou 99) e em dólar (15, 17 ou 20).

## Como montar (proposta)
- **Site** na Cloudflare Pages: o que a Fornalha faz, com honestidade (o que foi testado — AMD RX 580 e
  processador; o que não foi — placa NVIDIA de verdade), requisitos, preço, botão de compra, versão de teste,
  perguntas comuns, termos de uso e privacidade.
- **Pagamento:** Stripe Checkout com o preço em BRL e USD.
- **Depois do pagamento:** um Worker da Cloudflare recebe o aviso da Stripe (webhook conferido pela
  assinatura), grava a compra no Supabase e entrega a **chave de ativação** e o link do instalador.
- **Instaladores** num bucket R2 privado, com link temporário só para quem comprou (e o de teste, aberto).
- **Atualizações:** quem comprou entra no site com o e-mail (login do Supabase) e baixa a versão nova.
- **Chave de ativação assinada** (Ed25519): o app confere no próprio PC, **sem falar com a internet** (regra
  "sem telemetria"). "Procurar atualização" na janela só abre o site no navegador.
- **CI:** o instalador deixa de sair como artefato público do GitHub (qualquer conta logada baixa artefato de
  repositório público); a versão paga vai direto do CI para o R2.

## Regras que continuam valendo
- O agente **não aceita termos** nem cria contas no lugar do criador. As **chaves secretas** (Stripe, Supabase)
  ficam nas configurações da Cloudflare, postas pelo criador; o agente não vê nem copia.
- Antes de abrir as vendas: **avisos de licença das bibliotecas** dentro do instalador; o criador **testar o
  instalador definitivo** no PC dele; os termos de uso e a privacidade revistos por ele.
- Nada de "funciona na placa X" sem prova nela.
