// Site da Fornalha 3D: baixar, página de obrigado e "minha conta". Sem rastreador, sem cookies de terceiros.
(() => {
  const en = document.documentElement.lang.startsWith("en");
  const T = en ? {
    semVersao: "No version published yet: the download opens soon.",
    versao: (v, d) => `Version ${v}${d ? ` · <span class="nw">${d}</span>` : ""}`,
    conferindo: "Checking your payment…",
    naoPago: "We could not confirm the payment yet. If you paid, wait a minute and reload this page. Your key also appears in “My account”.",
    erro: "Something went wrong. Reload the page in a minute; if it keeps failing, write to us with the e-mail you used.",
    copiar: "Copy key", copiado: "Copied!",
    enviado: "Done! Open the link we sent to your e-mail (check spam too).",
    entre: "Sign in with your e-mail to see your keys and downloads.",
    nenhuma: "No purchase found for this e-mail. Use the same e-mail you typed at checkout.",
    compra: "Purchase", baixar: "Download",
  } : {
    semVersao: "Ainda não há versão publicada: o download abre em breve.",
    versao: (v, d) => `Versão ${v}${d ? ` · <span class="nw">${d}</span>` : ""}`,
    conferindo: "Conferindo o pagamento…",
    naoPago: "Ainda não consegui confirmar o pagamento. Se você pagou, espere um minuto e recarregue esta página. A chave também aparece em “Minha conta”.",
    erro: "Algo deu errado. Recarregue a página daqui a um minuto; se continuar, escreva para nós com o e-mail da compra.",
    copiar: "Copiar a chave", copiado: "Copiada!",
    enviado: "Pronto! Abra o link que mandamos para o seu e-mail (olhe também o spam).",
    entre: "Entre com o seu e-mail para ver as suas chaves e os downloads.",
    nenhuma: "Nenhuma compra com este e-mail. Use o mesmo e-mail que você digitou no pagamento.",
    compra: "Compra", baixar: "Baixar",
  };
  const NOMES = { windows: "Windows (.exe)", deb: "Linux (.deb)", rpm: "Linux (.rpm)", appimage: "Linux (AppImage)" };
  // servidor da loja: função "loja" no Supabase (projeto fornalha-loja)
  const API = "https://epnhhtqishyideuxgdix.supabase.co/functions/v1/loja";
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let config = null;
  async function versao() {
    if (config) return config;
    try { config = await (await fetch(API + "/versao")).json(); } catch (_) { config = {}; }
    return config;
  }
  function botoesDeBaixar(sistemas) {
    const ordem = ["windows", "deb", "rpm", "appimage"];
    return [...(sistemas || [])].sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b)).map((s) => `<a class="botao" href="${API}/baixar?so=${s}">${T.baixar} · ${NOMES[s] || s}</a>`).join(" ");
  }
  function chaveHtml(chave) {
    return `<div class="chave" id="chave-texto">${esc(chave)}</div><p><button class="botao" data-copiar>${T.copiar}</button></p>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-copiar]");
    if (!b) return;
    const t = b.closest("section, div").querySelector(".chave");
    navigator.clipboard.writeText(t.textContent.trim()).then(() => { b.textContent = T.copiado; setTimeout(() => (b.textContent = T.copiar), 2000); });
  });

  // ---- área de baixar (página inicial) ----
  const area = $("#baixar-area");
  if (area) versao().then((v) => {
    if (!v.sistemas || !v.sistemas.length) { area.innerHTML = `<p class="nota">${T.semVersao}</p>`; return; }
    area.innerHTML = `<div class="acoes baixar">${botoesDeBaixar(v.sistemas)}</div><p class="nota">${T.versao(esc(v.versao), esc(v.data))}</p>` +
      (v.sha256 && Object.keys(v.sha256).length ? `<details><summary>SHA-256</summary><div class="tabela"><table>${Object.entries(v.sha256).map(([k, s]) => `<tr><td>${esc(NOMES[k] || k)}</td><td><code>${esc(s)}</code></td></tr>`).join("")}</table></div></details>` : "");
  });

  // ---- obrigado (depois do pagamento) ----
  const ob = $("#obrigado");
  if (ob) {
    const id = new URLSearchParams(location.search).get("session_id");
    const tentar = async (n) => {
      ob.innerHTML = `<p>${T.conferindo}</p>`;
      try {
        const r = await (await fetch(API + "/compra?session_id=" + encodeURIComponent(id || ""))).json();
        if (r.pago) {
          ob.innerHTML = chaveHtml(r.chave) + `<p class="nota">${esc(r.email)}</p><div class="acoes baixar">${botoesDeBaixar(r.sistemas)}</div>`;
        } else if (n < 10) setTimeout(() => tentar(n + 1), 4000);
        else ob.innerHTML = `<p>${T.naoPago}</p>`;
      } catch (_) { ob.innerHTML = `<p>${T.erro}</p>`; }
    };
    tentar(0);
  }

  // ---- minha conta (login por link no e-mail, do Supabase) ----
  const conta = $("#conta");
  if (conta) {
    const hash = new URLSearchParams(location.hash.slice(1));
    const token = hash.get("access_token");
    if (token) history.replaceState(null, "", location.pathname + location.search);
    const mostrar = async (tk) => {
      conta.innerHTML = `<p>${T.conferindo}</p>`;
      try {
        const r = await fetch(API + "/minhas-compras", { headers: { authorization: "Bearer " + tk } });
        const j = await r.json();
        if (!r.ok) { conta.innerHTML = `<p>${esc(j.erro || T.erro)}</p>`; return; }
        if (!j.compras.length) { conta.innerHTML = `<p>${T.nenhuma}</p><p class="nota">${esc(j.email)}</p>`; return; }
        conta.innerHTML = `<p class="nota">${esc(j.email)}</p>` + j.compras.map((c) => `<section class="cartao"><h3>${T.compra} ${esc((c.data || "").slice(0, 10))}</h3>${chaveHtml(c.chave)}</section>`).join("") +
          `<h3>${T.baixar}</h3><div class="acoes baixar">${botoesDeBaixar(j.sistemas)}</div>` + (j.versao ? `<p class="nota">${T.versao(esc(j.versao), "")}</p>` : "");
      } catch (_) { conta.innerHTML = `<p>${T.erro}</p>`; }
    };
    if (token) mostrar(token);
    const form = $("#entrar");
    if (form) form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = form.email.value.trim();
      const v = await versao();
      const botao = form.querySelector("button"); botao.disabled = true;
      try {
        const r = await fetch(`${v.supabase_url}/auth/v1/otp`, {
          method: "POST",
          headers: { apikey: v.supabase_anon_key, "content-type": "application/json" },
          body: JSON.stringify({ email, create_user: true, options: { email_redirect_to: location.origin + location.pathname } }),
        });
        $("#entrar-msg").textContent = r.ok ? T.enviado : T.erro;
      } catch (_) { $("#entrar-msg").textContent = T.erro; }
      botao.disabled = false;
    });
  }
})();
