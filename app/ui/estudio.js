// Estúdio 3D da estação Movimento: a pessoa (e a IA, pelas mesmas ferramentas) vê o personagem se mexer,
// com os ossos reprovados em vermelho, o rastro da mão, do pé e da ponta da arma, chão em quadrados de
// 25 cm, e mexe num osso num quadro. O ajuste aparece aqui igual ao que o Blender grava (edit_motion):
// o giro vale inteiro no quadro e some em cosseno nos quadros vizinhos.
// Leve em repouso: só desenha quando algo muda (sem laço parado gastando a placa).
import * as THREE from "./vendor/three/three.module.min.js";
import { OrbitControls } from "./vendor/three/OrbitControls.js";
import { TransformControls } from "./vendor/three/TransformControls.js";
import { GLTFLoader } from "./vendor/three/GLTFLoader.js";

const F = window.Fornalha;
const FPS = 30;
const el = (id) => document.getElementById(id);
const I = new THREE.Quaternion();
const CORES = { mao_d: 0xff7a1a, mao_e: 0x2aa6ff, pe_d: 0xf2d62a, pe_e: 0x3ee06a, arma: 0xffffff };
const PONTAS = {
  mao_d: ["hand_r", "RightHand", "mixamorigRightHand"], mao_e: ["hand_l", "LeftHand", "mixamorigLeftHand"],
  pe_d: ["foot_r", "RightFoot", "mixamorigRightFoot"], pe_e: ["foot_l", "LeftFoot", "mixamorigLeftFoot"],
};

const e = {
  pronto: false, arquivo: null, raiz: null, mixer: null, clipes: [], clipe: null, acao: null, tempo: 0, tocando: false,
  ossos: [], porNome: {}, malhas: [], armas: [], originais: new Map(), contornos: [], estilo: "material",
  selecionado: null, modo: "girar", edicoes: [], problemas: {}, arrasto: null, pedido: false, ultimo: 0, velocidade: 1,
};

// ---------- palco ----------
function montarPalco() {
  const tela = el("est-tela");
  e.renderer = new THREE.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: "high-performance" });
  e.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  e.renderer.outputColorSpace = THREE.SRGBColorSpace;
  e.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  e.renderer.shadowMap.enabled = true;
  e.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  e.cena = new THREE.Scene();
  e.cena.background = new THREE.Color(0x15120f);
  e.camera = new THREE.PerspectiveCamera(35, 1, 0.02, 200);
  e.camera.position.set(2.2, 1.5, 3.4);
  e.cena.add(new THREE.HemisphereLight(0xfff1e0, 0x2a2520, 1.4));
  const sol = new THREE.DirectionalLight(0xffffff, 2.4);
  sol.position.set(-2.5, 4.5, 3.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 20 });
  sol.shadow.bias = -0.0004;
  e.cena.add(sol);
  const contra = new THREE.DirectionalLight(0xd8e4ff, 0.9);
  contra.position.set(3, 2.5, -3);
  e.cena.add(contra);
  // chão: quadrados de 25 cm (o pé parado que muda de quadrado está escorregando)
  e.chao = new THREE.Group();
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x2b2723, roughness: 0.95 }));
  placa.rotation.x = -Math.PI / 2;
  placa.receiveShadow = true;
  const grade = new THREE.GridHelper(8, 32, 0x8a7a63, 0x4a4239);
  grade.position.y = 0.001;
  e.chao.add(placa, grade);
  e.cena.add(e.chao);
  e.orbita = new OrbitControls(e.camera, tela);
  e.orbita.target.set(0, 1, 0);
  e.orbita.enableDamping = false;
  e.orbita.addEventListener("change", pedirQuadro);
  e.gizmo = new TransformControls(e.camera, tela);
  e.gizmo.setSpace("world");
  e.gizmo.setSize(0.8);
  e.gizmo.addEventListener("change", pedirQuadro);
  e.gizmo.addEventListener("dragging-changed", (ev) => { e.orbita.enabled = !ev.value; ev.value ? comecarArrasto() : terminarArrasto(); });
  e.cena.add(e.gizmo.getHelper ? e.gizmo.getHelper() : e.gizmo);
  e.esqueleto = new THREE.Group();
  e.esqueleto.renderOrder = 10;
  e.cena.add(e.esqueleto);
  e.rastros = new THREE.Group();
  e.cena.add(e.rastros);
  new ResizeObserver(redimensionar).observe(tela.parentElement);
  tela.addEventListener("pointerdown", escolherPeloClique);
  redimensionar();
  e.pronto = true;
}

function redimensionar() {
  // o tamanho do próprio quadro (com o vídeo da captura do lado, o palco se divide em dois)
  const caixa = el("est-tela").getBoundingClientRect();
  const w = Math.max(200, Math.floor(caixa.width)), h = Math.max(200, Math.floor(caixa.height));
  e.renderer.setSize(w, h, false);
  e.camera.aspect = w / h;
  e.camera.updateProjectionMatrix();
  pedirQuadro();
}

function pedirQuadro() {
  if (e.pedido) return;
  e.pedido = true;
  requestAnimationFrame(desenhar);
}

function desenhar(agora) {
  e.pedido = false;
  if (e.tocando && e.clipe) {
    const dt = e.ultimo ? Math.min(0.1, (agora - e.ultimo) / 1000) : 0;
    e.tempo = (e.tempo + dt * e.velocidade) % Math.max(e.clipe.duration, 1 / FPS);
    posar();
    pedirQuadro();
  }
  e.ultimo = e.tocando ? agora : 0;
  e.renderer.render(e.cena, e.camera);
}

// ---------- modelo ----------
async function abrir(arquivo, animacao) {
  if (!e.pronto) montarPalco();
  F.calor(true);
  el("est-estado").textContent = "Abrindo o modelo…";
  try {
    const bytes = await F.lerBytes(F.raiz() + "/" + arquivo);
    if (!bytes) throw new Error("Não deu para ler o modelo (é grande demais ou está fora do projeto).");
    const gltf = await new Promise((ok, falha) => new GLTFLoader().parse(bytes, "", ok, falha));
    limpar();
    e.arquivo = arquivo;
    e.raiz = gltf.scene;
    e.cena.add(e.raiz);
    e.malhas = [];
    e.armas = [];
    const vistos = new Set();
    e.raiz.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.frustumCulled = false;
        e.malhas.push(o);
        e.originais.set(o, o.material);
      }
      // arma presa no osso da mão: o nó filho do osso (malha, ou grupo de malhas quando tem vários materiais)
      if (!o.isBone && !o.isSkinnedMesh && o.parent && o.parent.isBone) {
        let temMalha = false;
        o.traverse((x) => { if (x.isMesh && !x.isSkinnedMesh) temMalha = true; });
        if (temMalha) e.armas.push(o);
      }
      if (o.isSkinnedMesh) for (const b of o.skeleton.bones) if (!vistos.has(b)) { vistos.add(b); }
    });
    e.ossos = [...vistos];
    e.porNome = Object.fromEntries(e.ossos.map((b) => [b.name, b]));
    e.mixer = new THREE.AnimationMixer(e.raiz);
    e.clipes = [...gltf.animations].sort((a, b) => a.name.localeCompare(b.name));
    F.pinta(el("est-animacao"), e.clipes.length ? e.clipes.map((c) => `<option value="${F.esc(c.name)}">${F.esc(c.name)} · ${Math.round(c.duration * FPS)} q</option>`).join("") : `<option value="">sem animação</option>`);
    F.pinta(el("est-osso-lista"), `<option value="">— escolha um osso —</option>` + e.ossos.map((b) => `<option>${F.esc(b.name)}</option>`).join(""));
    montarEsqueleto();
    enquadrar();
    aplicarEstilo(e.estilo);
    const alvo = animacao && e.clipes.find((c) => c.name === animacao) ? animacao : (e.clipes.find((c) => c.name === "parado") || e.clipes[0] || {}).name;
    if (alvo) { el("est-animacao").value = alvo; trocarClipe(alvo); }
    el("est-estado").textContent = `${e.ossos.length} ossos · ${e.clipes.length} animações · ${e.armas.length ? e.armas.length + " arma(s) presa(s) na mão" : "sem arma presa"}`;
    el("est-area").hidden = false;
    redimensionar();
  } catch (err) {
    el("est-estado").textContent = "";
    F.mensagem(err.message || String(err), "erro");
  } finally { F.calor(false); }
}

function limpar() {
  if (e.raiz) e.cena.remove(e.raiz);
  e.gizmo.detach();
  e.selecionado = null;
  for (const c of e.contornos) c.parent && c.parent.remove(c);
  e.contornos = [];
  e.originais.clear();
  e.esqueleto.clear();
  e.rastros.clear();
}

function enquadrar() {
  const caixa = new THREE.Box3().setFromObject(e.raiz);
  const alto = Math.max(0.5, caixa.max.y - caixa.min.y);
  const centro = caixa.getCenter(new THREE.Vector3());
  e.altura = alto;
  e.orbita.target.set(centro.x, caixa.min.y + alto * 0.55, centro.z);
  e.camera.position.set(centro.x + alto * 0.95, caixa.min.y + alto * 0.85, centro.z + alto * 1.75);
  e.orbita.update();
}

// ---------- animação e ajustes ----------
function trocarClipe(nome) {
  e.mixer.stopAllAction();
  e.clipe = e.clipes.find((c) => c.name === nome) || null;
  e.tempo = 0;
  if (!e.clipe) return;
  e.acao = e.mixer.clipAction(e.clipe);
  e.acao.play();
  const total = Math.max(1, Math.round(e.clipe.duration * FPS));
  el("est-tempo").max = String(total);
  el("est-tempo").value = "0";
  posar();
  pintarLinhaDoTempo();
  pintarAjustes();
  pintarEsqueleto();
  refazerRastro();
  prepararContato();
}

function quadroAtual() { return Math.round(e.tempo * FPS); }

function peso(ed, q) {
  const k = ed.suavizar, d = Math.abs(q - ed.quadro);
  if (k === 0) return d < 0.5 ? 1 : 0;
  return d > k ? 0 : 0.5 * (1 + Math.cos((Math.PI * d) / (k + 1)));
}

/** A pose do quadro: a animação e, por cima, os ajustes na ordem em que foram feitos (como o Blender grava). */
function posar(semAjustes) {
  if (!e.mixer || !e.clipe) return;
  // no último quadro o laço voltaria para o primeiro: segura um fio antes do fim
  e.mixer.setTime(Math.min(e.tempo, Math.max(0, e.clipe.duration - 1e-4)));
  e.raiz.updateMatrixWorld(true);
  if (!semAjustes) {
    const q = e.tempo * FPS;
    for (const ed of e.edicoes) {
      if (ed.animacao !== e.clipe.name) continue;
      const w = peso(ed, q);
      if (w <= 1e-4) continue;
      const b = e.porNome[ed.osso];
      if (!b) continue;
      if (ed.giro) {
        const qw = b.getWorldQuaternion(new THREE.Quaternion());
        const dq = new THREE.Quaternion().slerpQuaternions(I, new THREE.Quaternion(...ed.giro), w);
        const pai = b.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
        b.quaternion.copy(pai.multiply(dq.multiply(qw)));
      }
      if (ed.mover) {
        const p = b.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(...ed.mover).multiplyScalar(w));
        b.position.copy(b.parent.worldToLocal(p));
      }
      b.updateMatrixWorld(true);
    }
  }
  atualizarEsqueleto();
  el("est-quadro").textContent = `quadro ${quadroAtual()} de ${el("est-tempo").max}`;
  if (!e.tocando) el("est-tempo").value = String(quadroAtual());
  moverAgora();
  sincronizarVideo();
}

function irPara(q) {
  e.tempo = Math.max(0, Math.min(e.clipe ? e.clipe.duration : 0, q / FPS));
  posar();
  pedirQuadro();
}

function tocar(sim) {
  e.tocando = sim;
  el("est-tocar").textContent = sim ? "Pausar" : "Tocar";
  if (sim) e.gizmo.detach();
  else { e.tempo = Math.round(e.tempo * FPS) / FPS; posar(); if (e.selecionado) e.gizmo.attach(e.selecionado); }
  sincronizarVideo();
  pedirQuadro();
}

function comecarArrasto() {
  if (e.tocando) tocar(false);
  const b = e.selecionado;
  if (!b) return;
  e.arrasto = { osso: b.name, q: b.getWorldQuaternion(new THREE.Quaternion()), p: b.getWorldPosition(new THREE.Vector3()) };
}

function terminarArrasto() {
  const a = e.arrasto;
  e.arrasto = null;
  if (!a || !e.selecionado) return;
  const b = e.selecionado;
  const q = b.getWorldQuaternion(new THREE.Quaternion());
  const dq = q.multiply(a.q.clone().invert()).normalize();
  const dp = b.getWorldPosition(new THREE.Vector3()).sub(a.p);
  registrar(b.name, e.modo === "mover" ? null : dq, e.modo === "mover" ? dp : null);
}

/** Um ajuste: o quanto o osso gira (ou anda) no mundo, no quadro de agora. */
function registrar(osso, dq, dp) {
  const temGiro = dq && 2 * Math.acos(Math.min(1, Math.abs(dq.w))) > 0.002;
  const temMover = dp && dp.length() > 0.0005;
  if (!temGiro && !temMover) return;
  e.edicoes.push({
    animacao: e.clipe.name, osso, quadro: quadroAtual(), suavizar: Number(el("est-suavizar").value),
    giro: temGiro ? [dq.x, dq.y, dq.z, dq.w].map((v) => +v.toFixed(6)) : undefined,
    mover: temMover ? [dp.x, dp.y, dp.z].map((v) => +v.toFixed(5)) : undefined,
  });
  posar();
  pintarAjustes();
  pintarLinhaDoTempo();
  refazerRastro();
  pedirQuadro();
}

/** Giro exato pelos botões (5° em volta de um eixo do mundo): mais preciso que arrastar. */
function girarPorBotao(eixo, graus) {
  const b = e.selecionado;
  if (!b || !e.clipe) return F.mensagem("Escolha um osso (clique na bolinha ou na lista).", "alerta");
  if (e.tocando) tocar(false);
  const v = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[eixo];
  registrar(b.name, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...v), (graus * Math.PI) / 180), null);
}

function selecionar(b) {
  e.selecionado = b || null;
  if (b && !e.tocando) e.gizmo.attach(b); else e.gizmo.detach();
  el("est-osso-lista").value = b ? b.name : "";
  const raiz = b && !(b.parent && b.parent.isBone);
  el("est-modo-mover").disabled = !raiz;
  if (!raiz && e.modo === "mover") trocarModo("girar");
  const probs = b ? (e.problemas[e.clipe?.name] || []).filter((p) => p.osso === b.name) : [];
  el("est-osso-info").innerHTML = b ? `<strong>${F.esc(b.name)}</strong>${probs.length ? probs.map((p) => `<small class="ruim">q${p.quadro}: ${F.esc(p.explicacao)}</small>`).join("") : "<small>Nada reprovado neste osso.</small>"}` : `<small>Clique numa bolinha do esqueleto ou escolha na lista.</small>`;
  pintarEsqueleto();
  pedirQuadro();
}

function trocarModo(m) {
  e.modo = m;
  e.gizmo.setMode(m === "mover" ? "translate" : "rotate");
  el("est-modo-girar").classList.toggle("ativo", m === "girar");
  el("est-modo-mover").classList.toggle("ativo", m === "mover");
  pedirQuadro();
}

// ---------- esqueleto, rastro e estilo ----------
function montarEsqueleto() {
  e.esqueleto.clear();
  const geo = new THREE.SphereGeometry(1, 12, 8);
  e.bolinhas = e.ossos.map((b) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xefe6d8, depthTest: false, transparent: true, opacity: 0.9 }));
    m.renderOrder = 11;
    m.userData.osso = b;
    e.esqueleto.add(m);
    return m;
  });
  const pares = e.ossos.filter((b) => b.parent && b.parent.isBone);
  const pos = new Float32Array(pares.length * 6), cor = new Float32Array(pares.length * 6);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(cor, 3));
  e.varetas = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.95 }));
  e.varetas.renderOrder = 10;
  e.varetas.userData.pares = pares;
  e.varetas.frustumCulled = false;
  e.esqueleto.add(e.varetas);
  pintarEsqueleto();
}

function ehPano(n) { return /^(saia|capa|cabelo|rabo|mola_)/.test(n); }
function ehDedo(n) { return /(thumb|index|middle|ring|pinky|Thumb|Index|Middle|Ring|Little|ball)/.test(n); }

function pintarEsqueleto() {
  if (!e.varetas) return;
  const ruins = new Set((e.problemas[e.clipe?.name] || []).map((p) => p.osso));
  const H = e.altura || 1.8;
  const c = new THREE.Color();
  for (const m of e.bolinhas) {
    const n = m.userData.osso.name;
    const r = (ehDedo(n) ? 0.006 : ehPano(n) ? 0.005 : 0.011) * H * (m.userData.osso === e.selecionado ? 1.8 : 1);
    m.scale.setScalar(r);
    m.material.color.set(m.userData.osso === e.selecionado ? 0xe0622b : ruins.has(n) ? 0xff2a12 : ehPano(n) ? 0x6f7d92 : 0xefe6d8);
  }
  const cor = e.varetas.geometry.attributes.color;
  e.varetas.userData.pares.forEach((b, i) => {
    c.set(ruins.has(b.name) ? 0xff2a12 : ehPano(b.name) ? 0x56627a : 0xc9a25e);
    cor.setXYZ(2 * i, c.r, c.g, c.b);
    cor.setXYZ(2 * i + 1, c.r, c.g, c.b);
  });
  cor.needsUpdate = true;
  e.esqueleto.visible = el("est-ver-ossos").checked;
}

function atualizarEsqueleto() {
  if (!e.varetas) return;
  const v = new THREE.Vector3();
  for (const m of e.bolinhas) m.userData.osso.getWorldPosition(m.position);
  const pos = e.varetas.geometry.attributes.position;
  e.varetas.userData.pares.forEach((b, i) => {
    b.parent.getWorldPosition(v); pos.setXYZ(2 * i, v.x, v.y, v.z);
    b.getWorldPosition(v); pos.setXYZ(2 * i + 1, v.x, v.y, v.z);
  });
  pos.needsUpdate = true;
}

function escolherPeloClique(ev) {
  if (!e.raiz || !el("est-ver-ossos").checked || e.gizmo.dragging || ev.button !== 0) return;
  const r = ev.target.getBoundingClientRect();
  const ponto = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  const raio = new THREE.Raycaster();
  raio.setFromCamera(ponto, e.camera);
  const achou = raio.intersectObjects(e.bolinhas, false)[0];
  if (achou) selecionar(achou.object.userData.osso);
}

let esperaRastro = null;
function refazerRastro() {
  clearTimeout(esperaRastro);
  esperaRastro = setTimeout(() => {
    e.rastros.clear();
    if (!e.clipe || !el("est-ver-rastro").checked) return pedirQuadro();
    const t0 = e.tempo;
    const alvos = Object.entries(PONTAS).map(([k, nomes]) => [k, nomes.map((n) => e.porNome[n]).find(Boolean)]).filter(([, b]) => b);
    // ponta da arma: o vértice mais longe da pegada (a origem do nó preso na mão), no espaço desse nó
    const pontas = e.armas.map((a) => {
      a.updateWorldMatrix(true, true);
      const inv = a.matrixWorld.clone().invert();
      const v = new THREE.Vector3(), melhor = new THREE.Vector3();
      let dist = -1;
      a.traverse((m) => {
        if (!m.isMesh) return;
        const p = m.geometry.attributes.position;
        const M = inv.clone().multiply(m.matrixWorld);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(M);
          const d = v.lengthSq();
          if (d > dist) { dist = d; melhor.copy(v); }
        }
      });
      return [a, melhor.clone()];
    });
    const linhas = Object.fromEntries([...alvos.map(([k]) => [k, []]), ...pontas.map((_, i) => ["arma" + i, []])]);
    const total = Math.max(1, Math.round(e.clipe.duration * FPS));
    for (let q = 0; q <= total; q++) {
      e.tempo = q / FPS;
      posar();
      for (const [k, b] of alvos) {
        const p = b.getWorldPosition(new THREE.Vector3());
        if (k.startsWith("mao") && b.children[0] && b.children[0].isBone) p.lerp(b.children[0].getWorldPosition(new THREE.Vector3()), 0.5);
        linhas[k].push(p);
      }
      pontas.forEach(([a, local], i) => { a.updateWorldMatrix(true, false); linhas["arma" + i].push(local.clone().applyMatrix4(a.matrixWorld)); });
    }
    e.tempo = t0;
    posar();
    for (const [k, pts] of Object.entries(linhas)) {
      const linha = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: CORES[k.startsWith("arma") ? "arma" : k], depthTest: false, transparent: true, opacity: 0.9 }));
      linha.renderOrder = 9;
      linha.frustumCulled = false;
      e.rastros.add(linha);
    }
    pedirQuadro();
  }, 120);
}

function aplicarEstilo(estilo) {
  e.estilo = estilo;
  for (const c of e.contornos) c.parent && c.parent.remove(c);
  e.contornos = [];
  const degraus = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]), 2, 1);
  degraus.minFilter = degraus.magFilter = THREE.NearestFilter;
  degraus.needsUpdate = true;
  for (const m of e.malhas) {
    const orig = e.originais.get(m);
    const lista = Array.isArray(orig) ? orig : [orig];
    const novos = lista.map((o) => {
      if (estilo === "material") return o;
      const alfa = { transparent: o.transparent, alphaTest: o.alphaTest, side: o.side };
      if (estilo === "barro") return new THREE.MeshStandardMaterial({ color: ehDaArma(m) ? 0x707276 : 0x9a948c, roughness: 0.68, map: o.alphaTest > 0 || o.transparent ? o.map : null, ...alfa });
      return new THREE.MeshToonMaterial({ color: o.color ? o.color.clone() : new THREE.Color(0xffffff), map: o.map || null, gradientMap: degraus, ...alfa });
    });
    m.material = Array.isArray(orig) ? novos : novos[0];
    if (estilo === "anime" && m.isSkinnedMesh && !(novos[0].alphaTest > 0)) {
      const casco = new THREE.SkinnedMesh(m.geometry, contornoMaterial((e.altura || 1.8) * 0.004));
      casco.bind(m.skeleton, m.bindMatrix);
      casco.frustumCulled = false;
      m.parent.add(casco);
      casco.position.copy(m.position); casco.quaternion.copy(m.quaternion); casco.scale.copy(m.scale);
      e.contornos.push(casco);
    }
  }
  for (const b of document.querySelectorAll("[data-est-estilo]")) b.classList.toggle("ativo", b.dataset.estEstilo === estilo);
  pedirQuadro();
}

function ehDaArma(m) {
  for (let o = m; o; o = o.parent) if (e.armas.includes(o)) return true;
  return false;
}

function contornoMaterial(espessura) {
  const m = new THREE.MeshBasicMaterial({ color: 0x080608, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <skinning_vertex>", `#include <skinning_vertex>\n  transformed += normalize( objectNormal ) * ${espessura.toFixed(5)};`);
  };
  return m;
}

// ---------- painéis ----------
function pintarLinhaDoTempo() {
  const total = Math.max(1, Number(el("est-tempo").max));
  const probs = e.problemas[e.clipe?.name] || [];
  const eds = e.edicoes.filter((x) => x.animacao === e.clipe?.name);
  el("est-marcas").innerHTML = probs.map((p) => `<button class="marca ruim" style="left:${(100 * p.quadro) / total}%" data-q="${p.quadro}" data-osso="${F.esc(p.osso)}" title="q${p.quadro} · ${F.esc(p.explicacao)}"></button>`).join("")
    + eds.map((x) => `<button class="marca ajuste" style="left:${(100 * x.quadro) / total}%" data-q="${x.quadro}" data-osso="${F.esc(x.osso)}" title="ajuste em ${F.esc(x.osso)} no quadro ${x.quadro}"></button>`).join("");
}

function pintarAjustes() {
  const eds = e.edicoes.filter((x) => x.animacao === e.clipe?.name);
  el("est-ajustes").innerHTML = eds.length ? eds.map((x) => {
    const graus = x.giro ? (2 * Math.acos(Math.min(1, Math.abs(x.giro[3]))) * 180) / Math.PI : 0;
    return `<div class="item"><div><strong>${F.esc(x.osso)}</strong><small>quadro ${x.quadro} · ${x.giro ? `gira ${graus.toFixed(1).replace(".", ",")}°` : ""}${x.mover ? ` anda ${(Math.hypot(...x.mover) * 100).toFixed(1).replace(".", ",")} cm` : ""} · espalha ±${x.suavizar}</small></div></div>`;
  }).join("") : `<p class="vazio">Nenhum ajuste ainda. Pare num quadro, escolha um osso e gire.</p>`;
  el("est-salvar").disabled = el("est-salvar-como").disabled = !eds.length;
  el("est-desfazer").disabled = !eds.length;
}

async function salvar(comoNova) {
  const eds = e.edicoes.filter((x) => x.animacao === e.clipe.name);
  if (!eds.length) return;
  let salvar_como;
  if (comoNova) {
    salvar_como = (el("est-novo-nome").value || "").trim() || `${e.clipe.name}_ajustado`;
    if (!/^[\p{L}\p{N}_]+$/u.test(salvar_como)) return F.mensagem("O nome da animação nova: só letras, números e _.", "alerta");
  }
  const botao = comoNova ? el("est-salvar-como") : el("est-salvar");
  const texto = botao.textContent;
  botao.disabled = true; botao.textContent = "Gravando no Blender…"; F.calor(true);
  try {
    const r = await F.ferramenta("edit_motion", {
      arquivo: e.arquivo, animacao: e.clipe.name, salvar_como,
      edicoes: eds.map(({ osso, quadro, giro, mover, suavizar }) => ({ osso, quadro, giro, mover, suavizar })),
    });
    e.edicoes = e.edicoes.filter((x) => x.animacao !== e.clipe.name);
    e.problemas[r.animacao] = (r.conferencia && r.conferencia.problemas) || [];
    await abrir(e.arquivo, r.animacao);
    const ok = r.aprovado_pela_regua;
    el("est-veredito").className = "veredito " + (ok ? "passou" : "falhou");
    el("est-veredito").innerHTML = `<strong>${ok ? "Gravado e sem defeito medido" : "Gravado, mas a régua reprovou"}</strong><span>${F.esc(r.animacao)}: ${ok ? "olhe tocando e em quadros grandes antes de dar por pronto." : e.problemas[r.animacao].slice(0, 3).map((p) => F.esc(p.explicacao)).join(" · ")}</span>`;
    el("est-veredito").hidden = false;
  } catch (err) { F.mensagem(err.message, "erro"); }
  finally { botao.textContent = texto; F.calor(false); pintarAjustes(); }
}

async function conferirAqui() {
  if (!e.clipe) return;
  const b = el("est-conferir"), texto = b.textContent;
  b.disabled = true; b.textContent = "Medindo…"; F.calor(true);
  try {
    const r = await F.ferramenta("check_motion", { arquivo: e.arquivo, animacoes: [e.clipe.name], imagens: "nenhuma" });
    marcar(r);
    const a = (r.animacoes || [])[0];
    el("est-veredito").className = "veredito " + (a && a.aprovado ? "passou" : "falhou");
    el("est-veredito").innerHTML = `<strong>${a && a.aprovado ? "Sem defeito medido" : "Reprovada pela régua"}</strong><span>${a && a.problemas.length ? a.problemas.slice(0, 3).map((p) => F.esc(p.explicacao)).join(" · ") : "A régua não julga peso, intenção nem estilo: olhe."}</span>`;
    el("est-veredito").hidden = false;
  } catch (err) { F.mensagem(err.message, "erro"); }
  finally { b.disabled = false; b.textContent = texto; F.calor(false); }
}

async function verGrande() {
  if (!e.clipe) return;
  const b = el("est-grande"), texto = b.textContent;
  b.disabled = true; b.textContent = "Renderizando…"; F.calor(true);
  try {
    const r = await F.ferramenta("show_motion", { arquivo: e.arquivo, animacao: e.clipe.name, estilo: e.estilo, angulos: ["tres_quartos", "lado"] });
    const imgs = await Promise.all((r.folhas || []).map((f) => F.dataUrl(f.arquivo)));
    el("est-folhas").innerHTML = (r.folhas || []).map((f, i) => imgs[i] ? `<figure><img src="${imgs[i]}" alt="${F.esc(f.mostra)}"><figcaption>${F.esc(f.mostra)}</figcaption></figure>` : "").join("");
    el("est-folhas").hidden = false;
  } catch (err) { F.mensagem(err.message, "erro"); }
  finally { b.disabled = false; b.textContent = texto; F.calor(false); }
}

/** Resultado do check_motion (desta janela ou da IA): ossos e quadros reprovados por animação. */
function marcar(r) {
  for (const a of r.animacoes || r.clipes || []) e.problemas[a.nome] = a.problemas || [];
  pintarEsqueleto();
  pintarLinhaDoTempo();
  if (e.selecionado) selecionar(e.selecionado);
  pedirQuadro();
}


// ---------- captura por vídeo e contato (pé e mão no chão) ----------
// Os quadros aqui contam do 0 (o do vídeo e o do estúdio); o Blender conta do 1: soma 1 ao mandar.
const MEMBROS = [["pe_e", "pé esq."], ["pe_d", "pé dir."], ["mao_e", "mão esq."], ["mao_d", "mão dir."]];
const c = { intervalos: vazioDeContato(), video: null, chave: null, arrasto: null, niveis: [] };

function vazioDeContato() { return { pe_e: [], pe_d: [], mao_e: [], mao_d: [] }; }

async function lerJson(caminho) {
  try {
    const b = await F.lerBytes(F.raiz() + "/" + caminho);
    return b ? JSON.parse(new TextDecoder().decode(b)) : null;
  } catch { return null; }
}

/** A captura (do índice Motion/video-gem-x/capturas.json) que fez esta animação deste personagem. */
async function capturaDaAnimacao() {
  const todas = await lerJson("Motion/video-gem-x/capturas.json");
  if (!todas || !e.clipe) return null;
  return Object.values(todas).find((x) => x.personagem === e.arquivo && x.animacao === e.clipe.name) || null;
}

async function prepararContato() {
  const chave = `${e.arquivo}|${e.clipe?.name}`;
  c.chave = chave;
  const cap = await capturaDaAnimacao();
  if (c.chave !== chave) return; // trocou de animação no meio
  c.intervalos = vazioDeContato();
  if (cap?.contatos) {
    const j = await lerJson(cap.contatos);
    for (const [m] of MEMBROS) for (const [a, b] of j?.intervalos?.[m] || []) c.intervalos[m].push({ inicio: a, fim: b, origem: "video" });
  }
  await mostrarVideo(cap?.video || null);
  pintarContato();
}

async function mostrarVideo(caminho) {
  const v = el("est-video"), palco = el("est-palco");
  c.video = null;
  if (caminho) {
    const url = await F.dataUrl(F.raiz() + "/" + caminho);
    if (url) { v.src = url; c.video = v; }
  }
  v.hidden = !c.video;
  palco.classList.toggle("com-video", !!c.video);
  if (!c.video) v.removeAttribute("src");
  if (e.pronto) redimensionar();
  sincronizarVideo();
}

/** O vídeo segue o quadro do estúdio (parado: no mesmo quadro; tocando: junto, na mesma velocidade). */
function sincronizarVideo() {
  const v = c.video;
  if (!v || v.readyState < 1) return;
  if (e.tocando) {
    v.playbackRate = e.velocidade;
    if (Math.abs(v.currentTime - e.tempo) > 0.2) v.currentTime = e.tempo;
    if (v.paused) v.play().catch(() => {});
  } else {
    if (!v.paused) v.pause();
    if (Math.abs(v.currentTime - e.tempo) > 0.5 / FPS) v.currentTime = e.tempo;
  }
}

function totalDeQuadros() { return Math.max(1, Number(el("est-tempo").max)); }

function pintarContato() {
  const total = totalDeQuadros();
  el("est-faixas").innerHTML = MEMBROS.map(([m, nome]) => {
    const cor = "#" + CORES[m].toString(16).padStart(6, "0");
    const blocos = c.intervalos[m].map((x, i) => `<span class="bloco ${x.origem === "achado" ? "achado" : ""}" data-membro="${m}" data-i="${i}" style="--c:${cor};left:${(100 * x.inicio) / total}%;width:${Math.max(0.4, (100 * (x.fim - x.inicio + 1)) / total)}%" title="${nome}: quadros ${x.inicio} a ${x.fim}${x.origem === "achado" ? " (achado sozinho)" : x.origem === "video" ? " (do vídeo)" : ""} · clique para apagar"></span>`).join("");
    return `<div class="est-faixa"><span>${nome}</span><div class="trilha" data-membro="${m}">${blocos}<span class="agora"></span></div></div>`;
  }).join("");
  moverAgora();
}

function moverAgora() {
  const x = `${(100 * quadroAtual()) / totalDeQuadros()}%`;
  for (const a of document.querySelectorAll("#est-faixas .agora")) a.style.left = x;
}

function quadroNoPonto(trilha, ev) {
  const r = trilha.getBoundingClientRect();
  return Math.max(0, Math.min(totalDeQuadros(), Math.round(((ev.clientX - r.left) / r.width) * totalDeQuadros())));
}

el("est-faixas").addEventListener("pointerdown", (ev) => {
  const bloco = ev.target.closest(".bloco");
  if (bloco) {
    c.intervalos[bloco.dataset.membro].splice(Number(bloco.dataset.i), 1);
    pintarContato();
    return;
  }
  const trilha = ev.target.closest(".trilha");
  if (!trilha) return;
  trilha.setPointerCapture(ev.pointerId);
  const q = quadroNoPonto(trilha, ev);
  c.arrasto = { membro: trilha.dataset.membro, de: q, novo: { inicio: q, fim: q, origem: "pedido" } };
  c.intervalos[c.arrasto.membro].push(c.arrasto.novo);
  pintarContato();
});
el("est-faixas").addEventListener("pointermove", (ev) => {
  if (!c.arrasto) return;
  const trilha = document.querySelector(`#est-faixas .trilha[data-membro="${c.arrasto.membro}"]`);
  const q = quadroNoPonto(trilha, ev);
  Object.assign(c.arrasto.novo, { inicio: Math.min(c.arrasto.de, q), fim: Math.max(c.arrasto.de, q) });
  pintarContato();
  if (e.clipe) irPara(q);
});
el("est-faixas").addEventListener("pointerup", () => {
  if (!c.arrasto) return;
  const lista = c.intervalos[c.arrasto.membro];
  if (c.arrasto.novo.fim - c.arrasto.novo.inicio < 1) lista.splice(lista.indexOf(c.arrasto.novo), 1);
  else juntar(c.arrasto.membro);
  c.arrasto = null;
  pintarContato();
});

/** Trechos que se encostam viram um só (o Kimodo trava o membro no meio de cada um). */
function juntar(m) {
  const lista = c.intervalos[m].sort((a, b) => a.inicio - b.inicio), saida = [];
  for (const x of lista) {
    const u = saida[saida.length - 1];
    if (u && x.inicio <= u.fim + 1) { u.fim = Math.max(u.fim, x.fim); u.origem = "pedido"; } else saida.push({ ...x });
  }
  c.intervalos[m] = saida;
}

function pintarNiveis() {
  el("est-niveis-lista").innerHTML = c.niveis.map((n, i) => `<div class="nivel">do quadro <input type="number" min="0" value="${n.inicio}" data-nivel="${i}" data-campo="inicio"> ao <input type="number" min="0" value="${n.fim}" data-nivel="${i}" data-campo="fim"> chão a <input type="number" step="0.05" value="${n.altura}" data-nivel="${i}" data-campo="altura"> m <button class="botao leve" data-tirar-nivel="${i}">tirar</button></div>`).join("") || `<p class="vazio" style="margin:0">Nenhum nível: marque de que quadro a que quadro o chão fica em outra altura (degrau, caixa, rampa).</p>`;
}
el("est-chao-tipo").addEventListener("change", () => {
  const niveis = el("est-chao-tipo").value === "niveis";
  el("est-chao-niveis").hidden = !niveis;
  el("est-chao-plano").hidden = niveis;
  pintarNiveis();
});
el("est-nivel-mais").addEventListener("click", () => {
  const q = quadroAtual();
  c.niveis.push({ inicio: q, fim: Math.min(totalDeQuadros(), q + 30), altura: 0.2 });
  pintarNiveis();
});
el("est-niveis-lista").addEventListener("input", (ev) => {
  const i = ev.target.dataset.nivel;
  if (i !== undefined) c.niveis[Number(i)][ev.target.dataset.campo] = Number(ev.target.value);
});
el("est-niveis-lista").addEventListener("click", (ev) => {
  const b = ev.target.closest("[data-tirar-nivel]");
  if (b) { c.niveis.splice(Number(b.dataset.tirarNivel), 1); pintarNiveis(); }
});
el("est-limpar-contato").addEventListener("click", () => { c.intervalos = vazioDeContato(); pintarContato(); });

/** O pedido do fix_contact com o que está marcado (quadros do Blender: +1). */
function pedidoDeContato() {
  const maoNoChao = el("est-mao-chao").value === "sim";
  const contatos = [];
  for (const [m] of MEMBROS) {
    for (const x of c.intervalos[m]) {
      if (x.origem === "achado") continue; // o achado sozinho volta a ser achado
      const item = { membro: m, inicio: x.inicio + 1, fim: x.fim + 1 };
      if (m.startsWith("mao")) item.no_chao = maoNoChao;
      contatos.push(item);
    }
  }
  const chao = el("est-chao-tipo").value === "niveis"
    ? { tipo: "niveis", niveis: c.niveis.map((n) => ({ inicio: n.inicio + 1, fim: n.fim + 1, altura: n.altura })) }
    : { tipo: "plano", altura: Number(el("est-chao-altura").value) || 0 };
  return { contatos, chao };
}

el("est-aplicar-contato").addEventListener("click", async () => {
  if (!e.arquivo || !e.clipe) return F.mensagem("Abra um personagem e escolha a animação.", "alerta");
  const nome = e.clipe.name, botao = el("est-aplicar-contato");
  const { contatos, chao } = pedidoDeContato();
  botao.disabled = true;
  F.calor(true);
  el("est-contato-estado").textContent = "Corrigindo com o Kimodo e conferindo…";
  try {
    const r = await F.ferramenta("fix_contact", { arquivo: e.arquivo, animacoes: [nome], contatos, chao, original: true, corrigir: true, imagens: "nenhuma" });
    const usados = (r.contato || []).find((x) => x.animacao === nome)?.intervalos || {};
    await abrir(e.arquivo, nome);
    // depois de abrir de novo: mostra os intervalos que a correção usou (achados sozinhos em listras)
    c.intervalos = vazioDeContato();
    for (const [m] of MEMBROS) for (const [a, b, , origem] of usados[m] || []) c.intervalos[m].push({ inicio: a - 1, fim: b - 1, origem: origem === "achado" ? "achado" : "pedido" });
    pintarContato();
    el("est-contato-estado").textContent = r.aprovado ? "Correção aplicada e aprovada pela régua." : `Correção aplicada; a régua ainda reprova: ${(r.reprovados || []).join(", ")}.`;
    F.mensagem(r.aprovado ? "Contato corrigido e aprovado." : "Contato corrigido, mas a régua ainda reprova: veja as marcas vermelhas.", r.aprovado ? "ok" : "alerta");
  } catch (err) {
    el("est-contato-estado").textContent = "";
    F.mensagem(err.message, "erro");
  } finally {
    botao.disabled = false;
    F.calor(false);
  }
});

el("est-capturar").addEventListener("click", async () => {
  const personagem = e.arquivo || el("mov-personagem").value;
  if (!personagem) return F.mensagem("Escolha o personagem que vai receber o movimento.", "alerta");
  const video = await F.escolher("Vídeo de uma pessoa (câmera parada, até 60 s)");
  if (!video) return;
  const como = (video.split(/[\\/]/).pop() || "captura").replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "_").toLowerCase() || "captura";
  F.calor(true);
  el("est-contato-estado").textContent = "Capturando com o GEM-X (na placa leva minutos; no processador, bem mais)…";
  try {
    const r = await F.ferramenta("capture_motion", { video, nome: como, personagem, como });
    await abrir(personagem, como);
    el("est-contato-estado").textContent = `Captura pronta: ${r.estatisticas?.quadros} quadros no ${r.estatisticas?.dispositivo === "cuda" ? "placa NVIDIA" : "processador"}. ${r.aprovado ? "Aprovada pela régua." : "A régua reprova: ajuste o contato e aplique de novo."}`;
  } catch (err) {
    el("est-contato-estado").textContent = "";
    F.mensagem(err.message, "erro");
  } finally {
    F.calor(false);
  }
});
el("est-video").addEventListener("loadedmetadata", sincronizarVideo);

// ---------- ligações ----------
el("est-abrir").addEventListener("click", () => {
  const arquivo = el("mov-personagem").value;
  if (!arquivo) return F.mensagem("Crie um personagem com esqueleto antes (Forjar).", "alerta");
  abrir(arquivo);
});
el("est-animacao").addEventListener("change", (ev) => { if (e.tocando) tocar(false); trocarClipe(ev.target.value); });
el("est-tempo").addEventListener("input", (ev) => { if (e.tocando) tocar(false); irPara(Number(ev.target.value)); });
el("est-tocar").addEventListener("click", () => tocar(!e.tocando));
el("est-velocidade").addEventListener("change", (ev) => { e.velocidade = Number(ev.target.value); });
el("est-anterior").addEventListener("click", () => { if (e.tocando) tocar(false); irPara(quadroAtual() - 1); });
el("est-proximo").addEventListener("click", () => { if (e.tocando) tocar(false); irPara(quadroAtual() + 1); });
el("est-osso-lista").addEventListener("change", (ev) => selecionar(e.porNome[ev.target.value]));
el("est-modo-girar").addEventListener("click", () => trocarModo("girar"));
el("est-modo-mover").addEventListener("click", () => trocarModo("mover"));
for (const b of document.querySelectorAll("[data-girar]")) b.addEventListener("click", () => girarPorBotao(b.dataset.girar[0], Number(b.dataset.girar.slice(1))));
for (const b of document.querySelectorAll("[data-est-estilo]")) b.addEventListener("click", () => aplicarEstilo(b.dataset.estEstilo));
el("est-ver-ossos").addEventListener("change", () => { pintarEsqueleto(); if (!el("est-ver-ossos").checked) e.gizmo.detach(); pedirQuadro(); });
el("est-ver-rastro").addEventListener("change", refazerRastro);
el("est-ver-chao").addEventListener("change", () => { e.chao.visible = el("est-ver-chao").checked; pedirQuadro(); });
el("est-desfazer").addEventListener("click", () => {
  const i = e.edicoes.map((x) => x.animacao).lastIndexOf(e.clipe?.name);
  if (i >= 0) e.edicoes.splice(i, 1);
  posar(); pintarAjustes(); pintarLinhaDoTempo(); refazerRastro(); pedirQuadro();
});
el("est-salvar").addEventListener("click", () => salvar(false));
el("est-salvar-como").addEventListener("click", () => salvar(true));
el("est-conferir").addEventListener("click", conferirAqui);
el("est-grande").addEventListener("click", verGrande);
el("est-marcas").addEventListener("click", (ev) => {
  const m = ev.target.closest("[data-q]");
  if (!m) return;
  if (e.tocando) tocar(false);
  irPara(Number(m.dataset.q));
  if (e.porNome[m.dataset.osso]) selecionar(e.porNome[m.dataset.osso]);
});
document.addEventListener("keydown", (ev) => {
  if (el("est-area").hidden || el("est-movimento").hidden || ev.target.closest("input, select, textarea")) return;
  if (ev.key === " ") { ev.preventDefault(); tocar(!e.tocando); }
  else if (ev.key === "ArrowLeft") { if (e.tocando) tocar(false); irPara(quadroAtual() - 1); }
  else if (ev.key === "ArrowRight") { if (e.tocando) tocar(false); irPara(quadroAtual() + 1); }
  else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") el("est-desfazer").click();
});

// a janela (e os testes) falam com o estúdio por aqui
window.FornalhaEstudio = {
  abrir, marcar, irPara, selecionar: (n) => selecionar(e.porNome[n]), girar: girarPorBotao, trocarClipe: (n) => { el("est-animacao").value = n; trocarClipe(n); },
  estilo: aplicarEstilo, salvar,
  contato: () => ({ intervalos: JSON.parse(JSON.stringify(c.intervalos)), video: !!c.video, pedido: pedidoDeContato() }),
  // medidas para conferir (teste de ponta a ponta: o que o estúdio mostra = o que o Blender grava)
  giroNoMundo: (n) => { const q = e.porNome[n].getWorldQuaternion(new THREE.Quaternion()); return [q.x, q.y, q.z, q.w]; },
  posicaoNaTela: (n) => { const p = e.porNome[n].getWorldPosition(new THREE.Vector3()).project(e.camera); const r = el("est-tela").getBoundingClientRect(); return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height]; },
  estado: () => ({ arquivo: e.arquivo, animacao: e.clipe?.name, quadro: quadroAtual(), ossos: e.ossos.length, armas: e.armas.length, edicoes: e.edicoes.length, selecionado: e.selecionado?.name || null, estilo: e.estilo, rastros: e.rastros.children.length }),
};
