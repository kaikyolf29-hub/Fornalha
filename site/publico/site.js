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
    comoAtivar: "In Fornalha: <strong>Settings → Activate</strong> → paste the key.",
    entrouComo: "Signed in as", sair: "Sign out", suaChave: "Your key", chaves: "Your keys", comprada: "bought on",
    vencido: "This link was already used or has expired (each link works only once). Type your e-mail and ask for a new link.",
    sessaoAcabou: "Your session ended. Type your e-mail and ask for a new link.",
    mandando: "Sending…",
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
    comoAtivar: "Na Fornalha: <strong>Ajustes → Ativar</strong> → cole a chave.",
    entrouComo: "Você entrou como", sair: "Sair", suaChave: "Sua chave", chaves: "Suas chaves", comprada: "comprada em",
    vencido: "Este link já foi usado ou venceu (cada link vale uma vez só). Digite o seu e-mail e peça um link novo.",
    sessaoAcabou: "A sua sessão acabou. Digite o seu e-mail e peça um link novo.",
    mandando: "Mandando…",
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
  // O link do e-mail volta com o login no fim do endereço (#access_token=... ou #error=...). Se ele cair em outra
  // página do site (o Supabase manda para a página inicial quando não reconhece o destino), leva para "Minha conta".
  const CONTA = en ? "/en/conta.html" : "/conta.html";
  const conta = $("#conta");
  if (!conta && /(^|[#&])(access_token|error_code)=/.test(location.hash)) { location.replace(CONTA + location.hash); return; }
  if (conta) {
    // a sessão fica só nesta aba (sessionStorage): fechou a aba, saiu. Sem cookie.
    const GUARDA = "fornalha-conta";
    const guardar = (tk, exp) => { try { sessionStorage.setItem(GUARDA, JSON.stringify({ tk, exp })); } catch (_) {} };
    const esquecer = () => { try { sessionStorage.removeItem(GUARDA); } catch (_) {} };
    const guardada = () => {
      try {
        const g = JSON.parse(sessionStorage.getItem(GUARDA) || "null");
        if (g && g.tk && g.exp > Date.now() / 1000 + 30) return g.tk;
      } catch (_) {}
      esquecer();
      return null;
    };
    const form = $("#entrar");
    const msg = $("#entrar-msg");
    const intro = $("#conta-intro");
    const fora = (aviso) => {
      conta.innerHTML = "";
      if (form) form.hidden = false;
      if (intro) intro.hidden = false;
      if (aviso) { msg.textContent = aviso; msg.classList.add("aviso"); }
    };
    const dataBonita = (iso) => {
      const d = new Date(iso || "");
      return isNaN(d) ? "" : d.toLocaleDateString(en ? "en-US" : "pt-BR", { day: "2-digit", month: en ? "short" : "2-digit", year: "numeric" });
    };
    const mostrar = async (tk) => {
      if (form) form.hidden = true;
      if (intro) intro.hidden = true;
      msg.textContent = ""; msg.classList.remove("aviso");
      conta.innerHTML = `<p>${T.conferindo}</p>`;
      try {
        const r = await fetch(API + "/minhas-compras", { headers: { authorization: "Bearer " + tk } });
        const j = await r.json().catch(() => ({}));
        if (r.status === 401) { esquecer(); fora(T.sessaoAcabou); return; }
        if (!r.ok) { conta.innerHTML = `<p>${esc(j.erro || T.erro)}</p>`; return; }
        const quem = `<div class="quem"><span>${T.entrouComo} <strong>${esc(j.email)}</strong></span><button class="botao pequeno" type="button" data-sair>${T.sair}</button></div>`;
        if (!j.compras.length) { conta.innerHTML = quem + `<p>${T.nenhuma}</p>`; return; }
        const cartoes = j.compras.map((c) => {
          const d = dataBonita(c.data);
          return `<section class="cartao chave-cartao"><h2>${j.compras.length > 1 ? T.compra : T.suaChave}${d ? ` <small>${T.comprada} ${esc(d)}</small>` : ""}</h2>${chaveHtml(c.chave)}<p class="nota">${T.comoAtivar}</p></section>`;
        }).join("");
        conta.innerHTML = quem + cartoes +
          `<section class="baixar-conta"><h2>${T.baixar}</h2>${j.versao ? `<p class="nota">${T.versao(esc(j.versao), "")}</p>` : ""}<div class="acoes baixar">${botoesDeBaixar(j.sistemas)}</div></section>`;
      } catch (_) { conta.innerHTML = `<p>${T.erro}</p>`; }
    };
    conta.addEventListener("click", (e) => {
      if (!e.target.closest("[data-sair]")) return;
      esquecer(); fora("");
    });

    const hash = new URLSearchParams(location.hash.slice(1));
    const token = hash.get("access_token");
    const erroDoLink = hash.get("error_code") || hash.get("error");
    if (token || erroDoLink) history.replaceState(null, "", location.pathname + location.search);
    if (token) {
      const exp = Number(hash.get("expires_at")) || Math.floor(Date.now() / 1000) + (Number(hash.get("expires_in")) || 3600);
      guardar(token, exp);
      mostrar(token);
    } else if (erroDoLink) {
      fora(T.vencido);
    } else {
      const tk = guardada();
      if (tk) mostrar(tk);
    }

    if (form) form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = form.email.value.trim();
      const botao = form.querySelector("button"); botao.disabled = true;
      msg.classList.remove("aviso"); msg.textContent = T.mandando;
      try {
        const v = await versao();
        // o endereço de volta vai na URL (redirect_to): o Supabase ignora quando vai no corpo e manda para a página inicial
        const volta = location.origin + CONTA;
        const r = await fetch(`${v.supabase_url}/auth/v1/otp?redirect_to=${encodeURIComponent(volta)}`, {
          method: "POST",
          headers: { apikey: v.supabase_anon_key, "content-type": "application/json" },
          body: JSON.stringify({ email, create_user: true }),
        });
        msg.textContent = r.ok ? T.enviado : T.erro;
      } catch (_) { msg.textContent = T.erro; }
      botao.disabled = false;
    });
  }
})();
