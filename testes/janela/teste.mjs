// Teste da janela da Fornalha no Chromium, com a API de verdade (fornalha-cli servir).
// Abre cada estação em larguras de janela pequenas e reprova se algum texto ficar espremido
// (a regressão da 0.1.4: em Máquina → Programas a descrição virava uma letra por linha ao lado dos
// botões quando a janela não estava maximizada) ou se a página rolar para o lado.
//   node teste.mjs <caminho do fornalha-cli> [pasta para as fotos]
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const aqui = dirname(fileURLToPath(import.meta.url));
const cli = process.argv[2];
const saida = resolve(process.argv[3] || join(aqui, "saida"));
if (!cli) {
  console.error("uso: node teste.mjs <fornalha-cli> [pasta das fotos]");
  process.exit(2);
}
mkdirSync(saida, { recursive: true });
const PORTA = 11600 + Math.floor(Math.random() * 300);
const casa = mkdtempSync(join(tmpdir(), "fornalha-janela-"));
const api = spawn(cli, ["servir", "--porta", String(PORTA)], { env: { ...process.env, FORNALHA_HOME: casa }, stdio: ["ignore", "inherit", "inherit"] });
const fim = (codigo) => { api.kill(); process.exit(codigo); };

async function esperarApi() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORTA}/fornalha/ferramentas`);
      if (r.ok) return;
    } catch { /* ainda abrindo */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("a API não abriu em 60 s");
}

// larguras da janela: a do print do criador (1320), uma média e uma pequena
const LARGURAS = [1320, 1100, 900];
const ESTACOES = ["projeto", "forjar", "movimento", "mapa", "galeria", "testar", "licencas", "maquina", "agentes", "ajustes"];

// tudo o que estiver espremido: bloco de texto com largura mínima de leitura e altura de coluna
function problemasNaTela() {
  const visivel = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && el.closest("[hidden]") === null;
  };
  const achados = [];
  // 1) a linha de lista (nome + descrição à esquerda, botões à direita) nunca espreme o texto
  for (const item of document.querySelectorAll(".estacao:not([hidden]) .item")) {
    if (!visivel(item)) continue;
    const texto = item.firstElementChild;
    if (!texto || !visivel(texto)) continue;
    const w = texto.getBoundingClientRect().width;
    const minimo = Math.min(160, item.getBoundingClientRect().width * 0.9);
    if (w < minimo) achados.push(`linha "${(item.innerText || "").trim().slice(0, 40)}": texto com ${Math.round(w)} px de largura`);
  }
  // 2) qualquer texto com cara de coluna de uma palavra (estreito e muito alto)
  for (const el of document.querySelectorAll(".estacao:not([hidden]) :is(p, small, span, strong, li, label, dd, dt, td, th, h2, h3)")) {
    if (!visivel(el)) continue;
    const t = (el.textContent || "").trim();
    if (t.length < 25) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 90 && r.height > 120) achados.push(`texto "${t.slice(0, 40)}" espremido em ${Math.round(r.width)}×${Math.round(r.height)} px`);
  }
  // 3) a página não rola para o lado
  const d = document.scrollingElement || document.documentElement;
  if (d.scrollWidth > d.clientWidth + 1) achados.push(`a página rola para o lado (${d.scrollWidth} > ${d.clientWidth})`);
  return [...new Set(achados)];
}

let falhas = 0;
try {
  await esperarApi();
  const navegador = await chromium.launch();
  // a janela servida como no app (os módulos JS não carregam de file://)
  const raizUi = resolve(aqui, "../../app/ui");
  const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
  const estatico = createServer((req, res) => {
    const caminho = normalize(join(raizUi, decodeURIComponent(new URL(req.url, "http://x").pathname)));
    if (!caminho.startsWith(raizUi)) { res.writeHead(403).end(); return; }
    try {
      const corpo = readFileSync(caminho.endsWith("/") || caminho === raizUi ? join(caminho, "index.html") : caminho);
      res.writeHead(200, { "content-type": tipos[extname(caminho)] || "application/octet-stream" }).end(corpo);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => estatico.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${estatico.address().port}/index.html?porta=${PORTA}`;
  for (const largura of LARGURAS) {
    const pagina = await navegador.newPage({ viewport: { width: largura, height: 900 } });
    // fora do Tauri a janela fala com a API local; o teste passa os pedidos adiante (sem CORS)
    await pagina.route(`http://127.0.0.1:${PORTA}/**`, async (rota) => {
      const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
      if (rota.request().method() === "OPTIONS") return rota.fulfill({ status: 204, headers: cors });
      const cab = { ...rota.request().headers() };
      delete cab.origin; // o pedido vai como o da janela do app
      try {
        const r = await rota.fetch({ headers: cab });
        await rota.fulfill({ response: r, headers: { ...r.headers(), ...cors } });
      } catch {
        // a página fechou com um pedido no meio (a Máquina consulta a cada 2,5 s): não é erro da janela
      }
    });
    const errosDaPagina = [];
    pagina.on("pageerror", (e) => errosDaPagina.push(String(e)));
    await pagina.goto(url);
    await pagina.waitForLoadState("networkidle");
    for (const est of ESTACOES) {
      const botao = pagina.locator(`[data-estacao="${est}"]`).first();
      if (!(await botao.count())) continue;
      await botao.click();
      // a Máquina consulta de novo a cada 2,5 s: espera o primeiro desenho, sem esperar silêncio total
      await pagina.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await pagina.waitForTimeout(800);
      const achados = await pagina.evaluate(problemasNaTela);
      const aviso = await pagina.evaluate(() => { const a = document.querySelector("#aviso.erro:not([hidden]) #aviso-texto"); return a && a.textContent; });
      if (aviso) achados.push(`aviso de erro na tela: ${aviso}`);
      if (est === "maquina") await pagina.screenshot({ path: join(saida, `maquina-${largura}.png`), fullPage: true });
      if (achados.length) {
        falhas += achados.length;
        await pagina.screenshot({ path: join(saida, `falha-${est}-${largura}.png`), fullPage: true });
        console.error(`✗ ${est} em ${largura} px:\n  - ${achados.join("\n  - ")}`);
      } else {
        console.log(`✓ ${est} em ${largura} px`);
      }
    }
    if (errosDaPagina.length) {
      falhas += errosDaPagina.length;
      console.error(`✗ erros de JavaScript em ${largura} px:\n  - ${errosDaPagina.join("\n  - ")}`);
    }
    await pagina.unrouteAll({ behavior: "ignoreErrors" });
    await pagina.close();
  }
  await navegador.close();
  estatico.close();
} catch (e) {
  console.error("✗", e);
  falhas += 1;
}
console.log(falhas ? `${falhas} problema(s) na janela (fotos em ${saida})` : `Janela sem texto espremido nas ${LARGURAS.length} larguras (fotos em ${saida})`);
fim(falhas ? 1 : 0);
