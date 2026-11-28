# Venda da Fornalha 3D: o que falta o criador fazer (passo a passo)

> Escrito em 28/11/2026 pela sessão da Fase 5. O agente não cria conta, não aceita termos e não vê nem copia
> segredo: cada segredo é colado **por você**, direto no painel. **Nunca cole uma chave secreta no chat.**
> Os nomes dos menus estão **como aparecem na tela** (a maioria em inglês) com a tradução ao lado.

## Como a loja funciona (resumo)
1. A pessoa entra no site (`https://fornalha3d.pages.dev`, Cloudflare Pages), baixa a **versão de teste** (14 dias,
   tudo liberado) ou clica em **Comprar**.
2. **Comprar** abre o Checkout da Stripe: **R$ 79** para quem está no Brasil e **US$ 15** para quem está fora
   (um preço com as duas moedas; a Stripe escolhe pela localização da pessoa).
3. Depois de pagar, a página **Obrigado** mostra a **chave de ativação** (`FORNALHA-...`) e os botões de baixar. A compra
   fica gravada no Supabase (pelo webhook da Stripe e pela própria página, o que chegar primeiro).
4. Na Fornalha: **Ajustes → Ativar → colar a chave**. O app confere a assinatura **no PC, sem internet**.
5. Atualização: **Ajustes → Procurar atualização** só abre o site; em **Minha conta** a pessoa entra com o e-mail
   (link no e-mail, do Supabase) e baixa a versão nova.
6. Os instaladores ficam num **bucket R2 privado**. O CI manda cada compilação para lá; a loja só entrega a que você
   escolher no workflow **"Publicar versão na loja"**.

O site e o "Worker" saem juntos: são **Cloudflare Pages com Functions** (pasta `site/`). Por isso basta **ligar o
repositório uma vez** no painel da Cloudflare; não precisa publicar Worker à parte.

---

## 0. Antes de tudo: uma pergunta sobre a Stripe
O conector da Stripe nesta sessão mostra **só uma conta, "Sterling AI", e só no modo real (live)**, sem sandbox de
teste. Duas coisas para você conferir:
- **É essa a conta que vai vender a Fornalha?** Se for outra, conecte a certa.
- Para eu montar o produto **em modo de teste**, reconecte o conector da Stripe escolhendo a **sandbox** (ou o
  "Test mode") dessa conta. Enquanto isso, eu **não crio nada** na conta real.

## 1. Cloudflare: ligar o R2 (painel em inglês)
1. Entre em **dash.cloudflare.com**. Menu da esquerda: **Storage & databases → R2 Object Storage** (em algumas contas
   aparece só **R2**).
2. Clique em **Purchase R2 Plan / Enable R2** ("ligar o R2"). Pede um cartão, mas o plano grátis cobre 10 GB e não
   cobra saída de dados. **O aceite é seu.**
3. Me avise: eu crio o bucket **`fornalha-instaladores`** pelo conector (ou você: **Create bucket** → nome
   `fornalha-instaladores` → localização automática → **Create bucket**). Ele fica **privado** (não ligue "Public access").
4. Chave para o CI enviar os instaladores: na página do R2, **Manage API tokens** (à direita, "Gerenciar tokens") →
   **Create Account API token** → Permissions: **Object Read & Write** → "Specify bucket(s)": `fornalha-instaladores`
   → **Create API Token**. A tela mostra **Access Key ID** e **Secret Access Key** **uma vez só**: deixe aberta para o passo 2.
   Na página inicial do R2 aparece também o **Account ID** (32 letras).
5. Não crie regra para apagar arquivos sozinha: a versão publicada na loja mora em `compilacoes/<commit>/` e não pode
   sumir. Quando o espaço apertar, me peça para limpar as compilações antigas que não estão publicadas.

## 2. GitHub: segredos e variáveis do CI (tela em inglês)
No repositório **kaikyolf29-hub/Fornalha** → **Settings** (engrenagem, no alto) → menu da esquerda **Secrets and
variables → Actions**.
- Aba **Secrets** → **New repository secret** ("novo segredo"), um por vez:
  | Name | Valor |
  |---|---|
  | `R2_ACCOUNT_ID` | Account ID do passo 1.4 |
  | `R2_ACCESS_KEY_ID` | Access Key ID do passo 1.4 |
  | `R2_SECRET_ACCESS_KEY` | Secret Access Key do passo 1.4 |
- Aba **Variables** → **New repository variable** ("nova variável"):
  | Name | Valor |
  |---|---|
  | `FORNALHA_CHAVE_PUBLICA` | a chave **pública** do passo 4 (pode mandar no chat também) |
  | `R2_BUCKET` | `fornalha-instaladores` (opcional: é o padrão) |

Sem esses segredos o CI continua testando, só não envia o instalador. Desde esta sessão o instalador **não sai mais
como artefato do GitHub** (antes qualquer conta logada podia baixar).

## 3. Cloudflare: publicar o site (tela em inglês)
1. Menu da esquerda: **Compute (Workers) → Workers & Pages** → **Create** (botão azul).
2. Escolha a aba **Pages** (se só aparecer Workers, procure o link **"Looking to deploy Pages? Get started"**) →
   **Import an existing Git repository / Connect to Git** → autorize o GitHub e escolha **Fornalha**.
3. Configuração:
   - **Project name**: `fornalha3d` (vira `fornalha3d.pages.dev`; se o nome estiver ocupado, me diga qual ficou: o app
     tem o endereço do site embutido em `crates/fornalha-core/src/acesso.rs`).
   - **Production branch**: o ramo em que este trabalho for juntado (me diga qual; hoje o trabalho está em
     `claude/eloquent-brahmagupta-75ilfh`).
   - **Framework preset**: `None`. **Build command**: vazio. **Build output directory**: `publico`.
   - **Root directory (advanced)**: `site`.
   → **Save and Deploy**.
4. Depois do primeiro deploy, no projeto: **Settings → Bindings → Add → R2 bucket**: Variable name **`INSTALADORES`**,
   bucket `fornalha-instaladores` → **Save**.
5. **Settings → Variables and Secrets → Add** (para "Production"; depois repita para "Preview" se quiser testar lá):
   | Type | Name | Valor (de onde vem) |
   |---|---|---|
   | Text | `SITE_URL` | `https://fornalha3d.pages.dev` |
   | Text | `STRIPE_PRICE_ID` | `price_...` (passo 5) |
   | Text | `SUPABASE_URL` | passo 6 |
   | Text | `SUPABASE_ANON_KEY` | passo 6 (é pública) |
   | **Secret** | `STRIPE_SECRET_KEY` | passo 5 |
   | **Secret** | `STRIPE_WEBHOOK_SECRET` | passo 5 |
   | **Secret** | `SUPABASE_SERVICE_ROLE_KEY` | passo 6 |
   | **Secret** | `CHAVE_PRIVADA_ASSINATURA` | passo 4 |
6. **Deployments → (o último) → ⋯ → Retry deployment**, para as variáveis valerem.

## 4. Chave de assinatura da loja (no seu navegador, nunca no chat)
1. Abra **`https://fornalha3d.pages.dev/ferramentas/chave-da-loja.html`** (português). A página roda só no seu
   navegador; nada é enviado.
2. **Gerar o par de chaves** → **Copiar a privada** → cole na Cloudflare como segredo `CHAVE_PRIVADA_ASSINATURA` (passo 3.5).
3. **Copiar a pública** → cole no GitHub como variável `FORNALHA_CHAVE_PUBLICA` (passo 2) e me mande no chat (é pública).
4. Feche a aba. Faça isso **uma vez só**: trocar o par invalida as chaves já vendidas nos instaladores novos.

## 5. Stripe (painel em inglês ou português, conforme a sua conta)
**Primeiro tudo em modo de teste** (chave aparece como `sk_test_...`). Nada de cobrança real sem o seu "pode".
1. **Product catalog** (Catálogo de produtos) → **+ Add product**: Name `Fornalha 3D — acesso antecipado`;
   **One-off** (avulso); Price **15.00 USD** → em "More pricing options"/"Add a price by currency" adicione **BRL 79,00**
   → **Save**. Abra o preço e copie o **ID `price_...`** → Cloudflare `STRIPE_PRICE_ID`.
   *(Se o conector estiver em modo de teste, eu faço este passo por você.)*
   Por que assim: com o preço em USD + opção BRL (`currency_options`), o Checkout mostra **R$ 79 exatos** no Brasil e
   **US$ 15** fora. A "Adaptive Pricing" converteria pelo câmbio (não daria R$ 79 redondo), então **não** é ela.
2. **Developers → API keys** → **Create restricted key** ("chave restrita") → nome `loja-fornalha` → permissão
   **Checkout Sessions: Write** → **Create key** → copie e cole na Cloudflare como segredo `STRIPE_SECRET_KEY`.
3. **Developers → Webhooks → + Add destination / Add endpoint**: URL
   `https://fornalha3d.pages.dev/api/stripe-webhook`; eventos **`checkout.session.completed`** e
   **`checkout.session.async_payment_succeeded`** → criar → **Signing secret → Reveal** (`whsec_...`) → Cloudflare
   segredo `STRIPE_WEBHOOK_SECRET`.
4. **Settings → Customer emails** (E-mails para clientes): ligue **Successful payments** (recibo por e-mail).
5. (Opcional) **Settings → Payment methods**: Pix para o Brasil, se a sua conta oferecer.

## 6. Supabase (tela em inglês)
> Situação em 28/11: a conta grátis já tem 2 projetos, numa organização criada pela integração da Vercel:
> **"mirante"** (em uso: o app de notícias, ~12 mil notícias — **não mexer**) e **"matsu-loja"** (criado em 14/11,
> **sem nenhuma tabela**). Caminho mais simples: usar o "matsu-loja" para a Fornalha (pule o passo 6.1; se quiser,
> renomeie em Project Settings → General → Project name). Se preferir um projeto novo e não houver vaga, só você
> decide pausar ou excluir outro (Settings → General → "Pause project"/"Delete project"; excluir apaga os dados para
> sempre). Como a organização é da Vercel, criar ou excluir pode ter de passar pelo painel da Vercel.

1. **New project** → nome `fornalha-loja` → região **South America (São Paulo)** → senha forte → **Create**.
2. **SQL Editor → New query** → cole o arquivo `site/supabase/compras.sql` → **Run**. (Se o conector do Supabase
   estiver ligado, eu rodo isso.)
3. **Project Settings → API Keys** → aba **Legacy API keys**: `anon` (`public`) → Cloudflare `SUPABASE_ANON_KEY`;
   `service_role` → **Reveal** → Cloudflare segredo `SUPABASE_SERVICE_ROLE_KEY`. **Project Settings → Data API**:
   Project URL → Cloudflare `SUPABASE_URL`.
4. **Authentication → URL Configuration**: Site URL `https://fornalha3d.pages.dev`; em **Redirect URLs → Add URL**:
   `https://fornalha3d.pages.dev/conta.html` e `https://fornalha3d.pages.dev/en/conta.html`.
5. Aviso: o e-mail grátis do Supabase manda **poucos e-mails por hora** (bom para o teste). Antes de vender de verdade,
   ligue um SMTP próprio em **Authentication → Emails → SMTP Settings** (ex.: o e-mail do domínio, quando houver).

## 7. Colocar uma versão na loja
1. Depois dos segredos do passo 2, cada push gera os instaladores e manda para o R2 (`compilacoes/<commit>/`).
2. Quando o CI **Instaladores** estiver ✓: **Actions → Publicar versão na loja → Run workflow** → `commit` (as 40
   letras do commit, em "Instaladores" → a execução → o commit) e o nome da versão → **Run workflow**.
3. O site passa a mostrar os botões de baixar daquela versão.

## 8. Compra de teste completa (antes de abrir as vendas)
1. Instale pelo site (versão de teste) e veja em **Ajustes** "Versão de teste: faltam 14 dias".
2. No site, **Comprar** → no Checkout use o e-mail `seuemail+location_BR@...` (mostra real) e o cartão de teste
   **4242 4242 4242 4242**, validade futura, CVC qualquer. Repita com `+location_US` para ver dólar.
3. A página **Obrigado** deve mostrar a chave. Cole em **Ajustes → Ativar**: deve aparecer "Ativada ✓".
4. Em **Minha conta**, entre com o e-mail e veja a chave de novo.
5. Confira na Stripe (Developers → Webhooks → o endpoint) que o evento foi entregue com **200**.

## 9. Abrir as vendas (só com o seu "pode")
- Teste do instalador definitivo no seu PC (TESTE_DO_CRIADOR, item 9h) e a compra de teste do passo 8.
- Revisar os **termos** e a **privacidade** (`site/publico/termos.html`, `privacidade.html` e as versões em inglês):
  são rascunhos feitos por IA, **não são orientação jurídica**; preencha os campos entre colchetes.
- Trocar na Cloudflare `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` e `STRIPE_PRICE_ID` pelos do **modo real**
  (criar o produto e o webhook de novo no modo real).
- GitHub Sponsors: quando o GitHub aprovar, me avise para pôr o link no site (hoje o site diz "em breve").
