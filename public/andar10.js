// Andar 10 · Fábrica de Produtos — 2º andar de agentes da Torre, estilo cyber lanhouse (docs/estudos/23-andar-10-cyber-lanhouse.md).
// Mesma planta e MESMAS estações do Paraíso (criarEscritorio: mesa, cadeira, computador e teclados intocáveis,
// test/nucleo-intocavel.test.mjs). Por cima: piso de borracha (ambientCG, CC0), paredes escuras, fitas de LED FIXAS
// (nada pisca: ACESSIBILIDADE.md), props do Cyberpunk Game Kit (Quaternius, CC0) e dois murais com dado real.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { criarEscritorio } from './sala/cena.js';
import { criarHudTorre } from './sala/torre-hud.js';
import { ligarBotaoTorre, ligarCliques, montarFicha } from './sala/ficha-andar.js';
import { criarVida, textoDoEstado } from './sala/vida.js';
import { carregarBase, criarPersonagem } from './sala/personagens.js';
import { movimentoReduzido } from './ui/conforto.js';
import { montarShell } from './ui/shell.js';
import { abrirElevador, ligarLinks } from './ui/elevador.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const A = '/assets/andar10';
const calmo = movimentoReduzido();
// cada agente do andar 10 senta numa das estações da planta (mesma mesa/cadeira/PC/teclado de sempre)
const ESTACAO = { hefesto: 'alva', iris: 'atlas', tales: 'nova', dedalo: 'maia', temis: 'leo' };
// tela de carregamento (ui/elevador.js): mostra a etapa real atual, parada, e some quando a cena fica pronta
const elevador = abrirElevador({ aqui: '10' });
elevador.etapa('Montando a planta do andar');
ligarLinks();

// ------------------------------------------------------------ renderização
const alvo = $('#cena');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.debug.checkShaderErrors = false;
alvo.appendChild(renderer.domElement);
const rotulos = new CSS2DRenderer();
Object.assign(rotulos.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '1' });
alvo.appendChild(rotulos.domElement);

const cena = new THREE.Scene();
cena.background = new THREE.Color(0x05060a);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
// mesmo enquadramento inicial da Sala (DIRECAO_CAMERA de sala.js), um pouco mais perto
camera.position.copy(new THREE.Vector3(0.55, 0.78, 0.92).normalize().multiplyScalar(30));
const controles = new MapControls(camera, renderer.domElement);
controles.target.set(0, 0, 0);
controles.enableDamping = true;
controles.maxPolarAngle = Math.PI / 2.15;

// luz: base escura e fria; quem colore a sala é o neon (emissivo + brilho), não 50 luzes reais (RX 580)
cena.add(new THREE.HemisphereLight(0xa9b8ff, 0x1a1024, 1.1));
const chave = new THREE.DirectionalLight(0xc9d4ff, 0.9);
chave.position.set(8, 16, 10);
chave.castShadow = true;
chave.shadow.mapSize.set(2048, 2048);
Object.assign(chave.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 60 });
cena.add(chave);

// reflexos: HDRI noturno (Poly Haven, CC0) só como ambiente; o fundo continua o mundo lá fora da fachada
new RGBELoader().load(`${A}/hdri/blue_lagoon_night_2k.hdr`, (hdr) => {
  const pm = new THREE.PMREMGenerator(renderer);
  cena.environment = pm.fromEquirectangular(hdr).texture;
  cena.environmentIntensity = 0.6;
  hdr.dispose(); pm.dispose();
});

// piso: borracha preta PBR (cor + relevo + rugosidade), repetida em placas de 2 m
const tl = new THREE.TextureLoader();
const tex = (n, cor) => { const t = tl.load(`${A}/texturas/rubber004-${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(13, 9); if (cor) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const pisoMaterial = new THREE.MeshStandardMaterial({ map: tex('cor', true), normalMap: tex('normal'), roughnessMap: tex('rugosidade'), color: 0xc8ccd8, metalness: 0.0, roughness: 0.9 });

const existe = async (url) => { const c = new AbortController(); try { const r = await fetch(url, { signal: c.signal }); c.abort(); return r.ok; } catch { return false; } };
const FUNDO_URL = (await existe('/assets/fundo/paraiso-artificial.jpg')) ? '/assets/fundo/paraiso-artificial.jpg' : null;
const escritorio = criarEscritorio(cena, { piso: 0x111318, parede: 0x15151c, pisoMaterial, fundoUrl: FUNDO_URL, chuvaUrl: null, animar: !calmo });
escritorio.fachada?.aplicarHora?.(0.15); // lá fora: anoitecer fixo (lanhouse vive de noite)

// ------------------------------------------------------------ LEDs no chão: trilhas de placa de circuito (pedido do Victor, 14/10)
// Regras de roteamento de PCB: trilhas a 90° com cantos chanfrados a 45°, barramentos paralelos, vias (pontos de solda)
// nas pontas e chips com fileiras de pinos. Tudo numa textura só sobre o piso (1 objeto: leve na RX 580). LED fixo, sem brilho.
const X0 = -13, X1 = 13, Z0 = -9, Z1 = 9;
function placaDeCircuito(postos) {
  const PX = 160; // pixels por metro
  const c = document.createElement('canvas'); c.width = 26 * PX; c.height = 18 * PX;
  const g = c.getContext('2d');
  let semente = 1014; const rnd = () => { semente = (semente * 1664525 + 1013904223) >>> 0; return semente / 2 ** 32; }; // determinístico: igual toda vez
  const px = (x, z) => [(x - X0) * PX, (z - Z0) * PX];
  const CORES = ['#22d3ee', '#e879f9', '#a3e635', '#8b5cf6', '#facc15'];
  function trilha(pts, cor, largura = 5) {
    g.strokeStyle = cor; g.lineWidth = largura; g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); pts.forEach(([x, z], k) => { const [a, b] = px(x, z); k ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke();
    for (const [x, z] of [pts[0], pts[pts.length - 1]]) { const [a, b] = px(x, z); g.fillStyle = cor; g.beginPath(); g.arc(a, b, largura * 1.8, 0, 7); g.fill(); g.fillStyle = '#05060a'; g.beginPath(); g.arc(a, b, largura * 0.7, 0, 7); g.fill(); }
  }
  // rota de PCB entre dois pontos: anda em X, chanfra 45° e anda em Z
  const rota = (x1, z1, x2, z2) => { const ch = Math.min(0.6, Math.abs(z2 - z1) / 2, Math.abs(x2 - x1) / 2); const sx = Math.sign(x2 - x1), sz = Math.sign(z2 - z1);
    return [[x1, z1], [x2 - sx * ch, z1], [x2, z1 + sz * ch], [x2, z2]]; };
  function chip(x, z, w, h, cor) {
    const [a, b] = px(x - w / 2, z - h / 2);
    g.fillStyle = '#0b0d14'; g.fillRect(a, b, w * PX, h * PX);
    g.strokeStyle = cor; g.lineWidth = 6; g.strokeRect(a, b, w * PX, h * PX);
    g.fillStyle = cor;
    for (let k = 0.15; k < w - 0.1; k += 0.18) { g.fillRect(a + k * PX, b - 14, 6, 12); g.fillRect(a + k * PX, b + h * PX + 2, 6, 12); }
    for (let k = 0.15; k < h - 0.1; k += 0.18) { g.fillRect(a - 14, b + k * PX, 12, 6); g.fillRect(a + w * PX + 2, b + k * PX, 12, 6); }
  }
  // chip central (o "processador" do andar) e barramentos ao longo das paredes
  const CX = 1.5, CZ = 2.5;
  Object.entries(postos).filter(([id]) => id !== 'operador').forEach(([, p], i) => {
    const m = p.assento; if (!m) return;
    const cor = CORES[i % CORES.length];
    for (let k = -1; k <= 1; k++) trilha(rota(m.x + k * 0.12, m.z + 0.9, CX + (i - 2) * 0.35 + k * 0.08, CZ - 0.75), cor, 4);
  });
  for (let b = 0; b < 3; b++) { // barramentos paralelos (como linhas de memória numa placa-mãe)
    const z = 7.6 - b * 0.9, cor = CORES[(b + 2) % CORES.length];
    for (let k = 0; k < 6; k++) trilha([[-11.5, z + k * 0.1], [-2 - b, z + k * 0.1], [-1.4 - b, z + k * 0.1 - 0.6]], cor, 3);
  }
  for (let n = 0; n < 14; n++) { // trilhas soltas ligando vias, como as de borda de uma GPU
    const x = -11 + rnd() * 22, z = -8 + rnd() * 16, cor = CORES[Math.floor(rnd() * CORES.length)];
    trilha(rota(x, z, x + (rnd() - 0.5) * 6, z + (rnd() - 0.5) * 4), cor, 3);
  }
  chip(CX, CZ, 2.2, 1.5, '#a3e635');
  chip(-7.5, 6.6, 1.0, 0.8, '#22d3ee'); chip(8.5, -6.5, 1.0, 0.8, '#e879f9');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.renderOrder = 1;
  // só as trilhas aparecem: o resto da textura é transparente (o piso de borracha continua por baixo)
  g.globalCompositeOperation = 'destination-over'; g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, c.width, c.height);
  cena.add(m);
}

// ------------------------------------------------------------ props do Cyberpunk Game Kit (Quaternius, CC0)
const gl = new GLTFLoader();
async function prop(nome, x, y, z, rot = 0, altura = 1) {
  const g = await gl.loadAsync(`${A}/quaternius/${nome}.gltf`);
  const m = g.scene;
  const caixa = new THREE.Box3().setFromObject(m);
  const s = altura / Math.max(0.001, caixa.max.y - caixa.min.y);
  m.scale.setScalar(s);
  m.position.set(x, y - caixa.min.y * s, z);
  m.rotation.y = rot;
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material?.emissive && o.material.emissiveMap) o.material.emissiveIntensity = 2; } });
  cena.add(m);
  return m;
}
const props = Promise.allSettled([
  prop('Sign_1', -11.5, 1.6, Z0 + 0.35, 0, 0.9), prop('Sign_3', -6, 1.7, Z0 + 0.35, 0, 0.8), prop('Sign_Small_2', -9, 1.9, Z0 + 0.35, 0, 0.5),
  prop('Sign_2', X0 + 0.35, 1.6, 6.8, Math.PI / 2, 0.9), prop('Sign_Small_1', X0 + 0.35, 1.9, 3, Math.PI / 2, 0.5),
  prop('AC_Stacked', X1 - 0.6, 0, -7.5, -Math.PI / 2, 1.4), prop('AC', X1 - 0.5, 1.6, 6.5, -Math.PI / 2, 0.6),
  prop('Cable_Long', -2, 2.45, Z0 + 0.25, 0, 0.25), prop('Pipe_1', 2, 2.35, Z0 + 0.25, 0, 0.3),
  prop('Light_Square', -6, 2.5, -2, 0, 0.12), prop('Light_Square', 0, 2.5, -2, 0, 0.12), prop('Light_Square', 6, 2.5, -2, 0, 0.12),
  prop('TV_2', X1 - 0.5, 1.2, 1.5, -Math.PI / 2, 0.9), prop('Antenna_1', X1 - 0.6, 0, 3.5, -Math.PI / 2, 1.2),
]);

// ------------------------------------------------------------ murais (dado real: /api/andar/fabrica/mural)
function quadro(w, h, px = 1024) {
  const c = document.createElement('canvas');
  c.width = px; c.height = Math.round(px * h / w);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  return { c, ctx: c.getContext('2d'), t, m };
}
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
function desenharCalendario(q, mural) {
  const { ctx, c } = q, W = c.width, H = c.height;
  ctx.fillStyle = '#07080d'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, W - 12, H - 12);
  const hoje = new Date(`${mural.hoje.iso}T12:00:00`);
  ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 44px system-ui';
  ctx.fillText(hoje.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }), 36, 70);
  const cw = (W - 72) / 7;
  mural.semana.forEach((d, i) => {
    const x = 36 + i * cw, eHoje = d === mural.hoje.iso;
    ctx.fillStyle = eHoje ? '#22d3ee' : '#111827'; ctx.fillRect(x + 4, 100, cw - 8, 80);
    ctx.fillStyle = eHoje ? '#07080d' : '#94a3b8'; ctx.font = 'bold 26px system-ui';
    ctx.fillText(DIAS[i], x + 16, 132); ctx.font = 'bold 34px system-ui'; ctx.fillText(d.slice(8), x + 16, 168);
  });
  ctx.font = 'bold 28px system-ui'; ctx.fillStyle = '#e879f9'; ctx.fillText('Importante nesta semana', 36, 236);
  mural.tarefas.slice(0, 6).forEach((t, i) => {
    const y = 286 + i * 52, passou = t.dia < mural.hoje.iso;
    ctx.fillStyle = t.dia === mural.hoje.iso ? '#22d3ee' : passou ? '#475569' : '#e2e8f0';
    ctx.font = '26px system-ui';
    ctx.fillText(`${t.dia.slice(8)}/${t.dia.slice(5, 7)} · ${t.titulo}`.slice(0, 62), 36, y);
    ctx.fillStyle = '#94a3b8'; ctx.font = '20px system-ui'; ctx.fillText(t.dono, W - 150, y);
  });
  q.t.needsUpdate = true;
}
function desenharMemoria(q, mural) {
  const { ctx, c } = q, W = c.width, H = c.height, { nos, arestas } = mural.memoria.grafo;
  ctx.fillStyle = '#07080d'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 40px system-ui'; ctx.fillText('Memória do andar', 36, 64);
  ctx.fillStyle = '#94a3b8'; ctx.font = '20px system-ui';
  ctx.fillText(mural.memoria.fonte ? `${nos.length} nós · ${arestas.length} ligações · ${mural.memoria.fonte}` : 'Íris ainda não gravou fichas', 36, 96);
  // layout determinístico: cidades e ramos num anel externo, fichas num anel interno (sem física, sem movimento)
  const cx = W * 0.36, cy = H * 0.58, ext = nos.filter((n) => n.tipo === 'cidade' || n.tipo === 'ramo'), inn = nos.filter((n) => !ext.includes(n));
  const pos = new Map();
  ext.forEach((n, i) => { const a = (i / ext.length) * Math.PI * 2; pos.set(n.id, [cx + Math.cos(a) * 300, cy + Math.sin(a) * 210]); });
  inn.forEach((n, i) => { const a = (i / inn.length) * Math.PI * 2 + 0.2; pos.set(n.id, [cx + Math.cos(a) * 150, cy + Math.sin(a) * 105]); });
  ctx.strokeStyle = '#8b5cf655'; ctx.lineWidth = 2;
  for (const [a, b] of arestas) { const p = pos.get(a), r = pos.get(b); ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...r); ctx.stroke(); }
  const COR = { cidade: '#22d3ee', ramo: '#a3e635', servico: '#e879f9', landing: '#facc15' };
  for (const n of nos) {
    const [x, y] = pos.get(n.id), r = n.tipo === 'cidade' || n.tipo === 'ramo' ? 6 + n.peso * 2 : 5;
    ctx.fillStyle = COR[n.tipo]; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (n.tipo === 'cidade' || n.tipo === 'ramo') { ctx.fillStyle = '#cbd5e1'; ctx.font = '18px system-ui'; ctx.fillText(n.rotulo, x + r + 4, y + 6); }
  }
  // lado direito: o que acharam e o que aprenderam
  const x0 = W * 0.70;
  ctx.fillStyle = '#facc15'; ctx.font = 'bold 24px system-ui'; ctx.fillText('Melhores fichas (Tales)', x0, 150);
  ctx.font = '19px system-ui';
  mural.memoria.top.forEach((f, i) => { ctx.fillStyle = '#e2e8f0'; ctx.fillText(`${f.nota} · ${f.titulo.replace(/ \(..\)$/, '')}`.slice(0, 34), x0, 186 + i * 30); });
  ctx.fillStyle = '#a3e635'; ctx.font = 'bold 24px system-ui'; ctx.fillText('Aprenderam', x0, 370);
  ctx.font = '19px system-ui';
  mural.memoria.licoes.forEach((l, i) => { ctx.fillStyle = '#e2e8f0'; ctx.fillText(`· ${l}`.slice(0, 36), x0, 404 + i * 30); });
  q.t.needsUpdate = true;
}
const cal = quadro(3.2, 2.0), mem = quadro(4.0, 2.2);
// parede das estantes (esquerda, x = X0), no trecho livre ao lado delas (estantes ocupam z de -0,4 a 4); viradas para dentro.
// NÃO na parede do fundo: lá fica o painel do Prospector (pedido do Victor, 14/10)
cal.m.position.set(X0 + 0.25, 1.45, -3.4); mem.m.position.set(X0 + 0.25, 1.45, 0.9);
cal.m.rotation.y = mem.m.rotation.y = Math.PI / 2;
cena.add(cal.m, mem.m);
async function atualizarMurais() {
  try {
    const mural = await (await fetch('/api/andar/fabrica/mural')).json();
    desenharCalendario(cal, mural); desenharMemoria(mem, mural);
    return mural;
  } catch (e) { console.warn('mural:', e.message); return null; }
}
elevador.etapa('Lendo murais: calendário e memória');
const mural = await atualizarMurais();
elevador.etapa(`Memória: ${mural?.memoria?.grafo?.nos?.length ?? 0} nós de ${mural?.memoria?.fonte ? 'fichas da Íris' : 'nenhuma ficha'}`);
setInterval(atualizarMurais, 60_000); // vira o dia sozinho à meia-noite (sem animação: só redesenha)

// ------------------------------------------------------------ agentes do andar (sentados; status REAL do último ciclo do Hefesto)
// /api/torre lê andar-fabrica/data/estado.json. Sem ciclo rodado, o agente continua "em construção" (verdade, não enfeite).
const STATUS_A10 = { ocioso: 'aguardando o próximo ciclo', trabalhando: 'trabalhando', bloqueado: 'bloqueado', falhou: 'falhou', sem_sinal: 'sem sinal (ciclo parou no meio)', 'em construção': 'em construção' };
let fabricaViva = null;
try { fabricaViva = (await (await fetch('/api/torre')).json()).andares.find((a) => a.id === 'fabrica'); } catch { /* sem servidor: tudo "em construção" */ }
// o estado do andar é relido a cada minuto (o Hefesto roda um ciclo por hora); a vida e a ficha leem sempre o mais novo
setInterval(async () => { try { fabricaViva = (await (await fetch('/api/torre')).json()).andares.find((a) => a.id === 'fabrica') || fabricaViva; } catch { /* mantém o último */ } }, 60_000);
const todos = () => (fabricaViva ? [fabricaViva.gerente, ...fabricaViva.agentes].filter((a) => a?.id) : []);
const estadoDe = (id) => { const g = fabricaViva?.gerente?.id === id ? fabricaViva.gerente : fabricaViva?.agentes?.find((a) => a.id === id); return g?.status ? g : { status: 'em construção' }; };
const rotuloStatus = (e) => `${STATUS_A10[e.status] || e.status}${e.status === 'trabalhando' && e.tarefa ? `: ${e.tarefa}` : ''}`;
const pessoas = [];
let vida = null;
await escritorio.pronto;
placaDeCircuito(escritorio.postos);
// sem estantes no andar 10 (Victor, 14/10: "pode retirar"); a Sala da cobertura continua com as dela
const fora = [];
cena.traverse((o) => { if (/^(bookcase|books)/i.test(o.name)) fora.push(o); });
fora.forEach((o) => o.parent?.remove(o));
try {
  const base = await carregarBase((f) => elevador.etapa('Carregando personagens', Math.min(1, f)));
  const teste = criarPersonagem(base, '#888'); teste.grupo.updateMatrixWorld(true);
  let quadril = null; teste.raiz.traverse((o) => { if (!quadril && o.isBone && /Hips$/.test(o.name)) quadril = o; });
  const offset = quadril ? 0.56 - quadril.getWorldPosition(new THREE.Vector3()).y : -0.4;
  const aVida = [];
  for (const ag of mural?.agentes || []) {
    const posto = escritorio.postos[ESTACAO[ag.id]];
    if (!posto) continue;
    const p = criarPersonagem(base, ag.cor);
    p.grupo.position.set(posto.assento.x, offset, posto.assento.z);
    p.grupo.rotation.y = posto.assento.rot;
    p.tocar('sentado', 0);
    // tela do PC (o MESMO monitor; só o que aparece nele): nome na cor do agente, sem branco estourado no brilho
    if (posto.tela?.material) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 288;
      const x = c.getContext('2d'); x.fillStyle = '#05060a'; x.fillRect(0, 0, 512, 288);
      x.strokeStyle = ag.cor; x.lineWidth = 8; x.strokeRect(4, 4, 504, 280);
      x.fillStyle = ag.cor; x.font = 'bold 54px system-ui'; x.fillText(ag.nome, 32, 120);
      x.fillStyle = '#94a3b8'; x.font = '28px system-ui'; x.fillText(`${ag.papel}`, 32, 175); x.fillText(rotuloStatus(estadoDe(ag.id)).slice(0, 34), 32, 220);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      posto.tela.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: true });
    }
    const el = document.createElement('div');
    el.className = 'rotulo-a10'; el.style.setProperty('--cor', ag.cor);
    el.innerHTML = `${esc(ag.nome)}<small>${esc(ag.papel)} · ${esc(rotuloStatus(estadoDe(ag.id)))}</small>`;
    el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `Abrir ficha de ${ag.nome}`);
    el.addEventListener('click', () => ficha.abrir(ag.id));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ficha.abrir(ag.id); } });
    p.grupo.userData.id = ag.id;
    const r = new CSS2DObject(el); r.position.set(0, 2.1 - offset, 0); p.grupo.add(r);
    cena.add(p.grupo); pessoas.push(p);
    aVida.push({ id: ag.id, posto: ESTACAO[ag.id], p, info: ag, el });
  }
  // vida: os mesmos comportamentos do Paraíso (digitar, café, reunião das 9 h), reagindo ao estado real do último ciclo do Hefesto
  vida = criarVida({ escritorio, agentes: [], estadoDe: (id) => estadoDe(id), offsetSentado: offset, calmo });
  for (const v of aVida) vida.adicionar(v);
} catch (e) { console.warn('agentes do andar 10:', e.message); }
// o texto do nome acompanha o que o agente está fazendo AGORA (só reescreve quando muda)
function atualizarRotulos() {
  for (const a of vida?.vivos.values() ?? []) {
    const st = estadoDe(a.id);
    const html = `${esc(a.info.nome)}<small>${esc(a.info.papel)} · ${esc(textoDoEstado(a, st.status === 'ocioso' ? 'aguardando o próximo ciclo' : st.status, st.tarefa))}</small>`;
    if (a.el.__html !== html) { a.el.innerHTML = html; a.el.__html = html; }
  }
}
elevador.etapa('Colocando letreiros, cabos e luzes');
await props;

// (brilho do neon removido a pedido do Victor, 14/10: LED só no chão, nítido, sem halo)
function ajustar() {
  const w = alvo.clientWidth, h = alvo.clientHeight;
  renderer.setSize(w, h); rotulos.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', ajustar); ajustar();

// ------------------------------------------------------------ os mesmos controles do Paraíso
// Ocultar textos: MESMA preferência da Sala (vale para todos os andares)
const CHAVE_TEXTOS = 'prospector.sala.sem-textos';
let textosOcultos = false;
try { textosOcultos = localStorage.getItem(CHAVE_TEXTOS) === '1'; } catch { /* só nesta visita */ }
const pintarTextos = () => { document.documentElement.dataset.semTextos = textosOcultos ? '1' : ''; const b = $('#btn-textos'); b.textContent = textosOcultos ? 'Mostrar textos' : 'Ocultar textos'; b.setAttribute('aria-pressed', String(textosOcultos)); };
pintarTextos();
$('#btn-textos').addEventListener('click', () => { textosOcultos = !textosOcultos; pintarTextos(); try { localStorage.setItem(CHAVE_TEXTOS, textosOcultos ? '1' : '0'); } catch { /* ok */ } });
// Torre: o mesmo HUD da Sala, com a maquete deste andar
const torre = criarHudTorre({ maquete: escritorio.maquete, painel: $('#torre-hud') });
torre.ligarLuzes();
// ficha do agente e cliques (no agente: ficha; na maquete da Torre, na mesa da sala de reunião: Torre) são os mesmos de todo andar (sala/ficha-andar.js)
const ficha = montarFicha({ painel: $('#ficha'), conteudo: $('#ficha-conteudo'), fechar: $('#fechar-ficha'), agentes: todos, rotuloStatus, torre, btnTorre: $('#btn-torre') });
ligarCliques({ renderer, camera, objetos: () => pessoas.map((p) => p.grupo), maquete: escritorio.maquete, torre, btnTorre: $('#btn-torre'), ficha });
ligarBotaoTorre({ btn: $('#btn-torre'), torre, ficha });
// vistas: os mesmos pontos de vista da Sala (mesma planta); a mesa da Alva aqui é a do Hefesto
const VISTAS = {
  geral: { rotulo: 'Visão geral', alvo: [0, 0, 0], dir: [0.55, 0.78, 0.92], dist: 30 },
  mesas: { rotulo: 'Mesas', alvo: [0, 0.8, -4.4], dir: [0, 1.05, 1.1], dist: 10 },
  murais: { rotulo: 'Murais', alvo: [-12.5, 1.4, -1.2], dir: [1, 0.25, 0], dist: 9 },
  reuniao: { rotulo: 'Reunião', alvo: [-10, 0.6, -6], dir: [0.7, 1.0, 0.9], dist: 7 },
  lounge: { rotulo: 'Lounge', alvo: [-1, 0.5, 5.4], dir: [0.3, 1.0, 0.95], dist: 8 },
  copa: { rotulo: 'Copa', alvo: [10, 0.8, 1], dir: [-1, 0.9, 0.35], dist: 7 },
  espera: { rotulo: 'Espera', alvo: [10, 0.5, -6], dir: [-0.6, 1.0, 0.9], dist: 7 },
  hefesto: { rotulo: 'Mesa do Hefesto', alvo: [9.4, 0.8, 6.6], dir: [-1, 0.95, -0.25], dist: 6 },
};
let voo = null;
function irParaVista(nome) {
  const v = VISTAS[nome], alvoV = new THREE.Vector3(...v.alvo);
  const pos = alvoV.clone().addScaledVector(new THREE.Vector3(...v.dir).normalize(), v.dist);
  voo = { deA: controles.target.clone(), deP: camera.position.clone(), paraA: alvoV, paraP: pos, t: calmo ? 1 : 0 };
  for (const b of document.querySelectorAll('#vistas [data-vista]')) b.setAttribute('aria-pressed', String(b.dataset.vista === nome));
}
$('#vistas').innerHTML = Object.entries(VISTAS).map(([k, v]) => `<button class="btn" data-vista="${k}" aria-pressed="${k === 'geral'}">${esc(v.rotulo)}</button>`).join('');
$('#vistas').addEventListener('click', (ev) => { const b = ev.target.closest('[data-vista]'); if (b) irParaVista(b.dataset.vista); });
// linha de status (como a da Sala): só o que é verdade agora
fetch('/api/saude').then((r) => r.json()).then((s) => {
  const item = (cls, txt) => `<span class="estado-linha"><span class="ponto ${cls}"></span>${esc(txt)}</span>`; // mesmo formato da Sala
  $('#chips').innerHTML = [item(s.ok ? 'ok' : 'erro', s.ok ? 'Servidor ligado' : 'Servidor com problema'), item(fabricaViva?.resumo ? (fabricaViva.resumo.ok ? 'ok' : 'erro') : 'alerta', fabricaViva?.resumo ? `Último ciclo: ${fabricaViva.resumo.fichas ?? 0} fichas · ${fabricaViva.resumo.construir ?? 0} para construir${fabricaViva.resumo.ok ? '' : ' · falhou'}` : '5 agentes em construção (nenhum ciclo rodado)'), item('ok', `${mural?.memoria?.grafo?.nos?.length ?? 0} nós de memória`)].join('');
}).catch(() => { $('#chips').textContent = 'Sem resposta do servidor'; });
elevador.etapa('Compilando os gráficos');
try { await renderer.compileAsync(cena, camera); } catch {}
alvo.classList.add('pronta'); // sala.css deixa a cena invisível até aqui
elevador.pronto(); // a cena está pronta: a tela de carregamento some na hora
montarShell('sala', { fundoNeural: false });

const relogio = new THREE.Clock();
let quadros = 0, desde = performance.now(), ultimoRotulo = 0;
window.__a10 = { cena, camera, controles, renderer, escritorio, pessoas, get vida() { return vida; }, fps: null };
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, relogio.getDelta()), t0 = performance.now();
  vida?.atualizar(dt);
  if (t0 - ultimoRotulo > 1500) { atualizarRotulos(); ultimoRotulo = t0; }
  if (voo) { voo.t = Math.min(1, voo.t + dt / 0.9); const e = 1 - (1 - voo.t) ** 3; camera.position.lerpVectors(voo.deP, voo.paraP, e); controles.target.lerpVectors(voo.deA, voo.paraA, e); if (voo.t >= 1) voo = null; }
  controles.update();
  renderer.render(cena, camera);
  rotulos.render(cena, camera);
  quadros++;
  const t = performance.now();
  if (t - desde > 2000) { window.__a10.fps = Math.round(quadros * 1000 / (t - desde)); $('#a10-fps').textContent = `${window.__a10.fps} FPS`; quadros = 0; desde = t; }
});
