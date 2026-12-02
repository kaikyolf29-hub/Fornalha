// "Minha conta": o link do e-mail precisa voltar para a página da conta e entrar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const site = readFileSync(new URL("../publico/site.js", import.meta.url), "utf8");

test("o pedido do link manda o endereço de volta na URL (redirect_to), não no corpo", () => {
  // o Supabase só lê redirect_to na URL; no corpo ele ignora e manda para a página inicial (bug de 02/12/2026)
  assert.match(site, /\/auth\/v1\/otp\?redirect_to=\$\{encodeURIComponent\(/);
  assert.doesNotMatch(site, /email_redirect_to/);
});

test("o login que cai em outra página do site é levado para Minha conta", () => {
  assert.match(site, /location\.replace\(CONTA \+ location\.hash\)/);
  assert.match(site, /access_token\|error_code/);
});

test("as duas páginas da conta têm o texto de entrada que some depois de entrar", () => {
  for (const p of ["../publico/conta.html", "../publico/en/conta.html"]) {
    const html = readFileSync(new URL(p, import.meta.url), "utf8");
    assert.match(html, /id="conta-intro"/, p);
    assert.match(html, /id="entrar"/, p);
    assert.match(html, /id="conta"/, p);
  }
});
