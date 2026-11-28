// GET /api/minhas-compras (Authorization: Bearer <token do login do Supabase>) → as chaves desse e-mail.
import { emailDoLogin, comprasDoEmail, versaoAtual, SISTEMAS, json } from "../../lib/loja.js";

export async function onRequestGet({ request, env }) {
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const email = await emailDoLogin(env, token);
  if (!email) return json({ erro: "entre com o seu e-mail primeiro" }, 401);
  try {
    const compras = await comprasDoEmail(env, email);
    const v = await versaoAtual(env);
    return json({ email, compras: compras.map((c) => ({ compra: c.stripe_sessao, chave: c.chave, data: c.criado_em, moeda: c.moeda, valor: c.valor })),
      versao: v && v.versao, sistemas: v ? Object.keys(v.arquivos || {}).filter((k) => SISTEMAS[k]) : [] });
  } catch (e) {
    console.error(e);
    return json({ erro: "não consegui ler as compras agora" }, 502);
  }
}
