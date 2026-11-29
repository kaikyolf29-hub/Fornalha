// Envia instaladores para a loja e publica uma versão, a partir do GitHub Actions.
// Sem segredo nenhum: usa o token OIDC do próprio GitHub (permissions: id-token: write). A função "loja" no
// Supabase só aceita este repositório e só quando o criador mandou rodar (Run workflow).
//   node scripts/loja/loja-ci.mjs enviar <sistema> <arquivo>
//   node scripts/loja/loja-ci.mjs publicar "<nome da versão>"
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { basename } from "node:path";

const LOJA = "https://epnhhtqishyideuxgdix.supabase.co/functions/v1/loja";
const SITE = "https://fornalha3d.trama-kaiky.workers.dev";
const LIMITE = 50 * 1024 * 1024; // limite por arquivo do Storage no plano grátis do Supabase: acima disso vai para o R2
const LIMITE_R2 = 100 * 1024 * 1024; // limite de um envio para o Worker no plano grátis da Cloudflare

async function tokenDoGitHub() {
  const { ACTIONS_ID_TOKEN_REQUEST_URL: url, ACTIONS_ID_TOKEN_REQUEST_TOKEN: tk } = process.env;
  if (!url || !tk) throw new Error("sem token OIDC: o job precisa de 'permissions: id-token: write'");
  const r = await fetch(`${url}&audience=fornalha-loja`, { headers: { authorization: `bearer ${tk}` } });
  if (!r.ok) throw new Error(`token OIDC: ${r.status}`);
  return (await r.json()).value;
}

async function chamar(rota, corpo) {
  const r = await fetch(`${LOJA}${rota}`, {
    method: "POST",
    headers: { authorization: `Bearer ${await tokenDoGitHub()}`, "content-type": "application/json" },
    body: JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${rota}: ${r.status} ${JSON.stringify(j)}`);
  return j;
}

const [acao, a, b] = process.argv.slice(2);
const commit = process.env.GITHUB_SHA;
if (acao === "enviar") {
  const tamanho = statSync(b).size;
  const mb = (tamanho / 1048576).toFixed(1);
  const dados = readFileSync(b);
  const sha256 = createHash("sha256").update(dados).digest("hex");
  if (tamanho > LIMITE) {
    // grande demais para o Storage grátis do Supabase: vai para o R2 pelo Worker do site
    if (tamanho > LIMITE_R2) {
      console.log(`::error::${basename(b)} tem ${mb} MB: passa de 100 MB, o limite de envio do Worker grátis.`);
      process.exit(1);
    }
    const chave = `compilacoes/${commit}/${a}/${basename(b)}`;
    for (let i = 1; i <= 3; i++) {
      const r = await fetch(`${SITE}/r2/enviar/${chave}`, {
        method: "PUT",
        headers: { authorization: `Bearer ${await tokenDoGitHub()}`, "content-type": "application/octet-stream" },
        body: dados,
      });
      if (r.ok) {
        await chamar("/ci/enviar", { commit, sistema: a, arquivo: basename(b), sha256, tamanho, destino: "r2" });
        console.log(`enviado ao R2: ${chave} (${mb} MB, sha256 ${sha256})`);
        process.exit(0);
      }
      console.log(`R2, tentativa ${i}: ${r.status} ${await r.text()}`);
      await new Promise((ok) => setTimeout(ok, i * 10000));
    }
    process.exit(1);
  }
  const { enviar_para, caminho } = await chamar("/ci/enviar", { commit, sistema: a, arquivo: basename(b), sha256, tamanho });
  for (let i = 1; i <= 3; i++) {
    const r = await fetch(enviar_para, { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: dados });
    if (r.ok) { console.log(`enviado ao Supabase: ${caminho} (${mb} MB, sha256 ${sha256})`); process.exit(0); }
    console.log(`tentativa ${i}: ${r.status} ${await r.text()}`);
    await new Promise((ok) => setTimeout(ok, i * 10000));
  }
  process.exit(1);
} else if (acao === "publicar") {
  const r = await chamar("/ci/publicar", { commit, versao: a || "0.1.1 acesso antecipado" });
  console.log(`A loja agora entrega a versão "${r.publicada}" (${commit}):`, JSON.stringify(r.arquivos));
} else {
  console.error("uso: loja-ci.mjs enviar <sistema> <arquivo> | publicar <versão>");
  process.exit(2);
}
