// GET /api/compra?session_id=cs_... → página "obrigado": confere na Stripe se pagou, registra (se o webhook
// ainda não chegou) e devolve a chave e os links. O id da sessão é longo e só quem pagou recebe.
import { stripe, registrarCompra, versaoAtual, SISTEMAS, json } from "../../lib/loja.js";

export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get("session_id") || "";
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) return json({ erro: "sessão inválida" }, 400);
  try {
    const sessao = await stripe(env, "GET", `checkout/sessions/${id}`);
    const r = await registrarCompra(env, sessao);
    if (!r) return json({ pago: false });
    const v = await versaoAtual(env);
    return json({ pago: true, chave: r.chave, email: r.email, versao: v && v.versao, sistemas: v ? Object.keys(v.arquivos || {}).filter((k) => SISTEMAS[k]) : [] });
  } catch (e) {
    console.error(e);
    return json({ erro: "não consegui conferir a compra agora" }, 502);
  }
}
