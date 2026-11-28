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

## 0. O que eu já fiz pelos conectores (28/11, noite)
Decisão do criador: **conta da Stripe "Sterling AI" (nome da empresa; vai mudar depois) e direto no modo real.**
- **Cloudflare R2:** bucket **`fornalha-instaladores`** criado (privado, sem acesso público).
- **Supabase:** projeto **`fornalha-loja`** criado em São Paulo (plano grátis, sem custo) e a tabela `compras` pronta
  (RLS ligado, sem acesso público). Para abrir a vaga, o **"matsu-loja" foi pausado** (o conector não exclui projeto).
  Se quiser excluir de vez: supabase.com/dashboard → matsu-loja → **Settings → General → Delete project** (tela em
  inglês; apaga para sempre). O **"mirante" não foi tocado.**
- **Stripe (modo real):** produto **`Fornalha 3D — acesso antecipado`** com o preço **`price_1UguO6D1K5eXbkaBSQWlwmeX`**
  (US$ 15 padrão + R$ 79 para o Brasil). Ninguém foi cobrado. Na fatura do cartão aparece "STERLING AI* FORNALHA 3D".
- **Não fiz** (de propósito): a chave secreta da Stripe e o webhook, porque o segredo apareceria para mim; você cria no
  painel (passo 5).

Valores prontos para colar na Cloudflare (passo 3.5; nenhum é segredo):
| Name | Valor |
|---|---|
| `SITE_URL` | `https://fornalha3d.pages.dev` |
| `STRIPE_PRICE_ID` | `price_1UguO6D1K5eXbkaBSQWlwmeX` |
| `SUPABASE_URL` | `https://epnhhtqishyideuxgdix.supabase.co` |
| `SUPABASE_ANON_KEY` | a chave `anon` do passo 6.3 (pública; também posso te mandar) |

## 1. Cloudflare: chave do R2 para o CI (painel em inglês)
1–3. **Feito:** R2 ligado por você e bucket `fornalha-instaladores` criado por mim (privado; não ligue "Public access").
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

## 5. Stripe (modo real; painel em inglês ou português, conforme a sua conta)
1. **Feito:** produto e preço (`price_1UguO6D1K5eXbkaBSQWlwmeX`). Por que USD padrão + BRL: com `currency_options`, o
   Checkout mostra **R$ 79 exatos** no Brasil (com Pix, que a sua conta já tem) e **US$ 15** no resto do mundo; com real
   como padrão, quem está na Europa veria R$ 79.
2. **Developers → API keys** → **Create restricted key** ("chave restrita") → nome `loja-fornalha` → permissão
   **Checkout Sessions: Write** → **Create key** → copie e cole na Cloudflare como segredo `STRIPE_SECRET_KEY`.
3. **Developers → Webhooks → + Add destination / Add endpoint**: URL
   `https://fornalha3d.pages.dev/api/stripe-webhook`; eventos **`checkout.session.completed`** e
   **`checkout.session.async_payment_succeeded`** → criar → **Signing secret → Reveal** (`whsec_...`) → Cloudflare
   segredo `STRIPE_WEBHOOK_SECRET`.
4. **Settings → Customer emails** (E-mails para clientes): ligue **Successful payments** (recibo por e-mail).
5. **Settings → Payment methods**: confira que **Pix** e **Cartões** estão ligados (o Pix aparece para quem paga em real).

## 6. Supabase (tela em inglês)
1–2. **Feito:** projeto `fornalha-loja` (São Paulo) com a tabela `compras`.
3. Em supabase.com/dashboard → **fornalha-loja** → **Project Settings → API Keys** → aba **Legacy API keys**: `anon` (`public`) → Cloudflare `SUPABASE_ANON_KEY`;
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

## 8. Compra de verdade para testar (antes de divulgar)
Como a loja está no modo real, o teste é uma compra de verdade que você mesmo estorna:
1. Instale pelo site (versão de teste) e veja em **Ajustes** "Versão de teste: faltam 14 dias".
2. No site, **Comprar** → pague **R$ 79 com Pix** (ou cartão).
3. A página **Obrigado** deve mostrar a chave. Cole em **Ajustes → Ativar**: deve aparecer "Ativada ✓".
4. Em **Minha conta**, entre com o e-mail e veja a chave de novo.
5. Na Stripe: **Developers → Webhooks → o endpoint** mostra o evento entregue com **200**.
6. Estorno: **Payments** (Pagamentos) → a compra → **Refund** (Reembolsar). A taxa da Stripe pode não voltar
   (alguns reais). Se preferir, eu faço o estorno pelo conector quando você mandar.

## 9. Antes de divulgar
- Teste do instalador definitivo no seu PC (TESTE_DO_CRIADOR, itens 9h e 9i) e a compra do passo 8.
- Revisar os **termos** e a **privacidade** (`site/publico/termos.html`, `privacidade.html` e as versões em inglês):
  são rascunhos feitos por IA, **não são orientação jurídica**; preencha os campos entre colchetes.
- GitHub Sponsors: quando o GitHub aprovar, me avise para pôr o link no site (hoje o site diz "em breve").
