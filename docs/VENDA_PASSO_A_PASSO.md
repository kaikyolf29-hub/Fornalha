# Venda da Fornalha 3D: como está montada e o pouco que falta o criador fazer

> Atualizado em 28/11/2026 (noite). Pedido do criador: "o máximo que você conseguir fazer; para mim, só o que for
> extremamente necessário". Decisões: conta da Stripe **"Sterling AI"** (nome da empresa, vai mudar depois),
> **direto no modo real**. Os nomes dos menus estão como aparecem na tela (em inglês) com a tradução ao lado.

## Como a loja funciona
1. O site (`https://fornalha3d.trama-kaiky.workers.dev`, Cloudflare Workers ligado ao GitHub, só páginas estáticas da pasta `site/publico`) mostra a
   Fornalha, o preço, o botão **Comprar** e o botão de baixar a **versão de teste** (14 dias, tudo liberado).
2. **Comprar** abre um **link de pagamento da Stripe** (modo real): **R$ 79** para quem está no Brasil (cartão ou
   Pix) e **US$ 15** fora. Na fatura aparece "<PREFIXO DA CONTA>* FORNALHA 3D" (hoje STERLING AI; vai virar HAVOCSTAR).
3. A Stripe avisa a função **"loja"** no Supabase (webhook com assinatura conferida). A função grava a compra e
   gera a **chave de ativação**, assinada com a chave privada da loja, que **nunca sai do banco**.
4. A Stripe manda a pessoa para a página **Obrigado**, que mostra a chave e os botões de baixar.
5. Na Fornalha: **Ajustes → Ativar → colar a chave**. O app confere no PC, **sem internet** (a chave pública da loja
   está embutida no app).
6. Atualizações: **Ajustes → Procurar atualização** abre o site. Em **Minha conta** a pessoa entra com o e-mail (link
   no e-mail, pelo Supabase) e vê as chaves e o download da versão nova.
7. Instaladores: ficam no **Storage privado do Supabase**. Só vão para lá quando você manda (passo 3 abaixo); o
   GitHub não guarda mais o instalador.

**Sem chave secreta da Stripe em lugar nenhum.** A "chave secreta" (`sk_live_...`) é a senha da conta Stripe para
programas: com ela dá para criar cobranças, ver clientes e fazer estornos. O desenho com link de pagamento não
precisa dela, então ela não foi criada e não pode vazar. O único segredo da Stripe é o do **webhook**: ele só serve
para provar que o aviso de compra veio da Stripe, e está guardado na tabela privada do banco.

## O que já está feito (pelos conectores, 28/11)
| Onde | O quê |
|---|---|
| Stripe (modo real) | produto `prod_fornalha3d_acesso_antecipado`; preço `price_1UguO6D1K5eXbkaBSQWlwmeX` (USD 15 + BRL 79); links de pagamento pt (`https://buy.stripe.com/6oUdR8h1GabufJf362cjS01`) e en (`https://buy.stripe.com/00w7sKfXC4RafJf8qmcjS02`); webhook `we_1UgudCD1K5eXbkaBAqnHRCwx` para a função `loja` |
| Supabase | projeto **`fornalha-loja`** (São Paulo, grátis); tabelas `compras`, `config`, `arquivos`, `versoes` (todas fechadas ao público); balde privado `instaladores`; função **`loja`** publicada; par de chaves da loja criado pela própria função. O **"matsu-loja" foi pausado** (o conector não exclui); o **"mirante" não foi tocado** |
| Cloudflare | bucket R2 `fornalha-instaladores` (vazio, sem uso por enquanto: fica para quando o Storage grátis do Supabase ficar pequeno) |
| GitHub | nada a configurar: o CI envia o instalador com a identidade do próprio GitHub (OIDC), sem segredo |
| Teste | aviso de compra assinado com o segredo real → a função aceitou, a chave saiu e confere com a chave pública; compra de outro produto da conta Sterling AI foi **recusada**; o registro de teste foi apagado |

## O que falta você fazer (só o que os conectores não alcançam)
### 1. Publicar o site na Cloudflare — FEITO (29/11)
Ligado pelo **Workers** (não Pages): projeto `fornalha3d`, ramo de produção `claude/eloquent-brahmagupta-75ilfh`, com o
`wrangler.jsonc` da raiz do repositório. Cada push nesse ramo publica de novo sozinho. Endereço:
**https://fornalha3d.trama-kaiky.workers.dev**. Se um dia o ramo principal mudar, troque em **Settings → Build → Production
branch** (tela em inglês).

### 2. Login do "Minha conta" no Supabase — FEITO (29/11)
**supabase.com/dashboard** → projeto **fornalha-loja** → **Authentication** → **URL Configuration**:
- **Site URL**: `https://fornalha3d.trama-kaiky.workers.dev` → **Save**.
- **Redirect URLs** → **Add URL** → cole `https://fornalha3d.trama-kaiky.workers.dev/**` → **Save** (os dois asteriscos
  valem para todas as páginas do site, em português e em inglês).

(O conector do Supabase não mexe nessa tela; sem isso, o link do e-mail leva para um endereço errado.)

### 3. Pôr uma versão na loja (quando quiser; tela em inglês) — a 0.1.0 já foi publicada em 29/11
**github.com/kaikyolf29-hub/Fornalha** → **Actions** → **Instaladores** → **Run workflow** → escolha o ramo → marque
**publicar_na_loja** → **Run workflow**. Depois dos testes (cerca de 1 hora), o job **"Publicar na loja"** fica ✓ e o
site passa a oferecer o download. Se preferir, me diga "pode publicar" e eu disparo daqui.

### 4. Compra de verdade para testar (antes de divulgar)
A loja está no modo real, então o teste é uma compra de verdade que você estorna:
1. Instale pelo site e veja em **Ajustes** "Versão de teste: faltam 14 dias".
2. No site, **Comprar** → pague **R$ 79** (Pix ou cartão).
3. A página **Obrigado** mostra a chave → **Ajustes → Ativar** → "Ativada ✓".
4. **Minha conta** → entre com o e-mail → a chave aparece de novo.
5. Estorno: no painel da Stripe, **Payments** (Pagamentos) → a compra → **Refund** (Reembolsar). Ou me peça que eu
   faço pelo conector. A taxa da Stripe pode não voltar (alguns reais).

### 5. Antes de divulgar
- Revisar os **termos** e a **privacidade** (`site/publico/termos.html`, `privacidade.html` e as versões em inglês):
  são rascunhos feitos por IA, **não são orientação jurídica**. Preencha os campos entre colchetes.
- Seu teste no PC (TESTE_DO_CRIADOR, itens 9h e 9i).
- (Opcional) Stripe → **Settings → Customer emails** → ligar **Successful payments** (recibo por e-mail).
- (Opcional) Supabase → matsu-loja → **Settings → General → Delete project**, se quiser apagar de vez (apaga para sempre).
- GitHub Sponsors: quando o GitHub aprovar, me avise e eu ponho o link.
- Trocar o nome da conta para **HavocStar** (decidido em 29/11): Stripe → **Settings → Business → Public details** (tela em
  inglês) → **Public business name** `HavocStar`, **Statement descriptor** `HAVOCSTAR`, **Shortened descriptor**
  `HAVOCSTAR` → enviar a logo nova em **Settings → Business → Branding** → **Save**. Nada na loja precisa mudar.

## Reembolso e chave cancelada (pedido do criador em 02/12/2026)
O app continua sem internet; a chave de uma compra reembolsada é cancelada assim:
1. **Reembolso total na Stripe** → o aviso `charge.refunded` chega na função `loja`, que acha a compra pelo
   `payment_intent` e marca `reembolsada_em`. A chave some de **Minha conta** e da página Obrigado.
   Uma vez só, na Stripe (tela em inglês): **Developers → Webhooks** → o endpoint da `loja` → **Add events** →
   `charge.refunded`. Sem isso, marque à mão (o agente faz pelo conector do Supabase).
   Compra com cupom de 100% não tem pagamento: cancele à mão, se precisar.
2. **Antes de cada versão**: `node scripts/loja/canceladas.mjs` atualiza
   `crates/fornalha-core/manifest/chaves_canceladas.json` (só o SHA-256 do código da compra) → commit.
   O job "Publicar na loja" é **recusado** se faltar alguma chave cancelada nesse arquivo.
3. No app, essa versão não ativa a chave cancelada e desliga a que já estava ativada (aviso em Ajustes).
   Quem não atualizar segue com a versão que já tinha: é o limite de não usar internet.

## Limites do plano grátis (para acompanhar)
- **Storage do Supabase**: 1 GB no total, 50 MB por arquivo (o que passar disso vai sozinho para o R2, pelo Worker do site, até 100 MB) e 5 GB de download por mês (≈ 300 downloads de um
  instalador de 15 MB). Se o AppImage passar de 50 MB, ele não vai para a loja (o CI avisa) e ficam o .exe, o .deb e o
  .rpm. Quando apertar: mudar os downloads para o R2 (já criado; não cobra a saída de dados).
- **Projeto grátis do Supabase pausa depois de 1 semana sem uso**. As visitas ao site contam como uso; se pausar, é
  só abrir o painel e clicar em **Restore**.
- **E-mails do login**: o e-mail grátis do Supabase manda poucos por hora. Para muitas vendas, ligar um SMTP próprio
  (**Authentication → Emails → SMTP Settings**).
