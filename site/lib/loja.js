// Núcleo da loja da Fornalha 3D. Roda na função "loja" do Supabase (Deno) e nos testes do Node.
// Sem dependências: só Web Crypto e fetch.
//
// Desenho (28/11, noite, pedido do criador: "o máximo que você conseguir fazer"):
// - Pagamento por Payment Link da Stripe (sem chave secreta da Stripe em lugar nenhum).
// - O webhook da Stripe chega na função; o segredo do webhook e o par de chaves de assinatura ficam na tabela
//   privada public.config (RLS sem policy: só a chave de serviço lê).
// - Instaladores no Storage privado do Supabase; o CI envia com o token OIDC do GitHub (sem segredo no GitHub).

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

/** Links de pagamento da Fornalha (modo real, criados em 28/11). A conta da Stripe vende outros produtos também. */
export const LINKS_DA_FORNALHA = ["plink_1UgudSD1K5eXbkaBhm1wJpRC", "plink_1UgudcD1K5eXbkaBZMerZArg"];
export const URL_COMPRA = { pt: "https://buy.stripe.com/6oUdR8h1GabufJf362cjS01", en: "https://buy.stripe.com/00w7sKfXC4RafJf8qmcjS02" };

/** Só gera chave para compra feita por um link da Fornalha (nunca para os outros produtos da mesma conta). */
export function ehDaFornalha(sessao) {
  return !!sessao && LINKS_DA_FORNALHA.includes(sessao.payment_link);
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
  // "no_payment_required": compra de R$ 0 com cupom de 100% (só o criador cria cupons, na Stripe)
  if (!ehDaFornalha(sessao) || !["paid", "no_payment_required"].includes(sessao.payment_status)) return null;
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
      // liga a compra ao pagamento: o aviso de reembolso da Stripe (charge.refunded) só traz o payment_intent
      payment_intent: sessao.payment_intent || null,
    }],
    { prefer: "resolution=ignore-duplicates,return=minimal" },
  );
  return { chave, email };
}

/**
 * Reembolso total na Stripe (evento charge.refunded): marca a compra como reembolsada. A chave dela some de
 * "Minha conta" e entra na lista de chaves canceladas que vai dentro de cada versão nova do app.
 * Reembolso parcial não cancela. Devolve as compras marcadas (vazio se o pagamento não é de uma compra da Fornalha).
 */
export async function marcarReembolso(env, cobranca, agora = new Date()) {
  if (!cobranca || !cobranca.refunded || !cobranca.payment_intent) return [];
  const q = new URLSearchParams({ payment_intent: `eq.${cobranca.payment_intent}`, reembolsada_em: "is.null" });
  return (await supabase(env, "PATCH", `compras?${q}`, { reembolsada_em: agora.toISOString() }, { prefer: "return=representation" })) || [];
}

/** SHA-256 (hex) do código da compra: é o que vai na lista de chaves canceladas (o código em si nunca sai). */
export async function hashDaCompra(compra) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(String(compra))));
}

/** Lista de chaves canceladas (compras reembolsadas), em hash, sem repetição e em ordem. */
export async function chavesCanceladas(env) {
  const r = await supabase(env, "GET", "compras?select=stripe_sessao&reembolsada_em=not.is.null");
  return [...new Set(await Promise.all((r || []).map((c) => hashDaCompra(c.stripe_sessao))))].sort();
}

/** Hashes cancelados na loja que faltam no arquivo do app (manifest/chaves_canceladas.json) de uma versão. */
export function canceladasQueFaltam(naLoja, arquivo) {
  const tem = new Set((arquivo && Array.isArray(arquivo.sha256) ? arquivo.sha256 : []).map((h) => String(h).toLowerCase()));
  return naLoja.filter((h) => !tem.has(h));
}

export async function comprasDoEmail(env, email) {
  const q = new URLSearchParams({ select: "stripe_sessao,email,chave,moeda,valor,criado_em", email: `eq.${email.toLowerCase()}`, reembolsada_em: "is.null", order: "criado_em.desc" });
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

// ---------- Instaladores ----------
export const SISTEMAS = { windows: "Windows (.exe)", deb: "Linux (.deb)", rpm: "Linux (.rpm)", appimage: "Linux (AppImage)" };

export function json(dados, status = 200, extra = {}) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}
