// Testes da loja (node --test site/testes). Sem rede: o fetch é simulado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { conferirAssinaturaStripe, gerarChave, conferirChave, b64url, registrarCompra, dataDe, ehDaFornalha, LINKS_DA_FORNALHA, URL_COMPRA, marcarReembolso, hashDaCompra, chavesCanceladas, canceladasQueFaltam } from "../lib/loja.js";

async function parDeChaves() {
  const k = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const privada = b64url(await crypto.subtle.exportKey("pkcs8", k.privateKey));
  const publica = b64url(await crypto.subtle.exportKey("raw", k.publicKey));
  return { privada, publica };
}

async function assinarStripe(corpo, segredo, t) {
  const c = await crypto.subtle.importKey("raw", new TextEncoder().encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", c, new TextEncoder().encode(`${t}.${corpo}`));
  return `t=${t},v1=${[...new Uint8Array(s)].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

test("assinatura do webhook da Stripe: certa passa; errada, velha ou sem segredo não", async () => {
  const corpo = '{"type":"checkout.session.completed"}';
  const t = 1_800_000_000;
  const cab = await assinarStripe(corpo, "whsec_teste", t);
  assert.equal(await conferirAssinaturaStripe(corpo, cab, "whsec_teste", t + 10), true);
  assert.equal(await conferirAssinaturaStripe(corpo + " ", cab, "whsec_teste", t + 10), false);
  assert.equal(await conferirAssinaturaStripe(corpo, cab, "whsec_outro", t + 10), false);
  assert.equal(await conferirAssinaturaStripe(corpo, cab, "whsec_teste", t + 3600), false);
  assert.equal(await conferirAssinaturaStripe(corpo, null, "whsec_teste", t), false);
  assert.equal(await conferirAssinaturaStripe(corpo, cab, "", t), false);
});

test("chave gerada pela loja é conferida com a pública e não com outra", async () => {
  const a = await parDeChaves();
  const b = await parDeChaves();
  const chave = await gerarChave({ compra: "cs_test_1", email: "p@exemplo.com", data: "2026-11-28" }, a.privada);
  assert.match(chave, /^FORNALHA-[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(await conferirChave(chave, a.publica), { p: "fornalha3d", v: 1, c: "cs_test_1", e: "p@exemplo.com", d: "2026-11-28" });
  assert.equal(await conferirChave(chave, b.publica), null);
  // a mesma compra gera a mesma chave (Ed25519 é determinístico)
  assert.equal(await gerarChave({ compra: "cs_test_1", email: "p@exemplo.com", data: "2026-11-28" }, a.privada), chave);
});

test("a chave de exemplo que o teste do Rust confere continua válida", async () => {
  const f = JSON.parse(readFileSync(new URL("../../crates/fornalha-core/tests/fixtures/chave_da_loja.json", import.meta.url)));
  const d = await conferirChave(f.chave, f.publica);
  assert.equal(d.c, f.compra);
});

test("registrar a compra: só pago, e-mail em minúsculas, grava no Supabase sem duplicar", async () => {
  const { privada } = await parDeChaves();
  const chamadas = [];
  globalThis.fetch = async (url, op) => { chamadas.push({ url, op }); return new Response(null, { status: 201 }); };
  const env = { CHAVE_PRIVADA_ASSINATURA: privada, SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "srk" };
  assert.equal(await registrarCompra(env, { id: "cs_test_2", payment_link: LINKS_DA_FORNALHA[0], payment_status: "unpaid", created: 1_800_000_000 }), null);
  assert.equal(chamadas.length, 0);
  const r = await registrarCompra(env, { id: "cs_test_2", payment_link: LINKS_DA_FORNALHA[0], payment_status: "paid", created: 1_800_000_000, customer_details: { email: "Pessoa@Exemplo.com" }, currency: "brl", amount_total: 7900, livemode: false });
  assert.equal(r.email, "pessoa@exemplo.com");
  assert.equal(chamadas.length, 1);
  assert.match(chamadas[0].url, /compras\?on_conflict=stripe_sessao$/);
  assert.match(chamadas[0].op.headers.prefer, /ignore-duplicates/);
  const linha = JSON.parse(chamadas[0].op.body)[0];
  assert.equal(linha.valor, 7900);
  assert.equal(linha.moeda, "brl");
  assert.equal(linha.chave, r.chave);
  assert.equal(dataDe(1_800_000_000), "2027-01-15");
  // cupom de 100%: a Stripe manda "no_payment_required" e a chave sai do mesmo jeito
  const gratis = await registrarCompra(env, { id: "cs_live_cupom", payment_link: LINKS_DA_FORNALHA[0], payment_status: "no_payment_required", created: 1_800_000_000, customer_details: { email: "a@b.com" }, currency: "brl", amount_total: 0 });
  assert.ok(gratis && gratis.chave.startsWith("FORNALHA-"));
  // pagamento ainda não confirmado (Pix/boleto pendente) não vira chave
  assert.equal(await registrarCompra(env, { id: "cs_live_pendente", payment_link: LINKS_DA_FORNALHA[0], payment_status: "unpaid", created: 1_800_000_000 }), null);
});

test("só compra feita pelos links da Fornalha vira chave (a conta vende outros produtos)", async () => {
  const { privada } = await parDeChaves();
  let chamou = false;
  globalThis.fetch = async () => { chamou = true; return new Response(null, { status: 201 }); };
  const env = { CHAVE_PRIVADA_ASSINATURA: privada, SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "srk" };
  const outro = { id: "cs_live_outro", payment_status: "paid", created: 1_800_000_000, payment_link: "plink_de_outro_produto", customer_details: { email: "a@b.com" } };
  assert.equal(ehDaFornalha(outro), false);
  assert.equal(await registrarCompra(env, outro), null);
  assert.equal(await registrarCompra(env, { ...outro, payment_link: undefined }), null);
  assert.equal(chamou, false);
  assert.equal(ehDaFornalha({ ...outro, payment_link: LINKS_DA_FORNALHA[0] }), true);
  assert.ok(URL_COMPRA.pt.startsWith("https://buy.stripe.com/") && URL_COMPRA.en.startsWith("https://buy.stripe.com/"));
});

test("o site aponta o botão Comprar para os links da Fornalha", async () => {
  const pt = readFileSync(new URL("../publico/index.html", import.meta.url), "utf8");
  const en = readFileSync(new URL("../publico/en/index.html", import.meta.url), "utf8");
  assert.ok(pt.includes(URL_COMPRA.pt) && !pt.includes(URL_COMPRA.en));
  assert.ok(en.includes(URL_COMPRA.en) && !en.includes(URL_COMPRA.pt));
});

test("a compra guarda o payment_intent (o aviso de reembolso da Stripe só traz ele)", async () => {
  const { privada } = await parDeChaves();
  const chamadas = [];
  globalThis.fetch = async (url, op) => { chamadas.push({ url, op }); return new Response(null, { status: 201 }); };
  const env = { CHAVE_PRIVADA_ASSINATURA: privada, SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "srk" };
  await registrarCompra(env, { id: "cs_live_pi", payment_link: LINKS_DA_FORNALHA[0], payment_status: "paid", created: 1_800_000_000, customer_details: { email: "a@b.com" }, payment_intent: "pi_123" });
  assert.equal(JSON.parse(chamadas[0].op.body)[0].payment_intent, "pi_123");
});

test("reembolso total marca a compra; parcial ou sem pagamento não mexe em nada", async () => {
  const chamadas = [];
  globalThis.fetch = async (url, op) => { chamadas.push({ url, op }); return new Response(JSON.stringify([{ stripe_sessao: "cs_live_pi" }]), { status: 200 }); };
  const env = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "srk" };
  assert.deepEqual(await marcarReembolso(env, { refunded: false, payment_intent: "pi_123", amount_refunded: 100 }), []);
  assert.deepEqual(await marcarReembolso(env, { refunded: true }), []);
  assert.equal(chamadas.length, 0);
  const r = await marcarReembolso(env, { refunded: true, payment_intent: "pi_123" }, new Date("2026-12-02T21:00:00Z"));
  assert.equal(r.length, 1);
  assert.equal(chamadas[0].op.method, "PATCH");
  assert.match(chamadas[0].url, /compras\?payment_intent=eq.pi_123&reembolsada_em=is.null$/);
  assert.deepEqual(JSON.parse(chamadas[0].op.body), { reembolsada_em: "2026-12-02T21:00:00.000Z" });
});

test("lista de canceladas: hash do código da compra, igual ao do app em Rust", async () => {
  // o mesmo valor está no teste do Rust (acesso.rs, compra_reembolsada_deixa_de_valer)
  assert.equal(await hashDaCompra("cs_test_1"), "af6c79c37d53115a18f373f0ba34d6c55c8ae6335979dc10346318fad9b36f6b");
  globalThis.fetch = async () => new Response(JSON.stringify([{ stripe_sessao: "cs_test_1" }, { stripe_sessao: "cs_test_1" }]), { status: 200 });
  const lista = await chavesCanceladas({ SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "srk" });
  assert.deepEqual(lista, [await hashDaCompra("cs_test_1")]);
  assert.deepEqual(canceladasQueFaltam(lista, { sha256: [] }), lista);
  assert.deepEqual(canceladasQueFaltam(lista, null), lista);
  assert.deepEqual(canceladasQueFaltam(lista, { sha256: lista.map((h) => h.toUpperCase()) }), []);
});

test("o arquivo de chaves canceladas do app tem o formato que a loja confere", () => {
  const f = JSON.parse(readFileSync(new URL("../../crates/fornalha-core/manifest/chaves_canceladas.json", import.meta.url), "utf8"));
  assert.ok(Array.isArray(f.sha256));
  for (const h of f.sha256) assert.match(h, /^[0-9a-f]{64}$/);
});
