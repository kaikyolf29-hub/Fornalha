// POST /api/comprar (formulário do site) → abre o Checkout da Stripe.
import { criarCheckout } from "../../lib/loja.js";

export async function onRequestPost({ request, env }) {
  const form = await request.formData().catch(() => null);
  const idioma = form && form.get("idioma") === "en" ? "en" : "pt";
  try {
    const s = await criarCheckout(env, idioma);
    return Response.redirect(s.url, 303);
  } catch (e) {
    console.error(e);
    const msg = idioma === "en" ? "The checkout could not open. Please try again in a moment." : "Não consegui abrir o pagamento. Tente de novo daqui a pouco.";
    return new Response(msg, { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}
