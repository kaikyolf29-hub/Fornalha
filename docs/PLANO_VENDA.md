# Plano da venda (Fase 5) — decidido com o criador em 28/11/2026

> A sessão que fizer a venda começa por aqui e pelo ESTADO.md. Nada vai ao ar sem o criador ver.

## O que o criador decidiu
- **Código continua público** no GitHub, com **todos os direitos reservados** (a licença não muda). Quem
  sabe compilar, compila: aceito.
- **O instalador pronto é para quem paga**, baixado pelo site (não pelo GitHub). Há uma **versão de teste
  grátis** para a pessoa experimentar: **14 dias com tudo liberado**.
- **Preço único de acesso antecipado**, sem porcentagem sobre o que a pessoa ganhar com os jogos: quem pagou
  pode vender os jogos que fizer. **R$ 79** no Brasil e **US$ 15** fora.
- **Real para quem está no Brasil e dólar para quem está fora**, pela Stripe (preço com as duas moedas).
- **Acesso antecipado:** quem compra agora recebe as atualizações novas.
- **Sem itch.io.** **Sem assinatura do instalador** (sem conta de desenvolvedor da Microsoft).
- **Botão "Apoiar":** GitHub Sponsors, quando o GitHub aprovar (pedido pendente). É extra, não a fonte
  principal.
- **Domínio:** por enquanto o subdomínio grátis da Cloudflare (hoje `fornalha3d.trama-kaiky.workers.dev`, pelo Workers); o domínio próprio vem depois.
- **Contas:** o criador já tem Stripe, Cloudflare e Supabase e conecta na sessão nova.

## Decidido depois (28/11, noite)
- **Versão de teste: 14 dias com tudo liberado.** Depois disso, a Fornalha pede a chave (comprar ou ativar).
- **Preço: R$ 79 no Brasil e US$ 15 fora.** Pagamento único, acesso antecipado, com as atualizações novas.
- **Apoiar: GitHub Sponsors** (não o Apoia.se). O pedido do criador está **pendente** no GitHub desde ~14/11;
  a revisão do GitHub costuma levar até duas semanas, mas há relatos de muito mais. O que costuma travar: a
  conta Stripe Connect para receber, o formulário de imposto W-8BEN (para quem não é dos EUA) e a região do
  banco igual à de residência. O criador confere em github.com/sponsors/accounts → o painel diz o passo
  que falta; se tudo estiver feito e continuar parado, abrir chamado no suporte do GitHub.
- **Contas conectadas:** Stripe e Cloudflare (o conector da Cloudflare em uso é o antigo "Workers Bindings":
  cria R2, KV e D1, lê Workers, mas não publica Worker nem Pages; para publicar, ou o criador liga o
  repositório no painel da Cloudflare — Workers/Pages com Git —, ou conecta o conector novo "Cloudflare API",
  mcp.cloudflare.com/mcp). O **Supabase** o criador está conectando.
- **Pedido do criador:** fazer o máximo possível sozinho; quando ele tiver de fazer algo, explicar
  **exatamente onde clicar** e se a tela está em português ou em inglês.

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
