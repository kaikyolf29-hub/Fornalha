// GET /api/baixar?so=windows|deb|rpm|appimage → o instalador da versão publicada (bucket R2 privado).
// O mesmo instalador serve para o teste de 14 dias e para quem comprou: a chave é que libera depois do teste.
import { versaoAtual, SISTEMAS } from "../../lib/loja.js";

export async function onRequestGet({ request, env }) {
  const so = new URL(request.url).searchParams.get("so") || "";
  if (!SISTEMAS[so]) return new Response("sistema desconhecido", { status: 400 });
  const v = await versaoAtual(env);
  const chave = v && v.arquivos && v.arquivos[so];
  if (!chave) return new Response("Ainda não há versão publicada para este sistema. / No published version for this system yet.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const o = await env.INSTALADORES.get(chave);
  if (!o) return new Response("arquivo não encontrado", { status: 404 });
  const nome = chave.split("/").pop();
  return new Response(o.body, {
    headers: {
      "content-type": "application/octet-stream",
      "content-disposition": `attachment; filename="${nome}"`,
      "content-length": String(o.size),
      "cache-control": "no-store",
      ...(v.sha256 && v.sha256[so] ? { "x-sha256": v.sha256[so] } : {}),
    },
  });
}
