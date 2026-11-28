// POST /api/stripe-webhook ← Stripe (evento checkout.session.completed). Confere a assinatura antes de tudo.
import { conferirAssinaturaStripe, registrarCompra } from "../../lib/loja.js";

export async function onRequestPost({ request, env }) {
  const corpo = await request.text();
  const ok = await conferirAssinaturaStripe(corpo, request.headers.get("stripe-signature"), env.STRIPE_WEBHOOK_SECRET);
  if (!ok) return new Response("assinatura inválida", { status: 400 });
  const ev = JSON.parse(corpo);
  if (ev.type === "checkout.session.completed" || ev.type === "checkout.session.async_payment_succeeded") {
    try {
      await registrarCompra(env, ev.data.object);
    } catch (e) {
      console.error(e);
      return new Response("erro ao registrar", { status: 500 }); // a Stripe tenta de novo
    }
  }
  return new Response("ok");
}
