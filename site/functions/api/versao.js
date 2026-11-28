// GET /api/versao → versão publicada (para a página mostrar) e a configuração pública do login.
import { versaoAtual, json } from "../../lib/loja.js";

export async function onRequestGet({ env }) {
  const v = await versaoAtual(env).catch(() => null);
  return json({
    versao: v && v.versao, data: v && v.data, sha256: (v && v.sha256) || {}, sistemas: v ? Object.keys(v.arquivos || {}) : [],
    supabase_url: env.SUPABASE_URL || null, supabase_anon_key: env.SUPABASE_ANON_KEY || null,
  });
}
