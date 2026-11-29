// Worker do site da Fornalha 3D. As páginas são arquivos estáticos (site/publico); este código só cuida dos
// instaladores grandes (mais de 50 MB, o limite do Storage grátis do Supabase), guardados no R2 privado:
//   PUT /r2/enviar/compilacoes/<commit>/<sistema>/<arquivo>   CI com o token OIDC do GitHub (sem segredo)
//   GET /r2/baixar/compilacoes/<commit>/<sistema>/<arquivo>   download (o mesmo instalador do teste grátis)
import { conferirTokenDoGitHub } from "../lib/oidc.js";

const CAMINHO = /^compilacoes\/[0-9a-f]{40}\/(windows|deb|rpm|appimage)\/[A-Za-z0-9._-]{1,120}$/;
const jwksDoGitHub = async () => (await fetch("https://token.actions.githubusercontent.com/.well-known/jwks")).json();

export async function tratar(request, env, jwks = jwksDoGitHub) {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/r2/enviar/") && request.method === "PUT") {
    const chave = decodeURIComponent(url.pathname.slice("/r2/enviar/".length));
    if (!CAMINHO.test(chave)) return new Response("caminho inválido", { status: 400 });
    try {
      await conferirTokenDoGitHub((request.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""), jwks);
    } catch (e) {
      return new Response(`recusado: ${e.message}`, { status: 403 });
    }
    const o = await env.INSTALADORES.put(chave, request.body, { httpMetadata: { contentType: "application/octet-stream" } });
    return Response.json({ guardado: chave, tamanho: o && o.size });
  }
  if (url.pathname.startsWith("/r2/baixar/") && (request.method === "GET" || request.method === "HEAD")) {
    const chave = decodeURIComponent(url.pathname.slice("/r2/baixar/".length));
    if (!CAMINHO.test(chave)) return new Response("caminho inválido", { status: 400 });
    const o = await env.INSTALADORES.get(chave);
    if (!o) return new Response("arquivo não encontrado", { status: 404 });
    return new Response(request.method === "HEAD" ? null : o.body, {
      headers: {
        "content-type": "application/octet-stream",
        "content-disposition": `attachment; filename="${chave.split("/").pop()}"`,
        "content-length": String(o.size),
        "cache-control": "public, max-age=3600",
      },
    });
  }
  return env.ASSETS.fetch(request);
}

export default { fetch: (request, env) => tratar(request, env) };
