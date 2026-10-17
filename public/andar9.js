// Andar 9 · Fábrica de Canais — o escritório dos agentes que produzem os canais dark (Nabu, Shamash, Enheduanna, Inanna, Enki, Nisaba).
// Mesma planta e MESMAS estações do Paraíso (criarEscritorio: mesa, cadeira, computador e teclados intocáveis,
// test/nucleo-intocavel.test.mjs) e MESMAS paredes (a cor da parede nunca muda entre andares, pedido do Victor, 17/10/2026).
// O que muda é o resto: piso de pedra clara (sem os tacos), tapetes em azul-lápis no lugar dos rosas, sala de reunião com luminárias
// e a fila de produtos na parede, e a luz fixa de fim de tarde. Nada se move, pisca ou toca sozinho (docs/ACESSIBILIDADE.md).
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { criarEscritorio } from './sala/cena.js';
import { criarHudTorre } from './sala/torre-hud.js';
import { carregarBase, criarPersonagem } from './sala/personagens.js';
import { movimentoReduzido } from './ui/conforto.js';
import { montarShell } from './ui/shell.js';
import { abrirElevador, ligarLinks } from './ui/elevador.js';
import { ligarCerebro, pararCerebro } from './ui/cerebro.js';
import { AZUL_LAPIS, PEDRA, pegadaDeTapete, ehTapete } from './andar9-visual.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const calmo = movimentoReduzido();
// cada agente do andar senta numa das estações da planta (mesma mesa/cadeira/PC/teclado de sempre); a Nisaba ganha a 1ª vaga da 2ª fileira
const ESTACAO = { nabu: 'alva', shamash: 'atlas', enheduanna: 'nova', inanna: 'maia', enki: 'leo', nisaba: null };
const elevador = abrirElevador({ aqui: '9' });
elevador.etapa('Montando a planta do andar');
ligarLinks();

// ------------------------------------------------------------ renderização
const alvo = $('#cena');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.debug.checkShaderErrors = false;
alvo.appendChild(renderer.domElement);
const rotulos = new CSS2DRenderer();
Object.assign(rotulos.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '1' });
alvo.appendChild(rotulos.domElement);

const cena = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
cena.environmentIntensity = 0.34;
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
camera.position.copy(new THREE.Vector3(0.55, 0.78, 0.92).normalize().multiplyScalar(30));
const controles = new MapControls(camera, renderer.domElement);
controles.target.set(0, 0.6, -0.5);
controles.enableDamping = true;
controles.screenSpacePanning = false;
controles.zoomToCursor = true;
controles.maxPolarAngle = Math.PI * 0.45;
controles.minDistance = 2.2;

// luz fixa de fim de tarde (a mesma família de cores do Paraíso, sem ciclo dia/noite: a cena não muda sozinha)
const ceu = new THREE.HemisphereLight(0xfff3e2, 0x8a7a68, 1.25);
const sol = new THREE.DirectionalLight(0xffe2b8, 2.0);
sol.position.set(-9, 13, 11);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
sol.shadow.bias = -0.0004;
Object.assign(sol.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 60 });
cena.add(ceu, sol, sol.target);
cena.background = new THREE.Color(0xdfe9f2);

// ------------------------------------------------------------ piso de pedra clara (textura desenhada, sem download)
function texturaPedra() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#a39782'; g.fillRect(0, 0, 1024, 1024); // junta: um tom abaixo da pedra, para não virar grade preta
  const base = new THREE.Color(PEDRA.cor);
  const colunas = 4, linhas = 8, w = 1024 / colunas, h = 1024 / linhas; // lajes de 1 m × 0,5 m (tile de 4 m)
  for (let l = 0; l < linhas; l++) {
    for (let k = -1; k <= colunas; k++) {
      const x = k * w + (l % 2) * (w / 2), y = l * h;
      const t = base.clone().offsetHSL((rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.06);
      g.fillStyle = `#${t.getHexString()}`;
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
      g.globalAlpha = 0.05; // veios finos e horizontais, como travertino
      for (let v = 0; v < 7; v++) { g.fillStyle = rnd() > 0.5 ? '#5b4a35' : '#fff'; g.fillRect(x + 2, y + 4 + rnd() * (h - 8), w - 4, 1 + rnd() * 1.6); }
      g.globalAlpha = 1;
    }
  }
  for (let n = 0; n < 5000; n++) { g.globalAlpha = 0.05; g.fillStyle = rnd() > 0.5 ? '#3a2e20' : '#fff'; g.fillRect(rnd() * 1024, rnd() * 1024, 1.5, 1.5); }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26 / 4, 18 / 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
const pisoMaterial = new THREE.MeshStandardMaterial({ map: texturaPedra(), roughness: PEDRA.rugosidade, metalness: 0.0 });

const existe = async (url) => { const c = new AbortController(); try { const r = await fetch(url, { signal: c.signal }); c.abort(); return r.ok; } catch { return false; } };
const FUNDO_URL = (await existe('/assets/fundo/paraiso-artificial.jpg')) ? '/assets/fundo/paraiso-artificial.jpg' : null;
// paredes: IGUAIS às do Paraíso (parede 0xe9e3d8 no tema claro, 0xd8d2c6 no escuro); nunca mudam entre andares
const escuro = matchMedia('(prefers-color-scheme: dark)').matches;
const escritorio = criarEscritorio(cena, { piso: PEDRA.cor, parede: escuro ? 0xd8d2c6 : 0xe9e3d8, pisoMaterial, fundoUrl: FUNDO_URL, chuvaUrl: null, animar: false });
escritorio.fachada?.aplicarHora?.(0.8); // lá fora: fim de tarde fixo

const X0 = -13, Z0 = -9;
// a Nisaba pede uma estação a mais: antes do pronto, para os modelos dela entrarem na mesma carga
escritorio.adicionarPosto('nisaba');
await escritorio.pronto;

// ------------------------------------------------------------ tapetes: azul-lápis no lugar dos rosas
// O kit antigo traz tapetes cor-de-rosa. Todo grupo no chão com menos de 6 cm de altura é tapete: troca o material.
const tapeteMat = new THREE.MeshStandardMaterial({ color: AZUL_LAPIS.cor, roughness: 0.95, metalness: 0 });
const tapetes = [];
for (const o of cena.children) {
  if (!o.isGroup) continue;
  o.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(o);
  if (!Number.isFinite(caixa.min.x)) continue;
  const t = caixa.getSize(new THREE.Vector3());
  if (!ehTapete({ largura: t.x, altura: t.y, profundidade: t.z })) continue;
  o.traverse((m) => { if (m.isMesh) { m.material = tapeteMat; m.castShadow = false; m.receiveShadow = true; } });
  tapetes.push(pegadaDeTapete(caixa));
}

// ------------------------------------------------------------ sala de reunião: luminárias sobre a mesa
// três pendentes de latão com a boca acesa em luz quente (material emissivo FIXO; nenhuma luz real: RX 580)
const latao = new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 0.35, metalness: 0.85 });
const brilho = new THREE.MeshStandardMaterial({ color: 0x2a2118, emissive: 0xffd9a0, emissiveIntensity: 1.1, roughness: 0.6 });
for (const dx of [-0.55, 0, 0.55]) {
  const g = new THREE.Group();
  const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.0, 8), latao); cabo.position.y = 2.1;
  const cupula = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.2, 24, 1, true), latao); cupula.position.y = 1.55; cupula.material.side = THREE.DoubleSide;
  const boca = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), brilho); boca.rotation.x = Math.PI / 2; boca.position.y = 1.449;
  g.add(cabo, cupula, boca);
  g.position.set(-10 + dx, 0, -6 + (dx === 0 ? 0.2 : -0.1));
  cena.add(g);
}

// ------------------------------------------------------------ fila de produtos na parede da sala de reunião (dado real do runtime do andar)
function quadro(w, h, px = 1024) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  return { c, ctx: c.getContext('2d'), t, m };
}
const ROTULO_PRODUTO = { aprovado_victor: 'aprovado por você', recusado_victor: 'recusado por você', pronto_para_victor: 'pronto para você', barrado_nisaba: 'barrado pela Nisaba', parado: 'parado' };
function desenharFila(q, produtos, resumo) {
  const { ctx, c } = q, W = c.width, H = c.height;
  ctx.fillStyle = '#16181f'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d6a84f'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.fillStyle = '#f1ead9'; ctx.font = 'bold 44px system-ui'; ctx.fillText('Fila de produtos', 34, 66);
  ctx.fillStyle = '#9aa4b2'; ctx.font = '24px system-ui';
  ctx.fillText(resumo ? `${resumo.fichas ?? 0} fichas · ${resumo.produtos?.pronto_para_victor ?? 0} esperando você` : 'o andar ainda não rodou um ciclo', 34, 104);
  if (!produtos.length) { ctx.fillStyle = '#9aa4b2'; ctx.font = '30px system-ui'; ctx.fillText('Nenhum produto ainda.', 34, 190); }
  produtos.slice(0, 6).forEach((p, i) => {
    const y = 150 + i * 78;
    ctx.fillStyle = '#20232c'; ctx.fillRect(28, y, W - 56, 64);
    const cor = p.status === 'pronto_para_victor' ? '#d6a84f' : p.status === 'aprovado_victor' ? '#4fb286' : p.status === 'recusado_victor' ? '#c45a5a' : '#6b7280';
    ctx.fillStyle = cor; ctx.fillRect(28, y, 8, 64);
    ctx.fillStyle = '#f1ead9'; ctx.font = 'bold 28px system-ui'; ctx.fillText(String(p.id).slice(0, 34), 52, y + 28);
    ctx.fillStyle = '#9aa4b2'; ctx.font = '22px system-ui'; ctx.fillText(`${ROTULO_PRODUTO[p.status] || p.status}${p.motivo ? ` · ${p.motivo}` : ''}`.slice(0, 64), 52, y + 54);
  });
  q.t.needsUpdate = true;
}
const fila = quadro(3.2, 2.0);
fila.m.position.set(X0 + 0.25, 1.45, -6.2); fila.m.rotation.y = Math.PI / 2; // parede esquerda, de frente para a mesa de reunião
cena.add(fila.m);
let torreViva = null;
async function atualizarFila() {
  try {
    torreViva = (await (await fetch('/api/torre')).json()).andares.find((a) => a.id === 'canais') || torreViva;
    const prod = (await (await fetch('/api/andar/canais/produtos')).json()).produtos || [];
    desenharFila(fila, prod, torreViva?.resumo);
  } catch (e) { desenharFila(fila, [], null); }
}
elevador.etapa('Lendo a fila de produtos');
await atualizarFila();
setInterval(atualizarFila, 60_000); // só redesenha: sem animação

// ------------------------------------------------------------ agentes (sentados; estado REAL do último ciclo do Nabu)
const STATUS = { ocioso: 'aguardando a próxima pauta', trabalhando: 'trabalhando', bloqueado: 'bloqueado', falhou: 'falhou', sem_sinal: 'sem sinal (ciclo parou no meio)', 'em construção': 'em construção' };
const agentesDoAndar = torreViva ? [torreViva.gerente, ...torreViva.agentes].filter((a) => a?.id) : [];
const rotuloStatus = (e) => `${STATUS[e.status] || e.status}${e.status === 'trabalhando' && e.tarefa ? `: ${e.tarefa}` : ''}`;
const pessoas = [];
try {
  const base = await carregarBase((f) => elevador.etapa('Carregando personagens', Math.min(1, f)));
  const teste = criarPersonagem(base, '#888'); teste.grupo.updateMatrixWorld(true);
  let quadril = null; teste.raiz.traverse((o) => { if (!quadril && o.isBone && /Hips$/.test(o.name)) quadril = o; });
  const offset = quadril ? 0.56 - quadril.getWorldPosition(new THREE.Vector3()).y : -0.4;
  for (const ag of agentesDoAndar) {
    const posto = escritorio.postos[ESTACAO[ag.id] ?? ag.id];
    if (!posto) continue;
    const p = criarPersonagem(base, ag.cor);
    p.grupo.position.set(posto.assento.x, offset, posto.assento.z);
    p.grupo.rotation.y = posto.assento.rot;
    p.tocar('sentado', 0);
    for (let i = 0; i < 50 && !posto.tela; i++) await new Promise((r) => setTimeout(r, 100)); // a estação extra termina de carregar
    if (posto.tela?.material) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 288;
      const x = c.getContext('2d'); x.fillStyle = '#0b0d12'; x.fillRect(0, 0, 512, 288);
      x.strokeStyle = ag.cor; x.lineWidth = 8; x.strokeRect(4, 4, 504, 280);
      x.fillStyle = ag.cor; x.font = 'bold 54px system-ui'; x.fillText(ag.nome, 32, 120);
      x.fillStyle = '#94a3b8'; x.font = '28px system-ui'; x.fillText(ag.papel, 32, 175); x.fillText(rotuloStatus(ag).slice(0, 34), 32, 220);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      posto.tela.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: true });
    }
    const el = document.createElement('div');
    el.className = 'rotulo-a9'; el.style.setProperty('--cor', ag.cor);
    el.innerHTML = `${esc(ag.nome)}<small>${esc(ag.papel)} · ${esc(rotuloStatus(ag))}</small>`;
    el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `Abrir ficha de ${ag.nome}`);
    el.addEventListener('click', () => abrirFicha(ag.id));
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirFicha(ag.id); } });
    p.grupo.userData.id = ag.id;
    const r = new CSS2DObject(el); r.position.set(0, 2.1 - offset, 0); p.grupo.add(r);
    cena.add(p.grupo); pessoas.push(p);
  }
} catch (e) { console.warn('agentes do andar 9:', e.message); }

function ajustar() {
  const w = alvo.clientWidth, h = alvo.clientHeight;
  renderer.setSize(w, h); rotulos.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', ajustar); ajustar();

// ------------------------------------------------------------ ficha do agente (clique no agente ou no nome dele): quem é, como funciona, o que fez
let fichaAberta = null;
const lista = (titulo, itens) => (itens?.length ? `<section class="vidro"><h3>${esc(titulo)}</h3><ul class="lista">${itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>` : '');
const horaDe = (iso) => { try { return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
async function abrirFicha(id) {
  const ag = agentesDoAndar.find((a) => a.id === id);
  if (!ag) return;
  fichaAberta = id;
  torre.fechar(); $('#btn-torre').setAttribute('aria-expanded', 'false');
  let f = null;
  try { f = await (await fetch(`/api/agente/${encodeURIComponent(id)}/ficha`)).json(); } catch { /* sem servidor: mostra só o que o andar.json já trouxe */ }
  if (fichaAberta !== id) return; // outro agente foi aberto enquanto carregava
  const c = f?.como_funciona;
  $('#ficha').style.setProperty('--cor', ag.cor || '#888');
  $('#ficha-conteudo').innerHTML = `
    <div class="cabeca"><div class="avatar" aria-hidden="true">${esc(ag.nome.charAt(0).toUpperCase())}</div><div><h2>${esc(ag.nome)}</h2><p class="papel">${esc(ag.papel)}${f?.gerente ? ' · gerente do andar' : ''}</p></div></div>
    <p class="funcao">${esc(c?.descricao || ag.epiteto || '')}</p>
    <span class="estado"><i></i>${esc(rotuloStatus(ag))}</span>
    ${c ? lista('O que ele faz', c.missao) + lista('Como funciona, passo a passo', c.processo) + lista('O que entrega', c.entregaveis) + lista('Regras que não quebra', c.regras)
      + `<section class="vidro"><h3>O que ele não pode fazer</h3><p class="proibido">${c.proibido.map((x) => esc(x.replaceAll('_', ' '))).join(' · ') || 'nada declarado'}</p></section>` : '<section class="vidro"><h3>Sem descrição ainda</h3><p class="proibido">Este agente ainda não tem o arquivo de descrição (andares/canais/agentes).</p></section>'}
    <section class="vidro cerebro"><h3>Cérebro</h3><canvas id="cerebro" width="320" height="240" role="img" aria-label="Grafo do que o agente fez de verdade"></canvas><p class="nota-agenda" id="cerebro-legenda">Lendo a atividade real…</p></section>
    <section class="vidro"><h3>Últimos eventos</h3><ol class="feed">${(f?.eventos || []).map((e) => `<li><time>${esc(horaDe(e.ts))}</time><span>${esc(e.msg)}</span></li>`).join('') || '<li><span>Nada ainda.</span></li>'}</ol></section>`;
  $('#ficha').hidden = false;
  $('#ficha').scrollTop = 0;
  ligarCerebro(id);
}
$('#fechar-ficha').addEventListener('click', () => { fichaAberta = null; pararCerebro(); $('#ficha').hidden = true; });
const raio = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
let arrasto = 0;
renderer.domElement.addEventListener('pointerdown', () => { arrasto = 0; });
renderer.domElement.addEventListener('pointermove', () => { arrasto++; });
renderer.domElement.addEventListener('pointerup', (ev) => {
  if (arrasto > 4) return;
  const r = renderer.domElement.getBoundingClientRect();
  ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  raio.setFromCamera(ponteiro, camera);
  const hit = raio.intersectObjects([...pessoas.map((p) => p.grupo), escritorio.maquete], true)[0];
  if (hit && torre.ehMaquete(hit.object)) { fecharFicha(); torre.abrir(); $('#btn-torre').setAttribute('aria-expanded', 'true'); return; }
  let o = hit?.object;
  while (o && !o.userData.id) o = o.parent;
  if (o) abrirFicha(o.userData.id);
});
function fecharFicha() { fichaAberta = null; pararCerebro(); $('#ficha').hidden = true; }

// ------------------------------------------------------------ os mesmos controles do Paraíso
const CHAVE_TEXTOS = 'prospector.sala.sem-textos';
let textosOcultos = false;
try { textosOcultos = localStorage.getItem(CHAVE_TEXTOS) === '1'; } catch { /* só nesta visita */ }
const pintarTextos = () => { document.documentElement.dataset.semTextos = textosOcultos ? '1' : ''; const b = $('#btn-textos'); b.textContent = textosOcultos ? 'Mostrar textos' : 'Ocultar textos'; b.setAttribute('aria-pressed', String(textosOcultos)); };
pintarTextos();
$('#btn-textos').addEventListener('click', () => { textosOcultos = !textosOcultos; pintarTextos(); try { localStorage.setItem(CHAVE_TEXTOS, textosOcultos ? '1' : '0'); } catch { /* ok */ } });
const torre = criarHudTorre({ maquete: escritorio.maquete, painel: $('#torre-hud') });
torre.ligarLuzes();
$('#btn-torre').addEventListener('click', () => { if (torre.aberto()) { torre.fechar(); $('#btn-torre').setAttribute('aria-expanded', 'false'); } else { fecharFicha(); torre.abrir(); $('#btn-torre').setAttribute('aria-expanded', 'true'); } });
const VISTAS = {
  geral: { rotulo: 'Visão geral', alvo: [0, 0, 0], dir: [0.55, 0.78, 0.92], dist: 30 },
  mesas: { rotulo: 'Mesas', alvo: [0, 0.8, -4.4], dir: [0, 1.05, 1.1], dist: 10 },
  reuniao: { rotulo: 'Reunião', alvo: [-10, 0.6, -6], dir: [0.7, 1.0, 0.9], dist: 7 },
  fila: { rotulo: 'Fila de produtos', alvo: [-12.5, 1.4, -6.2], dir: [1, 0.2, 0], dist: 6 },
  lounge: { rotulo: 'Lounge', alvo: [-1, 0.5, 5.4], dir: [0.3, 1.0, 0.95], dist: 8 },
  copa: { rotulo: 'Copa', alvo: [10, 0.8, 1], dir: [-1, 0.9, 0.35], dist: 7 },
  nabu: { rotulo: 'Mesa do Nabu', alvo: [9.4, 0.8, 6.6], dir: [-1, 0.95, -0.25], dist: 6 },
};
let voo = null;
function irParaVista(nome) {
  const v = VISTAS[nome], alvoV = new THREE.Vector3(...v.alvo);
  voo = { deA: controles.target.clone(), deP: camera.position.clone(), paraA: alvoV, paraP: alvoV.clone().addScaledVector(new THREE.Vector3(...v.dir).normalize(), v.dist), t: calmo ? 1 : 0 };
  for (const b of document.querySelectorAll('#vistas [data-vista]')) b.setAttribute('aria-pressed', String(b.dataset.vista === nome));
}
$('#vistas').innerHTML = Object.entries(VISTAS).map(([k, v]) => `<button class="btn" data-vista="${k}" aria-pressed="${k === 'geral'}">${esc(v.rotulo)}</button>`).join('');
$('#vistas').addEventListener('click', (ev) => { const b = ev.target.closest('[data-vista]'); if (b) irParaVista(b.dataset.vista); });
fetch('/api/saude').then((r) => r.json()).then((s) => {
  const item = (cls, txt) => `<span class="estado-linha"><span class="ponto ${cls}"></span>${esc(txt)}</span>`;
  const r = torreViva?.resumo;
  $('#chips').innerHTML = [item(s.ok ? 'ok' : 'erro', s.ok ? 'Servidor ligado' : 'Servidor com problema'), item(r ? (r.ok ? 'ok' : 'erro') : 'alerta', r ? `Último ciclo: ${r.fichas ?? 0} fichas, ${r.produtos?.pronto_para_victor ?? 0} esperando você` : 'Nenhum ciclo rodado ainda')].join('');
}).catch(() => { $('#chips').textContent = 'Sem resposta do servidor'; });
elevador.etapa('Compilando os gráficos');
try { await renderer.compileAsync(cena, camera); } catch {}
alvo.classList.add('pronta');
elevador.pronto();
montarShell('sala', { fundoNeural: false });

const relogio = new THREE.Clock();
let quadros = 0, desde = performance.now();
window.__a9 = { cena, camera, controles, renderer, escritorio, pessoas, tapetes, fps: null };
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, relogio.getDelta());
  for (const p of pessoas) p.mixer?.update(dt);
  if (voo) { voo.t = Math.min(1, voo.t + dt / 0.9); const e = 1 - (1 - voo.t) ** 3; camera.position.lerpVectors(voo.deP, voo.paraP, e); controles.target.lerpVectors(voo.deA, voo.paraA, e); if (voo.t >= 1) voo = null; }
  controles.update();
  renderer.render(cena, camera);
  rotulos.render(cena, camera);
  quadros++;
  const t = performance.now();
  if (t - desde > 2000) { window.__a9.fps = Math.round(quadros * 1000 / (t - desde)); $('#a9-fps').textContent = `${window.__a9.fps} FPS`; quadros = 0; desde = t; }
});
