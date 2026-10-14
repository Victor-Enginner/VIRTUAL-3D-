// Andar 10 · Fábrica de Produtos — 2º andar de agentes da Torre, estilo cyber lanhouse (docs/estudos/23-andar-10-cyber-lanhouse.md).
// Mesma planta e MESMAS estações do Paraíso (criarEscritorio: mesa, cadeira, computador e teclados intocáveis,
// test/nucleo-intocavel.test.mjs). Por cima: piso de borracha (ambientCG, CC0), paredes escuras, fitas de LED FIXAS
// (nada pisca: ACESSIBILIDADE.md), props do Cyberpunk Game Kit (Quaternius, CC0) e dois murais com dado real.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { criarEscritorio } from './sala/cena.js';
import { carregarBase, criarPersonagem } from './sala/personagens.js';
import { movimentoReduzido } from './ui/conforto.js';
import { montarShell } from './ui/shell.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const A = '/assets/andar10';
const calmo = movimentoReduzido();
// cada agente do andar 10 senta numa das estações da planta (mesma mesa/cadeira/PC/teclado de sempre)
const ESTACAO = { hefesto: 'alva', iris: 'atlas', tales: 'nova', dedalo: 'maia', temis: 'leo' };
const NEON = { ciano: 0x22d3ee, magenta: 0xe879f9, verde: 0xa3e635, violeta: 0x8b5cf6 };

// ------------------------------------------------------------ renderização
const alvo = $('#cena-a10');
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

// ------------------------------------------------------------ neon: fitas de LED fixas
function fita(x1, z1, x2, z2, y, cor, esp = 0.04) {
  const dx = x2 - x1, dz = z2 - z1, comp = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(comp, esp, esp), new THREE.MeshBasicMaterial({ color: cor, toneMapped: false }));
  m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
  m.rotation.y = -Math.atan2(dz, dx);
  cena.add(m);
}
const X0 = -13, X1 = 13, Z0 = -9, Z1 = 9;
// rodapé (ciano) e linha do teto (magenta) contornando a sala; trilhos verdes no teto sobre as mesas
fita(X0 + 0.1, Z0 + 0.1, X1 - 0.1, Z0 + 0.1, 0.05, NEON.ciano); fita(X0 + 0.1, Z0 + 0.1, X0 + 0.1, Z1 - 0.1, 0.05, NEON.ciano);
fita(X0 + 0.1, Z0 + 0.1, X1 - 0.1, Z0 + 0.1, 2.55, NEON.magenta); fita(X0 + 0.1, Z0 + 0.1, X0 + 0.1, Z1 - 0.1, 2.55, NEON.magenta);
fita(X1 - 0.1, Z0 + 0.1, X1 - 0.1, Z1 - 0.1, 0.05, NEON.violeta);
// (trilhos de teto saíram: vistos de cima pareciam riscos no chão)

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
const mural = await atualizarMurais();
setInterval(atualizarMurais, 60_000); // vira o dia sozinho à meia-noite (sem animação: só redesenha)

// ------------------------------------------------------------ agentes do andar (sentados, ainda em construção)
const pessoas = [];
await escritorio.pronto;
// sem estantes no andar 10 (Victor, 14/10: "pode retirar"); a Sala da cobertura continua com as dela
const fora = [];
cena.traverse((o) => { if (/^(bookcase|books)/i.test(o.name)) fora.push(o); });
fora.forEach((o) => o.parent?.remove(o));
try {
  const base = await carregarBase(() => {});
  const teste = criarPersonagem(base, '#888'); teste.grupo.updateMatrixWorld(true);
  let quadril = null; teste.raiz.traverse((o) => { if (!quadril && o.isBone && /Hips$/.test(o.name)) quadril = o; });
  const offset = quadril ? 0.56 - quadril.getWorldPosition(new THREE.Vector3()).y : -0.4;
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
      x.fillStyle = '#94a3b8'; x.font = '28px system-ui'; x.fillText(`${ag.papel}`, 32, 175); x.fillText('em construção', 32, 220);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      posto.tela.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: true });
    }
    const el = document.createElement('div');
    el.className = 'rotulo-a10'; el.style.setProperty('--cor', ag.cor);
    el.innerHTML = `${esc(ag.nome)}<small>${esc(ag.papel)} · em construção</small>`;
    const r = new CSS2DObject(el); r.position.set(0, 2.1 - offset, 0); p.grupo.add(r);
    cena.add(p.grupo); pessoas.push(p);
  }
} catch (e) { console.warn('agentes do andar 10:', e.message); }
await props;

// ------------------------------------------------------------ brilho do neon (desligado no modo calmo) + laço
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(cena, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.4, 0.85);
composer.addPass(bloom); composer.addPass(new OutputPass());
let comBrilho = !calmo;
const botao = $('#a10-bloom');
const marcarBotao = () => { botao.textContent = `Brilho do neon: ${comBrilho ? 'ligado' : 'desligado'}`; botao.setAttribute('aria-pressed', String(comBrilho)); };
botao.addEventListener('click', () => { comBrilho = !comBrilho; marcarBotao(); });
marcarBotao();

function ajustar() {
  const w = alvo.clientWidth, h = alvo.clientHeight;
  renderer.setSize(w, h); rotulos.setSize(w, h); composer.setSize(w, h); bloom.resolution.set(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', ajustar); ajustar();
try { await renderer.compileAsync(cena, camera); } catch {}
$('#carregando-a10').hidden = true;
montarShell('sala', { fundoNeural: false });

const relogio = new THREE.Clock();
let quadros = 0, desde = performance.now();
window.__a10 = { cena, camera, controles, renderer, escritorio, pessoas, fps: null };
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, relogio.getDelta());
  for (const p of pessoas) p.mixer?.update(dt);
  controles.update();
  if (comBrilho) composer.render(); else renderer.render(cena, camera);
  rotulos.render(cena, camera);
  quadros++;
  const t = performance.now();
  if (t - desde > 2000) { window.__a10.fps = Math.round(quadros * 1000 / (t - desde)); $('#a10-fps').textContent = `${window.__a10.fps} FPS`; quadros = 0; desde = t; }
});
