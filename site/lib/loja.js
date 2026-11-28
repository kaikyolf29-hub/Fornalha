// Núcleo da loja da Fornalha 3D (roda nas Pages Functions da Cloudflare e nos testes do Node).
// Sem dependências: só Web Crypto e fetch.
//
// Segredos (postos pelo criador no painel da Cloudflare; nunca no repositório):
//   STRIPE_SECRET_KEY          chave secreta da Stripe (sk_test_... no teste, sk_live_... na venda)
//   STRIPE_WEBHOOK_SECRET      segredo do webhook (whsec_...)
//   SUPABASE_SERVICE_ROLE_KEY  chave de serviço do Supabase
//   CHAVE_PRIVADA_ASSINATURA   chave privada Ed25519 da loja (PKCS8 em base64url), gerada em ferramentas/chave-da-loja.html
// Variáveis (não secretas):
//   STRIPE_PRICE_ID            preço "Fornalha 3D — acesso antecipado" (USD 15 + opção BRL 79)
//   SUPABASE_URL, SUPABASE_ANON_KEY  (a anon é pública: o login do site usa)
//   SITE_URL                   ex.: https://fornalha3d.pages.dev
// Ligação (binding): INSTALADORES = bucket R2 privado com os instaladores.

export const PRODUTO = "fornalha3d";

const enc = new TextEncoder();

export function b64url(bytes) {
  let s = "";
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function deB64url(txt) {
  const s = txt.replace(/-/g, "+").replace(/_/g, "/");
  const pad = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  const bin = atob(s + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function hex(buf) {
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function iguaisEmTempoConstante(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Confere o cabeçalho Stripe-Signature (HMAC-SHA256 de "t.corpo"), com tolerância de 5 min. */
export async function conferirAssinaturaStripe(corpo, cabecalho, segredo, agoraSeg = Math.floor(Date.now() / 1000), tolerancia = 300) {
  if (!cabecalho || !segredo) return false;
  let t = null;
  const v1 = [];
  for (const p of cabecalho.split(",")) {
    const [k, v] = p.split("=", 2).map((x) => (x || "").trim());
    if (k === "t") t = Number(v);
    else if (k === "v1") v1.push(v);
  }
  if (!t || !v1.length || Math.abs(agoraSeg - t) > tolerancia) return false;
  const chave = await crypto.subtle.importKey("raw", enc.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const esperado = hex(await crypto.subtle.sign("HMAC", chave, enc.encode(`${t}.${corpo}`)));
  return v1.some((s) => iguaisEmTempoConstante(s, esperado));
}

/** Assina os dados da compra e devolve a chave "FORNALHA-<dados>.<assinatura>" (o app confere sem internet). */
export async function gerarChave({ compra, email, data }, chavePrivadaPkcs8B64url) {
  const dados = JSON.stringify({ p: PRODUTO, v: 1, c: compra, e: email || "", d: data || "" });
  const privada = await crypto.subtle.importKey("pkcs8", deB64url(chavePrivadaPkcs8B64url), { name: "Ed25519" }, false, ["sign"]);
  const assinatura = await crypto.subtle.sign({ name: "Ed25519" }, privada, enc.encode(dados));
  return `FORNALHA-${b64url(enc.encode(dados))}.${b64url(assinatura)}`;
}

/** Confere uma chave com a chave pública (32 bytes em base64url). Igual ao que o app faz em Rust. */
export async function conferirChave(chave, publicaB64url) {
  const limpa = String(chave).replace(/\s+/g, "");
  if (!limpa.startsWith("FORNALHA-")) return null;
  const [d, a] = limpa.slice(9).split(".");
  if (!d || !a) return null;
  const publica = await crypto.subtle.importKey("raw", deB64url(publicaB64url), { name: "Ed25519" }, false, ["verify"]);
  const ok = await crypto.subtle.verify({ name: "Ed25519" }, publica, deB64url(a), deB64url(d));
  if (!ok) return null;
  const dados = JSON.parse(new TextDecoder().decode(deB64url(d)));
  return dados.p === PRODUTO && dados.v === 1 ? dados : null;
}

/** Data AAAA-MM-DD (UTC) de um horário em segundos. */
export function dataDe(seg) {
  return new Date(seg * 1000).toISOString().slice(0, 10);
}

// ---------- Stripe ----------
function formulario(obj, prefixo = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    const nome = prefixo ? `${prefixo}[${k}]` : k;
    if (v === undefined || v === null) continue;
    if (typeof v === "object") formulario(v, nome, out);
    else out.append(nome, String(v));
  }
  return out;
}

export async function stripe(env, metodo, caminho, corpo) {
  const r = await fetch(`https://api.stripe.com/v1/${caminho}`, {
    method: metodo,
    headers: {
      authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: corpo ? formulario(corpo) : undefined,
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Stripe: ${(j.error && j.error.message) || r.status}`);
  return j;
}

/** Abre o Checkout da Stripe. O preço tem USD (padrão) e BRL em currency_options: a Stripe mostra real no Brasil. */
export async function criarCheckout(env, idioma) {
  const site = (env.SITE_URL || "").replace(/\/$/, "");
  const en = idioma === "en";
  return stripe(env, "POST", "checkout/sessions", {
    mode: "payment",
    line_items: { 0: { price: env.STRIPE_PRICE_ID, quantity: 1 } },
    locale: en ? "en" : "pt-BR",
    success_url: `${site}${en ? "/en" : ""}/obrigado.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}${en ? "/en/" : "/"}#comprar`,
    // recibo e chave vão para o e-mail que a pessoa digitar no Checkout
    customer_creation: "if_required",
    metadata: { produto: PRODUTO },
    // a conta da Stripe é a Sterling AI: na fatura do cartão aparece "STERLING AI* FORNALHA 3D"
    payment_intent_data: { statement_descriptor_suffix: "FORNALHA 3D", metadata: { produto: PRODUTO } },
  });
}

// ---------- Supabase (só pela chave de serviço, no servidor) ----------
async function supabase(env, metodo, caminho, corpo, extra = {}) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/${caminho}`, {
    method: metodo,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "content-type": "application/json",
      ...extra,
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error(`Supabase: ${r.status} ${await r.text()}`);
  const txt = await r.text(); // "return=minimal" volta sem corpo (201/204)
  return txt ? JSON.parse(txt) : null;
}

/**
 * Registra a compra (uma vez por sessão do Checkout) e devolve {chave, email}.
 * A chave sai da data da sessão (não da hora de agora): a mesma compra gera sempre a mesma chave.
 */
export async function registrarCompra(env, sessao) {
  if (sessao.payment_status !== "paid") return null;
  const email = ((sessao.customer_details && sessao.customer_details.email) || sessao.customer_email || "").toLowerCase();
  const chave = await gerarChave({ compra: sessao.id, email, data: dataDe(sessao.created) }, env.CHAVE_PRIVADA_ASSINATURA);
  await supabase(
    env,
    "POST",
    "compras?on_conflict=stripe_sessao",
    [{
      stripe_sessao: sessao.id,
      email,
      chave,
      moeda: sessao.currency,
      valor: sessao.amount_total,
      modo_real: !!sessao.livemode,
    }],
    { prefer: "resolution=ignore-duplicates,return=minimal" },
  );
  return { chave, email };
}

export async function comprasDoEmail(env, email) {
  const q = new URLSearchParams({ select: "stripe_sessao,email,chave,moeda,valor,criado_em", email: `eq.${email.toLowerCase()}`, order: "criado_em.desc" });
  return supabase(env, "GET", `compras?${q}`);
}

/** E-mail confirmado de quem entrou no site (token do login do Supabase). */
export async function emailDoLogin(env, token) {
  if (!token) return null;
  const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_ANON_KEY, authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u && u.email && (u.email_confirmed_at || u.confirmed_at) ? u.email.toLowerCase() : null;
}

// ---------- Instaladores (R2 privado) ----------
export const SISTEMAS = { windows: "Windows (.exe)", deb: "Linux (.deb)", rpm: "Linux (.rpm)", appimage: "Linux (AppImage)" };

/** Lê atual.json (escrito pelo workflow "Publicar versão na loja", só quando o criador manda). */
export async function versaoAtual(env) {
  const o = env.INSTALADORES && (await env.INSTALADORES.get("atual.json"));
  return o ? o.json() : null;
}

export function json(dados, status = 200, extra = {}) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}
