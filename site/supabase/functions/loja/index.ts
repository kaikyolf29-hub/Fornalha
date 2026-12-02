// Função "loja" da Fornalha 3D (Supabase Edge Function, Deno). Publicada pelo conector; código no repositório.
// Rotas (todas em https://<projeto>.supabase.co/functions/v1/loja/...):
//   POST /stripe-webhook        ← Stripe (checkout.session.completed / async_payment_succeeded / charge.refunded), assinatura conferida
//   GET  /compra?session_id=    página "obrigado": a chave daquela compra (o id da sessão é longo e só quem pagou tem)
//   GET  /minhas-compras        "Minha conta": as chaves do e-mail de quem entrou (token do login do Supabase)
//   GET  /versao                versão publicada, sistemas e a configuração pública do login
//   GET  /baixar?so=windows     instalador da versão publicada (link assinado do Storage privado, 10 min)
//   GET  /canceladas            chaves canceladas (compras reembolsadas), em SHA-256 do código da compra
//   GET  /chave-publica         chave pública da loja (o app embute; cria o par na primeira vez)
//   POST /ci/enviar             CI (token OIDC do GitHub): link para enviar um instalador ao Storage privado
//   POST /ci/publicar           CI (token OIDC do GitHub): aponta a loja para uma compilação
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";
import {
  b64url, conferirAssinaturaStripe, registrarCompra, comprasDoEmail, emailDoLogin, ehDaFornalha, SISTEMAS,
  marcarReembolso, chavesCanceladas, canceladasQueFaltam,
} from "./loja.js";

const URL_SUPABASE = Deno.env.get("SUPABASE_URL")!;
const SERVICO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const BALDE = "instaladores";
// instaladores grandes (mais de 50 MB) ficam no R2, servidos pelo Worker do site
const SITE = "https://fornalha3d.trama-kaiky.workers.dev";
// só este repositório (nome e número fixo, que não muda se alguém recriar um repositório com o mesmo nome)
const REPOSITORIO = "kaikyolf29-hub/Fornalha";
const REPOSITORIO_ID = "1465016065";
const AUDIENCIA = "fornalha-loja";
const JWKS = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};
function json(dados: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS, ...extra },
  });
}

async function rest(metodo: string, caminho: string, corpo?: unknown, extra: Record<string, string> = {}) {
  const r = await fetch(`${URL_SUPABASE}/rest/v1/${caminho}`, {
    method: metodo,
    headers: { apikey: SERVICO, authorization: `Bearer ${SERVICO}`, "content-type": "application/json", ...extra },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`banco: ${r.status} ${txt}`);
  return txt ? JSON.parse(txt) : null;
}

async function config(chave: string): Promise<string | null> {
  const r = await rest("GET", `config?select=valor&chave=eq.${encodeURIComponent(chave)}`);
  return r && r[0] ? r[0].valor : null;
}

/** Par de chaves da loja: criado aqui na primeira vez e guardado só no banco (a privada nunca sai). */
async function parDeChaves(): Promise<{ privada: string; publica: string }> {
  let privada = await config("chave_privada");
  let publica = await config("chave_publica");
  if (privada && publica) return { privada, publica };
  const k = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  privada = b64url(await crypto.subtle.exportKey("pkcs8", k.privateKey));
  publica = b64url(await crypto.subtle.exportKey("raw", k.publicKey));
  await rest("POST", "config?on_conflict=chave", [{ chave: "chave_privada", valor: privada }, { chave: "chave_publica", valor: publica }], {
    prefer: "resolution=ignore-duplicates,return=minimal",
  });
  // se outra chamada criou ao mesmo tempo, vale a que ficou no banco
  return { privada: (await config("chave_privada"))!, publica: (await config("chave_publica"))! };
}

function envDaLoja(privada: string) {
  return { SUPABASE_URL: URL_SUPABASE, SUPABASE_SERVICE_ROLE_KEY: SERVICO, SUPABASE_ANON_KEY: ANON, CHAVE_PRIVADA_ASSINATURA: privada };
}

async function versaoAtual() {
  const r = await rest("GET", "versoes?select=commit,versao,data,arquivos,sha256&atual=eq.true&limit=1");
  return r && r[0] ? r[0] : null;
}

async function assinarDownload(caminho: string, nome: string) {
  const r = await fetch(`${URL_SUPABASE}/storage/v1/object/sign/${BALDE}/${caminho}`, {
    method: "POST",
    headers: { apikey: SERVICO, authorization: `Bearer ${SERVICO}`, "content-type": "application/json" },
    body: JSON.stringify({ expiresIn: 600 }),
  });
  const j = await r.json();
  if (!r.ok || !j.signedURL) throw new Error(`storage: ${r.status} ${JSON.stringify(j)}`);
  return `${URL_SUPABASE}/storage/v1${j.signedURL}&download=${encodeURIComponent(nome)}`;
}

/** Confere o token OIDC do GitHub Actions: só este repositório, só quando o criador manda rodar (workflow_dispatch). */
async function conferirCI(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { payload } = await jwtVerify(token, JWKS, { issuer: "https://token.actions.githubusercontent.com", audience: AUDIENCIA });
  if (payload.repository !== REPOSITORIO || String(payload.repository_id) !== REPOSITORIO_ID) throw new Error("repositório errado");
  if (payload.event_name !== "workflow_dispatch") throw new Error("só pelo Run workflow do criador");
  return payload;
}

const COMMIT = /^[0-9a-f]{40}$/;
const ARQUIVO_CANCELADAS = "crates/fornalha-core/manifest/chaves_canceladas.json";
const NOME_ARQUIVO = /^[A-Za-z0-9._-]{1,120}$/;

async function rota(req: Request, caminho: string, url: URL): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  if (caminho === "/stripe-webhook" && req.method === "POST") {
    const corpo = await req.text();
    const segredo = await config("stripe_webhook_secret");
    if (!(await conferirAssinaturaStripe(corpo, req.headers.get("stripe-signature"), segredo))) {
      return new Response("assinatura inválida", { status: 400 });
    }
    const ev = JSON.parse(corpo);
    if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
      const s = ev.data.object;
      // a conta da Stripe vende outros produtos: só compra feita por um link da Fornalha vira chave
      if (!ehDaFornalha(s)) return new Response("outro produto");
      const { privada } = await parDeChaves();
      await registrarCompra(envDaLoja(privada), s);
    }
    if (ev.type === "charge.refunded") {
      // só marca se o pagamento for de uma compra da Fornalha (a busca é pelo payment_intent guardado na compra)
      const marcadas = await marcarReembolso(envDaLoja(""), ev.data.object);
      return new Response(marcadas.length ? "reembolso registrado" : "nada a marcar");
    }
    return new Response("ok");
  }

  if (caminho === "/compra" && req.method === "GET") {
    const id = url.searchParams.get("session_id") || "";
    if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return json({ erro: "sessão inválida" }, 400);
    const r = await rest("GET", `compras?select=chave,email,reembolsada_em&stripe_sessao=eq.${id}`);
    if (!r || !r[0]) return json({ pago: false });
    if (r[0].reembolsada_em) return json({ pago: false, reembolsada: true });
    const v = await versaoAtual();
    return json({ pago: true, chave: r[0].chave, email: r[0].email, versao: v && v.versao, sistemas: v ? Object.keys(v.arquivos || {}) : [] });
  }

  if (caminho === "/minhas-compras" && req.method === "GET") {
    const env = envDaLoja("");
    const email = await emailDoLogin(env, (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""));
    if (!email) return json({ erro: "entre com o seu e-mail primeiro" }, 401);
    const compras = await comprasDoEmail(env, email);
    const v = await versaoAtual();
    return json({
      email,
      compras: compras.map((c: Record<string, unknown>) => ({ compra: c.stripe_sessao, chave: c.chave, data: c.criado_em, moeda: c.moeda, valor: c.valor })),
      versao: v && v.versao,
      sistemas: v ? Object.keys(v.arquivos || {}) : [],
    });
  }

  if (caminho === "/versao" && req.method === "GET") {
    const v = await versaoAtual();
    return json({
      versao: v && v.versao, data: v && v.data, commit: v && v.commit, sha256: (v && v.sha256) || {},
      sistemas: v ? Object.keys(v.arquivos || {}) : [], supabase_url: URL_SUPABASE, supabase_anon_key: ANON,
    });
  }

  if (caminho === "/baixar" && req.method === "GET") {
    const so = url.searchParams.get("so") || "";
    if (!(so in SISTEMAS)) return new Response("sistema desconhecido", { status: 400, headers: CORS });
    const v = await versaoAtual();
    const arq = v && v.arquivos && v.arquivos[so];
    if (!arq) return new Response("Ainda não há versão publicada para este sistema. / No published version for this system yet.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", ...CORS } });
    if (arq.startsWith("r2:")) return Response.redirect(`${SITE}/r2/baixar/${arq.slice(3)}`, 302);
    return Response.redirect(await assinarDownload(arq, arq.split("/").pop()!), 302);
  }

  if (caminho === "/canceladas" && req.method === "GET") {
    return json({ sha256: await chavesCanceladas(envDaLoja("")) });
  }

  if (caminho === "/chave-publica" && req.method === "GET") {
    return json({ publica: (await parDeChaves()).publica });
  }

  if (caminho === "/ci/enviar" && req.method === "POST") {
    await conferirCI(req);
    const { commit, sistema, arquivo, sha256, tamanho, destino } = await req.json();
    if (!COMMIT.test(commit) || !(sistema in SISTEMAS) || !NOME_ARQUIVO.test(arquivo) || !/^[0-9a-f]{64}$/.test(sha256)) {
      return json({ erro: "dados inválidos" }, 400);
    }
    const caminhoArq = `compilacoes/${commit}/${sistema}/${arquivo}`;
    if (destino === "r2") {
      // o CI já guardou no R2 pelo Worker do site (que confere o mesmo token); aqui só fica registrado
      await rest("POST", "arquivos?on_conflict=commit,sistema", [{ commit, sistema, caminho: `r2:${caminhoArq}`, sha256, tamanho: tamanho || null }], {
        prefer: "resolution=merge-duplicates,return=minimal",
      });
      return json({ registrado: `r2:${caminhoArq}` });
    }
    const r = await fetch(`${URL_SUPABASE}/storage/v1/object/upload/sign/${BALDE}/${caminhoArq}`, {
      method: "POST",
      headers: { apikey: SERVICO, authorization: `Bearer ${SERVICO}`, "x-upsert": "true" },
    });
    const j = await r.json();
    if (!r.ok || !j.url) return json({ erro: `storage: ${r.status} ${JSON.stringify(j)}` }, 502);
    await rest("POST", "arquivos?on_conflict=commit,sistema", [{ commit, sistema, caminho: caminhoArq, sha256, tamanho: tamanho || null }], {
      prefer: "resolution=merge-duplicates,return=minimal",
    });
    return json({ enviar_para: `${URL_SUPABASE}/storage/v1${j.url}`, caminho: caminhoArq });
  }

  if (caminho === "/ci/publicar" && req.method === "POST") {
    await conferirCI(req);
    const { commit, versao } = await req.json();
    if (!COMMIT.test(commit) || typeof versao !== "string" || versao.length > 80) return json({ erro: "dados inválidos" }, 400);
    const arqs = await rest("GET", `arquivos?select=sistema,caminho,sha256&commit=eq.${commit}`);
    if (!arqs || !arqs.length) return json({ erro: "nenhum instalador dessa compilação" }, 404);
    // a versão nova precisa levar todas as chaves canceladas (compras reembolsadas) dentro do app
    const naLoja = await chavesCanceladas(envDaLoja(""));
    if (naLoja.length) {
      const r = await fetch(`https://raw.githubusercontent.com/${REPOSITORIO}/${commit}/${ARQUIVO_CANCELADAS}`);
      const arquivo = r.ok ? await r.json().catch(() => null) : null;
      const faltam = canceladasQueFaltam(naLoja, arquivo);
      if (faltam.length) {
        return json({
          erro: `faltam ${faltam.length} chave(s) cancelada(s) em ${ARQUIVO_CANCELADAS} desta compilação: rode "node scripts/loja/canceladas.mjs", faça o commit e gere de novo`,
        }, 409);
      }
    }
    const arquivos: Record<string, string> = {};
    const somas: Record<string, string> = {};
    for (const a of arqs) { arquivos[a.sistema] = a.caminho; somas[a.sistema] = a.sha256; }
    await rest("PATCH", "versoes?atual=eq.true", { atual: false }, { prefer: "return=minimal" });
    await rest("POST", "versoes?on_conflict=commit", [{ commit, versao, data: new Date().toISOString().slice(0, 10), arquivos, sha256: somas, atual: true }], {
      prefer: "resolution=merge-duplicates,return=minimal",
    });
    return json({ publicada: versao, commit, arquivos });
  }

  return json({ erro: "rota desconhecida" }, 404);
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const caminho = url.pathname.replace(/^.*?\/loja/, "") || "/";
  try {
    return await rota(req, caminho, url);
  } catch (e) {
    console.error(e);
    const ci = caminho.startsWith("/ci/");
    return json({ erro: ci ? `recusado: ${(e as Error).message}` : "erro no servidor da loja" }, ci ? 403 : 500);
  }
});
