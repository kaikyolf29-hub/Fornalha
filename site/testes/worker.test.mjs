// Worker do site: instaladores grandes no R2, só com o token OIDC do GitHub deste repositório.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { tratar, manterLojaAcordada } from "../worker/index.js";
import { b64url } from "../lib/loja.js";

const enc = new TextEncoder();
const par = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const jwkPub = { ...(await crypto.subtle.exportKey("jwk", par.publicKey)), kid: "k1" };
const jwks = async () => ({ keys: [jwkPub] });
const agora = () => Math.floor(Date.now() / 1000);

async function token(extra = {}) {
  const cab = b64url(enc.encode(JSON.stringify({ alg: "RS256", kid: "k1", typ: "JWT" })));
  const dados = b64url(enc.encode(JSON.stringify({
    iss: "https://token.actions.githubusercontent.com", aud: "fornalha-loja", exp: agora() + 300,
    repository: "kaikyolf29-hub/Fornalha", repository_id: "1465016065", event_name: "workflow_dispatch", ...extra,
  })));
  const ass = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", par.privateKey, enc.encode(`${cab}.${dados}`));
  return `${cab}.${dados}.${b64url(ass)}`;
}

function r2() {
  const m = new Map();
  return {
    m,
    async put(k, corpo) { const b = new Uint8Array(await new Response(corpo).arrayBuffer()); m.set(k, b); return { size: b.length }; },
    async get(k) { const b = m.get(k); return b ? { body: b, size: b.length } : null; },
  };
}
const CH = "compilacoes/" + "a".repeat(40) + "/appimage/Fornalha_0.1.0_amd64.AppImage";
const env = () => ({ INSTALADORES: r2(), ASSETS: { fetch: async () => new Response("pagina") } });
const enviar = (e, tk, chave = CH) => tratar(new Request("https://x/r2/enviar/" + chave, { method: "PUT", body: "conteudo", headers: { authorization: "Bearer " + tk } }), e, jwks);

test("o CI deste repositório (Run workflow) guarda o instalador grande no R2 e o site entrega", async () => {
  const e = env();
  const r = await enviar(e, await token());
  assert.equal(r.status, 200);
  assert.equal((await r.json()).tamanho, 8);
  const b = await tratar(new Request("https://x/r2/baixar/" + CH), e, jwks);
  assert.equal(b.status, 200);
  assert.match(b.headers.get("content-disposition"), /Fornalha_0\.1\.0_amd64\.AppImage/);
  assert.equal(await b.text(), "conteudo");
});

test("recusa token de outro repositório, de push, vencido, de outra audiência ou forjado", async () => {
  for (const extra of [{ repository: "outro/Fornalha" }, { repository_id: "1" }, { event_name: "push" }, { exp: agora() - 10 }, { aud: "outra" }]) {
    const e = env();
    assert.equal((await enviar(e, await token(extra))).status, 403, JSON.stringify(extra));
    assert.equal(e.INSTALADORES.m.size, 0);
  }
  const t = await token();
  const forjado = t.slice(0, -4) + (t.endsWith("AAAA") ? "BBBB" : "AAAA");
  assert.equal((await enviar(env(), forjado)).status, 403);
  assert.equal((await enviar(env(), "lixo")).status, 403);
});

test("caminho fora de compilacoes/<commit>/<sistema>/ é recusado; o resto é o site", async () => {
  assert.equal((await enviar(env(), await token(), "outra/pasta/arquivo.exe")).status, 400);
  // "../" some na normalização do endereço: vira página do site e não toca o R2
  const e = env();
  assert.equal(await (await enviar(e, await token(), "../segredo")).text(), "pagina");
  assert.equal(e.INSTALADORES.m.size, 0);
  assert.equal((await tratar(new Request("https://x/r2/baixar/config.json"), env(), jwks)).status, 400);
  assert.equal((await tratar(new Request("https://x/r2/baixar/" + CH), env(), jwks)).status, 404);
  assert.equal(await (await tratar(new Request("https://x/index.html"), env(), jwks)).text(), "pagina");
});

test("a cada 2 horas o Worker consulta o banco da loja, e acusa quando ela não responde", async () => {
  const chamadas = [];
  await manterLojaAcordada(async (u) => { chamadas.push(u); return Response.json({ versao: "0.1.5" }); });
  // a mesma loja que o site usa, numa rota que lê o banco
  const api = readFileSync(new URL("../publico/site.js", import.meta.url), "utf8").match(/const API = "([^"]+)"/)[1];
  assert.deepEqual(chamadas, [api + "/versao"]);
  await assert.rejects(manterLojaAcordada(async () => new Response("pausado", { status: 540 })));
  await assert.rejects(manterLojaAcordada(async () => Response.json({ versao: null })));
  await assert.rejects(manterLojaAcordada(async () => { throw new TypeError("sem DNS"); }));
  assert.equal(typeof worker.scheduled, "function");
  assert.match(readFileSync(new URL("../../wrangler.jsonc", import.meta.url), "utf8"), /"crons": \["23 \*\/2 \* \* \*"\]/);
});
