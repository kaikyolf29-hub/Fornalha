// Testes da loja (node --test site/testes). Sem rede: o fetch é simulado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { conferirAssinaturaStripe, gerarChave, conferirChave, b64url, registrarCompra, dataDe } from "../lib/loja.js";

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
  assert.equal(await registrarCompra(env, { id: "cs_test_2", payment_status: "unpaid", created: 1_800_000_000 }), null);
  assert.equal(chamadas.length, 0);
  const r = await registrarCompra(env, { id: "cs_test_2", payment_status: "paid", created: 1_800_000_000, customer_details: { email: "Pessoa@Exemplo.com" }, currency: "brl", amount_total: 7900, livemode: false });
  assert.equal(r.email, "pessoa@exemplo.com");
  assert.equal(chamadas.length, 1);
  assert.match(chamadas[0].url, /compras\?on_conflict=stripe_sessao$/);
  assert.match(chamadas[0].op.headers.prefer, /ignore-duplicates/);
  const linha = JSON.parse(chamadas[0].op.body)[0];
  assert.equal(linha.valor, 7900);
  assert.equal(linha.moeda, "brl");
  assert.equal(linha.chave, r.chave);
  assert.equal(dataDe(1_800_000_000), "2027-01-15");
});

// ---- rotas (Pages Functions) com R2 e fetch simulados ----
import { onRequestPost as webhook } from "../functions/api/stripe-webhook.js";
import { onRequestGet as baixar } from "../functions/api/baixar.js";
import { onRequestGet as compra } from "../functions/api/compra.js";

function r2(objetos) {
  return { async get(k) { const v = objetos[k]; if (v === undefined) return null; const t = typeof v === "string" ? v : JSON.stringify(v);
    return { body: t, size: t.length, json: async () => JSON.parse(t) }; } };
}

test("webhook sem assinatura certa é recusado e não grava nada", async () => {
  let gravou = false;
  globalThis.fetch = async () => { gravou = true; return new Response("{}"); };
  const req = new Request("https://x/api/stripe-webhook", { method: "POST", body: "{}", headers: { "stripe-signature": "t=1,v1=00" } });
  const r = await webhook({ request: req, env: { STRIPE_WEBHOOK_SECRET: "whsec_x" } });
  assert.equal(r.status, 400);
  assert.equal(gravou, false);
});

test("baixar entrega o arquivo da versão publicada e recusa sistema desconhecido", async () => {
  const env = { INSTALADORES: r2({ "atual.json": { versao: "0.1.0", arquivos: { windows: "compilacoes/abc/windows/Fornalha_0.1.0_x64-setup.exe" }, sha256: { windows: "ff" } },
    "compilacoes/abc/windows/Fornalha_0.1.0_x64-setup.exe": "MZ..." }) };
  const ok = await baixar({ request: new Request("https://x/api/baixar?so=windows"), env });
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get("content-disposition"), /Fornalha_0\.1\.0_x64-setup\.exe/);
  assert.equal(ok.headers.get("x-sha256"), "ff");
  assert.equal((await baixar({ request: new Request("https://x/api/baixar?so=mac"), env })).status, 400);
  assert.equal((await baixar({ request: new Request("https://x/api/baixar?so=deb"), env })).status, 404);
  assert.equal((await baixar({ request: new Request("https://x/api/baixar?so=windows"), env: { INSTALADORES: r2({}) } })).status, 404);
});

test("página de obrigado recusa id de sessão estranho sem chamar a Stripe", async () => {
  let chamou = false;
  globalThis.fetch = async () => { chamou = true; return new Response("{}"); };
  const r = await compra({ request: new Request("https://x/api/compra?session_id=../../v1/customers"), env: {} });
  assert.equal(r.status, 400);
  assert.equal(chamou, false);
});
