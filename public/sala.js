// Paraíso Artificial (a antiga Sala 3D): escritório vivo. O estado vem de /api/estado e /api/stream (o mesmo do painel);
// cada agente decide onde estar pela máquina de estados (sala/comportamento.js), anda pela
// grade com A* (sala/caminhos.js) e mostra no monitor o que está fazendo de verdade.
import { lerCena, salvarCena } from './sala/cena-salva.js';
import { modoCalmo, movimentoReduzido } from './ui/conforto.js';
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { criarEscritorio } from './sala/cena.js';
import { criarHudTorre } from './sala/torre-hud.js';
import { carregarBase, criarPersonagem } from './sala/personagens.js';
import { buscarCaminho } from './sala/caminhos.js';
import { proximoEstado, sortearPonto, escolherArea, PERSONALIDADE, APRESENTACAO_MS, TEMPO_NO_PONTO_MS, CAFE_DURACAO_MS, CAFE_INTERVALO_MS, CAFE_PRIMEIRO_MS } from './sala/comportamento.js';
import { criarMultidao, entrar, seguir, fixar, passo, velocidade } from './sala/multidao.js';
import { criarVagas, reservar, liberarVaga, livresEm, roda, grupos, quemFala } from './sala/vagas.js';
import { planoDoDia, blocoAgora, proximoBloco, diaDe } from './sala/rotina.js';
import { criarTela, desenharTela } from './sala/telas.js';
import { desenharPainelLed, animarPainelLed, letreiroLed } from './sala/led.js';
import { montarTV, diagnosticoTVs } from './sala/tv.js';
import { separarRotulos } from './sala/rotulos.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { montarShell, atualizarShell } from './ui/shell.js';
import { abrirElevador, ligarLinks } from './ui/elevador.js';
import { ligarCerebro, pararCerebro } from './ui/cerebro.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hora = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const semMovimento = movimentoReduzido(); // sistema pede menos movimento OU modo calmo ligado
const escuro = matchMedia('(prefers-color-scheme: dark)').matches;
const AGENTES = ['alva', 'atlas', 'nova', 'maia', 'leo'];
// retrato da cena entre páginas: ao voltar para a Sala, agentes e câmera continuam de onde estavam (sala/cena-salva.js)
const armazem = (() => { try { return window.sessionStorage; } catch { return null; } })();
const cenaSalva = lerCena(armazem);

async function api(caminho, corpo) {
  const r = await fetch(caminho, corpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || `erro ${r.status}`);
  return j;
}

// ------------------------------------------------------------ renderização
const alvo = $('#cena');
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch {
  $('#sem-webgl').hidden = false; $('#dica').hidden = true;
  throw new Error('WebGL indisponível');
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); // sem GPU dedicada: limita o custo por pixel
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// checar erro de shader obriga o navegador a esperar cada compilação terminar (trava a página); em produção não precisa
renderer.debug.checkShaderErrors = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.localClippingEnabled = true; // meias caixas de som (recorte por plano)
alvo.appendChild(renderer.domElement);
const rotulos = new CSS2DRenderer();
Object.assign(rotulos.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '1' });
alvo.appendChild(rotulos.domElement);

const cena = new THREE.Scene();
// reflexo de ambiente (sala de estúdio procedural do three): vidro, metal e piso refletem a luz
const pmrem = new THREE.PMREMGenerator(renderer);
cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
cena.environmentIntensity = 0.32;
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
// Câmera de "mapa" (padrão de jogos de escritório/cidade), não de órbita em volta de um objeto:
//   arrastar (esquerdo / 1 dedo) = andar pelo chão, como a mãozinha · direito (2 dedos) = girar
//   scroll / pinça = aproximar ONDE o mouse aponta · WASD/setas = andar · a câmera não sai da sala
const controles = new MapControls(camera, renderer.domElement);
controles.target.set(0, 0.6, -0.5);
controles.enableDamping = true;
controles.dampingFactor = 0.14;          // para logo depois de soltar (antes "flutuava")
controles.screenSpacePanning = false;    // arrastar move no plano do chão, não sobe/desce
controles.zoomToCursor = true;           // aproxima no ponto do cursor, não no centro da tela
controles.zoomSpeed = 1.1;
controles.rotateSpeed = 0.55;
controles.panSpeed = 1.0;
controles.maxPolarAngle = Math.PI * 0.45; // nunca por baixo do piso
controles.minPolarAngle = Math.PI * 0.08; // nem totalmente de cima (perde a noção de profundidade)
controles.minDistance = 2.2;              // dá para chegar perto de uma mesa
const ALVO_Y = 0.6;
// limites do alvo: o centro da tela fica sempre dentro da sala (26 × 18 m, com folga nas paredes)
const LIMITE = { x0: -12.2, x1: 12.2, z0: -8.2, z1: 8.2 };
const auxDelta = new THREE.Vector3();
function prenderNaSala() {
  const t = controles.target;
  auxDelta.set(
    Math.min(LIMITE.x1, Math.max(LIMITE.x0, t.x)) - t.x,
    ALVO_Y - t.y,
    Math.min(LIMITE.z1, Math.max(LIMITE.z0, t.z)) - t.z,
  );
  if (auxDelta.lengthSq() > 1e-10) { t.add(auxDelta); camera.position.add(auxDelta); } // move os dois juntos: não gira a vista
}
// cursor de "mãozinha": aberta para arrastar, fechada enquanto arrasta
renderer.domElement.style.cursor = 'grab';
renderer.domElement.addEventListener('pointerdown', (e) => { if (e.button === 0) renderer.domElement.style.cursor = 'grabbing'; });
addEventListener('pointerup', () => { renderer.domElement.style.cursor = 'grab'; });
// teclado: WASD/setas andam pelo chão na direção em que a câmera olha (fora de campos de texto)
const teclas = new Set();
addEventListener('keydown', (e) => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { teclas.add(k); e.preventDefault(); }
});
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
addEventListener('blur', () => teclas.clear());
const auxFrenteCam = new THREE.Vector3(), auxLado = new THREE.Vector3();
function andarComTeclado(dt) {
  if (!teclas.size) return;
  camera.getWorldDirection(auxFrenteCam); auxFrenteCam.y = 0; auxFrenteCam.normalize();
  auxLado.crossVectors(auxFrenteCam, camera.up).normalize();
  const f = (teclas.has('w') || teclas.has('arrowup') ? 1 : 0) - (teclas.has('s') || teclas.has('arrowdown') ? 1 : 0);
  const l = (teclas.has('d') || teclas.has('arrowright') ? 1 : 0) - (teclas.has('a') || teclas.has('arrowleft') ? 1 : 0);
  if (!f && !l) return;
  // mais longe = anda mais rápido (como no mapa), entre 3 e 12 m/s
  const vel = Math.min(12, Math.max(3, camera.position.distanceTo(controles.target) * 0.45));
  auxDelta.copy(auxFrenteCam).multiplyScalar(f).addScaledVector(auxLado, l).normalize().multiplyScalar(vel * dt);
  controles.target.add(auxDelta); camera.position.add(auxDelta);
  if (!cameraMexida) { cameraMexida = true; voo = null; marcarVista(null); }
}
const DIRECAO_CAMERA = new THREE.Vector3(0.55, 0.78, 0.92).normalize();
// celular em pé: câmera mais alta e mais perto, a sala inteira não cabe na largura sem virar miniatura
const DIRECAO_RETRATO = new THREE.Vector3(1.0, 1.15, 0.3).normalize(); // olhando pelo lado: o comprimento da sala vira a altura da tela

const ceu = new THREE.HemisphereLight(0xffffff, 0x8c7a66, 1.2);
cena.add(ceu);
const sol = new THREE.DirectionalLight(0xfff1dc, 2.2);
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
sol.shadow.bias = -0.0004;
Object.assign(sol.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 60 });
cena.add(sol, sol.target);
// Sem PointLight: cada luz pontual entra em TODOS os shaders, e no Direct3D 11 (Windows) isso multiplicava o
// tempo de compilação (11 luzes → ~19 s travando a sala). A noite é feita pelo céu esquentando; as
// luminárias das mesas são um brilho desenhado no tampo (cena.js).
const LUZ_NOITE = new THREE.Color(0xffd9a8), LUZ_DIA = new THREE.Color(0xffffff);

// foto "Paraíso Artificial" (fundo do Windows do Victor) e vídeo de chuva no vidro: arquivos pessoais que não vão para o git;
// só olha o cabeçalho (aborta antes de baixar) e, sem o arquivo, a cena usa o céu em degradê
const existe = async (url) => { const c = new AbortController(); try { const r = await fetch(url, { signal: c.signal }); c.abort(); return r.ok; } catch { return false; } };
const FUNDO_URL = (await existe('/assets/fundo/paraiso-artificial.jpg')) ? '/assets/fundo/paraiso-artificial.jpg' : null;
const CHUVA_URL = (await existe('/assets/video/chuva-vidro.mp4')) ? '/assets/video/chuva-vidro.mp4' : null;
const CORES = { ...(escuro ? { piso: 0x8a6446, parede: 0xd8d2c6 } : { piso: 0xb5865c, parede: 0xe9e3d8 }), fundoUrl: FUNDO_URL, chuvaUrl: CHUVA_URL, animar: !semMovimento }; // cores = mesma cor dos segmentos de janela do kit
const escritorio = criarEscritorio(cena, CORES);
const torre = criarHudTorre({ maquete: escritorio.maquete, painel: $('#torre-hud') });
const multidao = criarMultidao(escritorio.grade);
let vagas = null;
escritorio.pronto.then(() => torre.ligarLuzes()); // a maquete acende os andares que existem de verdade
escritorio.pronto.then(() => {
  const P = escritorio.pontos, G = escritorio.grade;
  vagas = criarVagas({
    // copa: lugares no balcão (fazendo café) + uma roda de conversa no meio da copa
    copa: [...P.copa, ...roda(G, 9.6, -0.4, 4)],
    tv: P.tv, // só café (copa) e reuniões: ninguém mais sai da mesa para o lounge, a janela ou a biblioteca
    reuniao: [...P.reuniao, ...roda(G, -10, -6, 6, 1.45).map(({ roda: _r, ...l }) => l)], // cadeiras primeiro; quem sobra fica em pé
  });
});

// ------------------------------------------------------------ ciclo dia/noite pelo relógio real
const CEU_DIA = new THREE.Color(escuro ? 0x1b2333 : 0xdfe9f2), CEU_NOITE = new THREE.Color(0x070a14);
function aplicarHora(agora = new Date()) {
  const h = agora.getHours() + agora.getMinutes() / 60;
  const dia = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI)); // 0 à noite, 1 ao meio-dia
  cena.background = CEU_NOITE.clone().lerp(CEU_DIA, Math.min(1, dia * 1.6));
  escritorio.fachada?.aplicarHora(dia); // céu atrás do vidro
  const ang = ((h - 6) / 12) * Math.PI;
  sol.position.set(Math.cos(ang) * 16, 4 + Math.max(0, Math.sin(ang)) * 16, 10);
  sol.intensity = 0.35 + 2.0 * dia;
  sol.color.setHSL(0.09, 0.6, 0.62 + 0.3 * dia);
  // à noite o "teto" acende: luz ambiente mais forte e mais quente
  ceu.intensity = 0.45 + 0.9 * dia + 0.55 * (1 - dia);
  ceu.color.copy(LUZ_NOITE).lerp(LUZ_DIA, dia);
  return dia;
}
let fatorDia = aplicarHora();
setInterval(() => { fatorDia = aplicarHora(); }, 60_000);

// ------------------------------------------------------------ agentes
let estado = null;
const agentes = {};
const telas = {};
const ultimasLinhas = Object.fromEntries([...AGENTES, 'operador'].map((a) => [a, []]));
let base = null, offsetSentado = -0.4;

function rotuloPara(id, info) {
  const el = document.createElement('div');
  el.className = 'rotulo';
  el.style.setProperty('--cor', info.cor);
  el.dataset.agente = id; // a caixa (ui/caixa.js) põe o "?" em quem tem pergunta esperando
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', `Abrir ficha de ${info.nome}`);
  el.addEventListener('click', () => abrirFicha(id));
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrirFicha(id); } });
  return el;
}

function criarAgente(id, info) {
  const assento = escritorio.postos[id].assento;
  const p = base ? criarPersonagem(base, info.cor) : bonecoReserva(info.cor);
  const volta = cenaSalva?.ag?.[id]; // onde ele estava quando você saiu da Sala
  const inicio = volta || assento;
  p.grupo.position.set(inicio.x, 0, inicio.z);
  p.grupo.rotation.y = volta ? volta.rot : assento.rot;
  p.grupo.userData.id = id;
  cena.add(p.grupo);
  const el = rotuloPara(id, info);
  const r = new CSS2DObject(el);
  r.position.set(0, 2.15, 0);
  p.grupo.add(r);
  const a = {
    id, info, p, el, estado: 'na_mesa', destino: 'mesa', ponto: assento, caminho: null, sentado: false, alturaY: 0,
    ultimaAtividade: volta?.ultimaAtividade ?? Date.now(), pontoDePausa: volta?.pontoDePausa ?? sortearPonto(id), ultimaArea: volta?.ultimaArea ?? undefined, trocaPontoEm: 0, cafeBloqueadoAte: Date.now() + sortear(CAFE_PRIMEIRO_MS), cafeFimEm: null, ritmo: PERSONALIDADE[id]?.ritmo || 1,
    emCaminho: false,
  };
  // ritmo pessoal pequeno (0,9–1,1): ninguém "corre", mas cada um tem seu passo
  entrar(multidao, id, inicio.x, inicio.z, { ritmo: 0.9 + 0.2 * Math.min(1, Math.max(0, (a.ritmo - 0.9) / 0.3)) });
  if (volta) a.destino = null; // o primeiro quadro decide o destino certo e leva o agente de onde ele está (sem teletransporte)
  else sentar(a, false);
  agentes[id] = a;
}

// reserva se o GLB do personagem não carregar (sem internet): cápsula colorida, mesma lógica
function bonecoReserva(cor) {
  const grupo = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.9, 4, 12), new THREE.MeshStandardMaterial({ color: cor }));
  corpo.position.y = 0.95; corpo.castShadow = true;
  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0xe7c9a6 }));
  cabeca.position.y = 1.6;
  grupo.add(corpo, cabeca);
  return { grupo, mixer: null, tocar() {}, gesto() {}, ritmoPasso() {}, cabeca };
}

function sentar(a, digitando) {
  a.sentado = true;
  fixar(multidao, a.id, true, a.ponto?.x, a.ponto?.z); // sentado vira obstáculo fixo
  // o boneco vai exatamente para o assento (mesa de trabalho, cadeira da reunião ou sofá)
  if (a.ponto) { a.p.grupo.position.x = a.ponto.x; a.p.grupo.position.z = a.ponto.z; if (a.ponto.rot != null) a.p.grupo.rotation.y = a.ponto.rot; }
  a.alturaY = offsetSentado;
  a.p.tocar(digitando ? 'digitando' : 'sentado');
}
function levantar(a) { a.sentado = false; a.alturaY = 0; fixar(multidao, a.id, false); a.p.tocar('idle'); }

// escolhe o ponto exato para o destino (cada agente pega um lugar diferente no mesmo ambiente)
// escolhe o ponto exato com RESERVA (vagas.js): um agente por lugar, id estável — ninguém empilha
function pontoDoDestino(a) {
  if (a.destino === 'mesa' || !vagas) { liberarVaga(vagas || { lugares: new Map() }, a.id); return { ...escritorio.postos[a.id].assento, senta: true }; }
  const lugar = reservar(vagas, a.id, a.destino);
  if (lugar) return lugar;
  // área cheia: a utilidade escolhe outra com vaga; sem nenhuma, volta para a mesa
  const outra = escolherArea(a.id, ocupacaoPara(a), Math.random);
  const l2 = outra && reservar(vagas, a.id, outra);
  if (l2) { a.destino = outra; a.pontoDePausa = outra; return l2; }
  a.destino = 'mesa';
  return { ...escritorio.postos[a.id].assento, senta: true };
}
const ocupacaoPara = (a) => ({
  livres: (area) => livresEm(vagas, area).length,
  presentes: (area) => [...vagas.lugares.values()].filter((l) => l.area === area && l.dono && l.dono !== a.id).length,
  ultima: a.ultimaArea || null,
});

function irPara(a, ponto) {
  a.ponto = ponto;
  if (a.sentado) levantar(a);
  const m = multidao.agentes.get(a.id);
  // movimento reduzido: sem caminhada animada, ele aparece no lugar
  if (semMovimento) { fixar(multidao, a.id, false, ponto.x, ponto.z); a.emCaminho = false; chegar(a); return; }
  const caminho = buscarCaminho(escritorio.grade, [m.x, m.z], [ponto.x, ponto.z]) || [[ponto.x, ponto.z]];
  seguir(multidao, a.id, caminho);
  a.emCaminho = true;
  a.p.tocar('walk');
}

const sortear = ([a, b]) => a + Math.random() * (b - a);
const giroAlvo = new THREE.Quaternion(), eixoY = new THREE.Vector3(0, 1, 0);
let ultimaAtividadeEquipe = cenaSalva?.equipe ?? -Infinity; // última vez que QUALQUER agente estava trabalhando
function atualizarAgente(a, dt, agoraMs) {
  const info = estado?.agentes?.[a.id];
  const trabalhando = info?.status === 'trabalhando';
  if (trabalhando) a.ultimaAtividade = agoraMs;
  // a equipe inteira conta: se qualquer agente está trabalhando, os outros esperam na mesa em vez de passear
  if (Object.values(estado?.agentes || {}).some((x) => x.status === 'trabalhando')) ultimaAtividadeEquipe = agoraMs;
  const hoje = new Date(agoraMs), dia = diaDe(hoje);
  if (a.planoDia !== dia) { a.plano = planoDoDia(a.id, dia); a.planoDia = dia; }
  a.bloco = blocoAgora(a.plano, hoje);
  const dec = proximoEstado({
    trabalhando, pausadoGlobal: estado?.pausado, ultimaAtividade: a.ultimaAtividade, ultimaAtividadeEquipe,
    apresentarAte: a.apresentarAte, chamadoAteMs: a.chamadoAteMs, pontoDePausa: a.pontoDePausa, bloco: a.bloco, cafeBloqueadoAte: a.cafeBloqueadoAte,
  }, agoraMs);
  // o café é um passeio curto e raro: 1–2 min na copa e de volta à mesa, com 12–20 min até o próximo
  if (dec.estado === 'pausa') {
    if (!a.cafeFimEm) a.cafeFimEm = agoraMs + sortear(CAFE_DURACAO_MS);
    else if (agoraMs > a.cafeFimEm) { a.cafeFimEm = null; a.cafeBloqueadoAte = agoraMs + sortear(CAFE_INTERVALO_MS); dec.estado = 'na_mesa'; dec.destino = 'mesa'; }
  } else if (a.cafeFimEm) { a.cafeFimEm = null; a.cafeBloqueadoAte = agoraMs + sortear(CAFE_INTERVALO_MS); }
  // na pausa, de tempos em tempos troca de lugar (copa → janela → biblioteca), no ritmo do agente
  if (dec.estado === 'pausa' && agoraMs > a.trocaPontoEm && !a.emCaminho && vagas) {
    a.ultimaArea = a.destino !== 'mesa' ? a.destino : a.ultimaArea;
    a.pontoDePausa = escolherArea(a.id, ocupacaoPara(a)) || 'copa';
    a.trocaPontoEm = agoraMs + (TEMPO_NO_PONTO_MS[0] + Math.random() * (TEMPO_NO_PONTO_MS[1] - TEMPO_NO_PONTO_MS[0])) / a.ritmo;
    dec.destino = a.pontoDePausa;
  }
  const mudouDestino = dec.destino !== a.destino;
  a.estado = dec.estado;
  if (mudouDestino) { a.destino = dec.destino; irPara(a, pontoDoDestino(a)); }

  const g = a.p.grupo;
  const m = multidao.agentes.get(a.id);
  if (m && !a.sentado) { g.position.x = m.x; g.position.z = m.z; } // a posição vem da multidão (multidao.js)
  const v = m ? velocidade(m) : 0;
  if (a.emCaminho && m?.chegou) { a.emCaminho = false; chegar(a); }
  if (a.emCaminho || v > 0.12) {
    // vira para onde anda e o passo da animação acompanha a velocidade real
    if (v > 0.05) { giroAlvo.setFromAxisAngle(eixoY, Math.atan2(m.vx, m.vz)); g.quaternion.slerp(giroAlvo, Math.min(1, dt * 7)); }
    a.p.tocar(v > 0.08 ? 'walk' : 'idle');
    a.p.ritmoPasso(v);
  } else if (a.ponto) {
    giroAlvo.setFromAxisAngle(eixoY, a.ponto.rot);
    g.quaternion.slerp(giroAlvo, Math.min(1, dt * 5));
    if (a.sentado && a.destino === 'mesa') a.p.tocar(trabalhando ? 'digitando' : 'sentado');
  }
  g.position.y += (a.alturaY - g.position.y) * Math.min(1, dt * 6);
  a.p.mixer?.update(dt * (trabalhando ? 1.15 : 1));
  olhar(a, dt);
}

// Olhar: na roda, todos olham para quem está falando (e quem fala olha para o grupo); na reunião,
// todos olham para a Alva. A cada quadro mede para onde o ROSTO aponta depois da animação e gira só
// a diferença até o alvo (limitado a ~55° do corpo), no eixo vertical do mundo convertido para o
// osso (P⁻¹·R·P). Assim funciona em pé, sentado e com qualquer pose, sem presumir eixo do modelo.
const auxOlhar = new THREE.Quaternion(), auxPai = new THREE.Quaternion(), auxPaiInv = new THREE.Quaternion(), auxCab = new THREE.Quaternion();
const eixoMundoY = new THREE.Vector3(0, 1, 0), auxFrente = new THREE.Vector3(), auxPosCab = new THREE.Vector3();
const anguloY = (q) => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)); // giro em torno de Y
const normal = (x) => Math.atan2(Math.sin(x), Math.cos(x));
function olhar(a, dt) {
  const cabeca = a.p.cabeca, frente = a.p.frenteCabeca;
  if (!cabeca || !frente || !cabeca.parent) return;
  const g = a.p.grupo;
  cabeca.updateWorldMatrix(true, false);
  cabeca.getWorldQuaternion(auxCab);
  auxFrente.copy(frente).applyQuaternion(auxCab);
  const rostoAgora = Math.atan2(auxFrente.x, auxFrente.z); // para onde a animação deixou o rosto
  const corpo = anguloY(g.quaternion);
  // sem alvo: volta o rosto para a frente do corpo. Algumas poses (sentado) não animam a cabeça e o
  // giro acumularia; como o desejo é medido sobre o rosto REAL, isso também corrige o acúmulo.
  let desejo = normal(corpo - rostoAgora);
  if (Math.abs(desejo) < 0.08) desejo = 0; // não briga com o balanço natural da animação
  const alvo = a.olharPara && agentes[a.olharPara]?.p.grupo.position;
  if (alvo) {
    cabeca.getWorldPosition(auxPosCab);
    const paraAlvo = Math.atan2(alvo.x - auxPosCab.x, alvo.z - auxPosCab.z);
    const relCorpo = Math.max(-0.95, Math.min(0.95, normal(paraAlvo - corpo))); // não torce o pescoço além de ~55°
    desejo = normal(corpo + relCorpo - rostoAgora);
  }
  // a animação desta pose reescreveu a cabeça neste quadro? (andando/em pé: sim; sentado: não)
  const reescrita = !a.qCabeca || cabeca.quaternion.angleTo(a.qCabeca) > 1e-5;
  const ganho = Math.min(1, dt * 4);
  let giro;
  if (reescrita) {
    // pose nova a cada quadro: o giro é o total desejado, suavizado no tempo
    a.olharYaw = (a.olharYaw || 0) + (desejo - (a.olharYaw || 0)) * ganho;
    giro = a.olharYaw;
  } else {
    // a cabeça guarda o giro anterior: aplica só um passo proporcional (converge sem passar do ponto)
    giro = desejo * ganho;
    a.olharYaw = 0;
  }
  if (Math.abs(giro) >= 0.002) {
    cabeca.parent.getWorldQuaternion(auxPai);
    auxPaiInv.copy(auxPai).invert();
    auxOlhar.setFromAxisAngle(eixoMundoY, giro);
    cabeca.quaternion.premultiply(auxPaiInv.multiply(auxOlhar).multiply(auxPai)); // P⁻¹ · R(mundo) · P
  }
  (a.qCabeca ||= new THREE.Quaternion()).copy(cabeca.quaternion);
}

function chegar(a) {
  a.caminho = null;
  a.emCaminho = false;
  const ponto = a.ponto;
  const g = a.p.grupo;
  if (ponto.senta) {
    // senta encostado: recua um pouco do ponto para as coxas ficarem sobre o assento
    sentar(a, a.estado === 'trabalhando');
  } else a.p.tocar('idle');
  g.rotation.y = ponto.rot ?? g.rotation.y;
}

// conversas = rodas (F-formation, arXiv 1907.10384): quem chegou num lugar da mesma roda está no
// mesmo grupo, já virado para o centro pelo próprio lugar. Turno de fala ~2 s: um fala, os outros escutam.
function atualizarConversas() {
  for (const a of Object.values(agentes)) { a.conversando = false; a.olharPara = null; }
  const agora = Date.now();
  const falando = new Set();
  if (vagas) for (const membros of grupos(vagas, (id) => agentes[id] && !agentes[id].emCaminho && agentes[id].estado !== 'trabalhando')) {
    for (const id of membros) agentes[id].conversando = true;
    const fala = quemFala(membros, agora + membros.length * 700);
    falando.add(fala);
    // quem escuta olha para quem fala; quem fala olha para um ouvinte (troca a cada turno)
    for (const id of membros) agentes[id].olharPara = id === fala ? membros[(membros.indexOf(fala) + 1) % membros.length] : fala;
  }
  // reunião diária: quem está sentado à mesa olha para a Alva apresentando na TV
  const alva = agentes.alva;
  if (alva && alva.estado === 'apresentando' && !alva.emCaminho) {
    falando.add('alva');
    for (const a of Object.values(agentes)) if (a.estado === 'reuniao' && !a.emCaminho) a.olharPara = 'alva';
  }
  for (const a of Object.values(agentes)) {
    if (a.conversando) a.estado = 'conversando';
    const fala = falando.has(a.id);
    a.p.gesto('headShake', a.conversando && fala && a.id !== 'alva'); // quem fala mexe a cabeça
    a.p.gesto('agree', (a.conversando && !fala) || a.comemorarAte > Date.now()); // quem escuta concorda
  }
}

// ------------------------------------------------------------ telas e luminárias das mesas
function atualizarPostos(relogio) {
  for (const id of Object.keys(escritorio.postos)) {
    const posto = escritorio.postos[id];
    // a barra do topo da tela leva a cor do agente. A tela nasce uma vez; se os dados do agente ainda não tinham chegado,
    // ela ficava cinza para sempre, então a cor é conferida a cada volta e a tela é redesenhada quando muda
    const corDoAgente = id === 'operador' ? '#3b3b46' : estado?.agentes?.[id]?.cor || agentes[id]?.info.cor || '#555';
    if (!telas[id]) telas[id] = criarTela(corDoAgente);
    else if (telas[id].cor !== corDoAgente) { telas[id].cor = corDoAgente; telas[id].ultimo = ''; }
    // a tela do monitor só existe depois que o modelo carrega; o operador usa os monitores da Base do Mestre
    if (posto.tela && posto.tela.material !== telas[id].material) posto.tela.material = telas[id].material;
    let est, tarefa;
    if (id === 'operador') {
      const n = estado?.funil?.mensagem || 0;
      est = n ? 'trabalhando' : 'na_mesa';
      tarefa = n ? `${n} mensagem(ns) esperando sua aprovação` : 'Nada para aprovar';
    } else {
      const a = agentes[id], info = estado?.agentes?.[id];
      est = estado?.pausado ? 'desligado' : a?.estado === 'trabalhando' ? 'trabalhando' : a?.destino === 'mesa' ? 'na_mesa' : 'fora';
      tarefa = info?.tarefas?.map((t) => t.texto).join(' · ') || (info?.fila ? `${info.fila} na fila` : '');
    }
    desenharTela(telas[id], { nome: id === 'operador' ? 'Você' : estado?.agentes?.[id]?.nome || agentes[id]?.info.nome || id, estado: est, tarefa, linhas: ultimasLinhas[id] || [], relogio });
    // luminária: acesa trabalhando, suave esperando, apagada fora da mesa
    const alvoLuz = est === 'trabalhando' ? 2.4 : est === 'na_mesa' ? 0.9 : 0;
    if (posto.luz) posto.luz.intensity += (alvoLuz * (0.4 + 0.6 * (1 - fatorDia)) - posto.luz.intensity) * 0.08;
  }
}

function atualizarRotulos() {
  for (const a of Object.values(agentes)) {
    const info = estado?.agentes?.[a.id] || a.info;
    const txt = {
      trabalhando: info.tarefas?.map((t) => t.texto).join(' · ') || 'Trabalhando', na_mesa: info.fila ? `${info.fila} na fila` : 'Na mesa, aguardando',
      pausa: { copa: 'Tomando um café', janela: 'Olhando pela janela', biblioteca: 'Na biblioteca', lounge: 'No lounge' }[a.destino] || 'Em pausa',
      conversando: 'Conversando', apresentando: a.bloco?.atividade === 'reuniao' ? 'Conduz a reunião diária' : 'Apresentando o resumo', desligado: 'Pausado (na mesa)',
      rotina: a.bloco?.rotulo || 'Pausa', reuniao: 'Na reunião diária',
    }[a.estado] || '';
    // TOCOMAS: quem o controlador segurou mostra o motivo; a Alva mostra os leads que saíram da fila
    const ctrl = estado?.tocomas?.controlador || {};
    const espera = a.estado === 'trabalhando' ? null
      : a.id === 'maia' && ctrl.redigir?.escolhida === 'esperar' ? `Escrita em espera · ${ctrl.redigir.motivo}`
      : a.id === 'atlas' && ctrl.varrer?.escolhida === 'parar_varredura' ? `Varredura em espera · ${ctrl.varrer.motivo}` : null;
    const presos = estado?.tocomas?.presos?.length || 0;
    const final = espera || (a.id === 'alva' && presos && a.estado === 'na_mesa' ? `${presos} lead(s) fora da fila` : txt);
    const cls = a.estado === 'trabalhando' ? 'trabalhando' : a.estado === 'desligado' ? 'pausado' : espera ? 'espera' : '';
    const html = `<div class="cartao"><strong><i></i>${esc(info.nome)}</strong><small>${esc(info.papel)}</small><div class="tarefa">${esc(final)}</div></div>`;
    if (a.el.__html !== html) { a.el.innerHTML = html; a.el.__html = html; }
    a.el.className = `rotulo ${cls}`;
  }
  separarRotulos(Object.values(agentes).map((a) => a.el)); // um não cobre o texto do outro (Atlas/Nova/Maia/Leo ficavam empilhados)
  window.__caixa?.marcar?.(); // "?" em quem tem pergunta esperando (o rótulo só entra na página no primeiro quadro desenhado: remarca a cada rodada)
}

// ------------------------------------------------------------ estado da API
async function carregar() {
  estado = await api('/api/estado');
  if (!Object.keys(agentes).length) for (const id of AGENTES) criarAgente(id, estado.agentes[id]);
  // agentes criados no Configurador: mesa na segunda fileira; a última conversa conta como atividade
  for (const c of estado.agentes_custom || []) {
    if (!agentes[c.id] && escritorio.adicionarPosto(c.id)) {
      ultimasLinhas[c.id] = [];
      criarAgente(c.id, { nome: c.nome, papel: c.papel, funcao: c.funcao || 'Criado no Configurador', cor: c.cor });
      agentes[c.id].custom = true;
    }
    if (agentes[c.id]) agentes[c.id].ultimaAtividade = Math.max(agentes[c.id].ultimaAtividade, Date.parse(c.ultima_atividade) || 0);
  }
  atualizarShell(estado);
  desenharPainelLed(escritorio.painel, estado);
  const s = estado.saude;
  const item = (cls, txt) => `<span class="estado-linha"><span class="ponto ${cls}"></span>${esc(txt)}</span>`;
  $('#chips').innerHTML = [
    item(s.ollama.ok ? 'ok' : 'erro', s.ollama.ok ? 'Ollama ligado' : 'Ollama desligado'),
    item(s.openwa.ok ? 'ok' : 'alerta', s.openwa.ok ? 'WhatsApp conectado' : s.openwa.configurado ? `WhatsApp ${s.openwa.status || 'desconectado'}` : 'WhatsApp não configurado'),
    item(estado.envio.enviados_hoje < estado.envio.limite ? 'ok' : 'alerta', `${estado.envio.enviados_hoje} de ${estado.envio.limite} envios hoje`),
  ].join('');
  $('#btn-pausa').textContent = estado.pausado ? 'Retomar agentes' : 'Pausar agentes';
  if (fichaAberta) abrirFicha(fichaAberta, false);
}

// ------------------------------------------------------------ envelopes = handoffs reais
const ROTAS = {
  'atlas:varredura_fim': ['porta', 'atlas'], 'atlas:auditoria': ['atlas', 'nova'], 'nova:decisao': ['nova', 'maia'],
  'maia:mensagem': ['maia', 'operador'], 'leo:aprovado': ['operador', 'leo'], 'leo:enviado': ['leo', 'porta'],
  'leo:resposta': ['porta', 'leo'], 'leo:opt_out': ['porta', 'leo'], 'nova:aprendizado': ['operador', 'nova'],
  'alva:briefing': ['alva', 'operador'], 'alva:varredura_agendada': ['alva', 'atlas'],
};
const voando = [];
function posDe(id) {
  if (id === 'porta') return escritorio.porta.clone();
  if (agentes[id]) return agentes[id].p.grupo.position.clone().add(new THREE.Vector3(0, 1.3, 0));
  const m = escritorio.postos[id]?.mesa;
  return m ? m.clone().add(new THREE.Vector3(0, 1.1, 0)) : null;
}
function voar(de, para, cor) {
  const a = posDe(de), b = posDe(para);
  if (!a || !b) return;
  const env = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.24), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(cor), emissiveIntensity: 0.6 }));
  env.castShadow = true;
  cena.add(env);
  // rastro do handoff: a linha acompanha o envelope e some devagar depois que ele chega
  const pts = Array.from({ length: ARCO_N + 1 }, (_, i) => arco(a, b, i / ARCO_N));
  const linha = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: new THREE.Color(cor), transparent: true, opacity: 0.85, depthWrite: false }));
  linha.geometry.setDrawRange(0, 0);
  cena.add(linha);
  voando.push({ env, linha, a, b, t: semMovimento ? 0.999 : 0, dur: 1.4, apagar: 0 });
  som.envelope();
}
const ARCO_N = 32;
function arco(a, b, t) { const p = a.clone().lerp(b, t); p.y += Math.sin(Math.PI * t) * 2.0; return p; }
function animarEnvelopes(dt) {
  for (let i = voando.length - 1; i >= 0; i--) {
    const v = voando[i];
    if (v.env) {
      v.t = Math.min(1, v.t + dt / v.dur);
      v.env.position.copy(arco(v.a, v.b, v.t));
      v.env.rotation.y += dt * 5;
      v.linha.geometry.setDrawRange(0, Math.ceil(v.t * ARCO_N) + 1);
      if (v.t >= 1) { cena.remove(v.env); v.env.geometry.dispose(); v.env.material.dispose(); v.env = null; }
      continue;
    }
    v.apagar += dt / 1.6;
    v.linha.material.opacity = 0.85 * (1 - v.apagar);
    if (v.apagar >= 1) { cena.remove(v.linha); v.linha.geometry.dispose(); v.linha.material.dispose(); voando.splice(i, 1); }
  }
}

function aoEvento(e, historico = false) {
  const ag = agentes[e.agente];
  if (ag) ag.ultimaAtividade = Date.now();
  if (ultimasLinhas[e.agente]) { ultimasLinhas[e.agente].unshift(e.msg); ultimasLinhas[e.agente].length = Math.min(6, ultimasLinhas[e.agente].length); }
  // o telão passa o último evento no letreiro (o histórico só define o primeiro texto)
  if (!historico || !escritorio.painel.temEvento) { letreiroLed(escritorio.painel, `${estado?.agentes?.[e.agente]?.nome || e.agente}: ${e.msg}`); escritorio.painel.temEvento = true; }
  if (!historico) {
    const rota = ROTAS[`${e.agente}:${e.tipo}`];
    if (rota && !document.hidden) voar(rota[0], rota[1], estado?.agentes?.[e.agente]?.cor || '#888');
    if (e.agente === 'alva' && e.tipo === 'briefing' && agentes.alva) agentes.alva.apresentarAte = Date.now() + APRESENTACAO_MS;
    if (e.tipo === 'resposta') comemorar('leo'); // um lead respondeu: o Leo comemora
    // você deu um comando: todos voltam para as mesas, prontos (especificação do escritório vivo)
    if (e.tipo === 'comando') for (const a of Object.values(agentes)) a.chamadoAteMs = Date.now() + 60_000;
  }
  const li = document.createElement('li');
  li.style.setProperty('--cor', estado?.agentes?.[e.agente]?.cor || 'var(--tinta-3)');
  li.innerHTML = `<b>${esc(estado?.agentes?.[e.agente]?.nome || e.agente)}</b>${esc(e.msg)}`;
  $('#trilha').prepend(li);
  while ($('#trilha').children.length > 3) $('#trilha').lastElementChild.remove();
}

// ------------------------------------------------------------ som (opcional, gerado, sem arquivos)
const som = (() => {
  let ctx = null, ligado = false, proximo = 0;
  const clique = (vol) => {
    const n = ctx.createBufferSource(), buf = ctx.createBuffer(1, 600, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 90);
    n.buffer = buf;
    const g = ctx.createGain(); g.gain.value = vol;
    const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800 + Math.random() * 1500;
    n.connect(f).connect(g).connect(ctx.destination); n.start();
  };
  return {
    alternar() {
      ligado = !ligado;
      if (ligado && !ctx) ctx = new AudioContext();
      ctx?.[ligado ? 'resume' : 'suspend']();
      return ligado;
    },
    digitacao(nTrabalhando, agora) {
      if (!ligado || !nTrabalhando || agora < proximo) return;
      clique(0.05 + Math.random() * 0.04);
      proximo = agora + (60 + Math.random() * 140) / nTrabalhando;
    },
    envelope() {
      if (!ligado) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(520, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
      g.gain.setValueAtTime(0.06, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
      o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.3);
    },
  };
})();
// ocultar textos: esconde os nomes sobre os agentes e a lista de eventos, para ver só o ambiente (lembra a escolha neste navegador)
const CHAVE_TEXTOS = 'prospector.sala.sem-textos';
function pintarTextos(oculto) {
  document.documentElement.dataset.semTextos = oculto ? '1' : '';
  const b = $('#btn-textos');
  b.textContent = oculto ? 'Mostrar textos' : 'Ocultar textos';
  b.setAttribute('aria-pressed', String(oculto));
}
let textosOcultos = false;
try { textosOcultos = localStorage.getItem(CHAVE_TEXTOS) === '1'; } catch { /* sem armazenamento: vale só nesta visita */ }
pintarTextos(textosOcultos);
$('#btn-textos').addEventListener('click', () => {
  textosOcultos = !textosOcultos;
  pintarTextos(textosOcultos);
  try { localStorage.setItem(CHAVE_TEXTOS, textosOcultos ? '1' : '0'); } catch { /* ok */ }
});

const pintarSom = (on) => { const b = $('#btn-som'); b.textContent = on ? 'Som ligado' : 'Som desligado'; b.setAttribute('aria-pressed', String(on)); };
$('#btn-som').addEventListener('click', () => pintarSom(som.alternar()));
if (modoCalmo()) { const b = $('#btn-som'); b.disabled = true; b.textContent = 'Som desligado (modo calmo)'; b.title = 'O modo calmo mantém o som da sala desligado. Mude em Conforto.'; }

// ------------------------------------------------------------ ficha do agente
let fichaAberta = null;
async function abrirFicha(id, rolar = true) {
  fichaAberta = id;
  const info = id === 'operador' ? { nome: 'Você', papel: 'Operador', funcao: 'Aprova mensagens e ensina os agentes', cor: '#b7ff00' } : estado.agentes[id] || agentes[id]?.info;
  const { eventos } = await api('/api/eventos');
  const meus = eventos.filter((e) => (id === 'operador' ? ['aprovado', 'descartado', 'aprendizado'].includes(e.tipo) : e.agente === id)).slice(0, 8);
  let extra = '';
  if (id === 'nova' || id === 'operador') {
    const { cabecas } = await api('/api/aprendizado');
    const max = Math.max(0.001, ...Object.values(cabecas).flatMap((c) => c.pesos.map((w) => Math.abs(w.peso))));
    const bloco = (titulo, c) => `<section class="vidro"><h3>${esc(titulo)}</h3>
      <p class="resumo">${c.exemplos} exemplo(s), ${c.positivos} positivo(s) · peso na prioridade: ${Math.round(c.alfa * 100)}%</p>
      ${c.pesos.length ? `<div class="pesos">${c.pesos.map((w) => {
        const largura = (Math.abs(w.peso) / max) * 50;
        const estilo = w.peso >= 0 ? `left:50%;width:${largura}%;background:var(--ok)` : `right:50%;width:${largura}%;background:var(--perigo)`;
        return `<div class="peso"><span>${esc(w.nome)}</span><span class="eixo"><i style="${estilo}"></i></span><b>${w.peso > 0 ? '+' : ''}${esc(w.peso)}</b></div>`;
      }).join('')}</div>` : '<p>Sem pesos ainda: aprove ou descarte leads no painel para ensinar.</p>'}</section>`;
    extra = bloco('Aprendeu o seu gosto (aprovação)', cabecas.aprovacao) + bloco('Aprendeu quem responde', cabecas.resposta);
  }
  const a = agentes[id];
  $('#ficha').style.setProperty('--cor', info.cor || '#888');
  $('#ficha-conteudo').innerHTML = `
    <div class="cabeca"><div class="avatar" aria-hidden="true">${esc(String(info.nome || '?').charAt(0).toUpperCase())}</div><div><h2>${esc(info.nome)}</h2><p class="papel">${esc(info.papel)}</p></div></div>
    <p class="funcao">${esc(info.funcao)}</p>
    ${a ? `<span class="estado"><i></i>${esc(a.el.querySelector('.tarefa')?.textContent || a.estado)}</span>` : ''}
    ${a?.plano ? `<section class="vidro"><h3>Agenda de hoje</h3><ol class="agenda">${a.plano.map((b) => `<li class="${a.bloco === b ? 'agora' : ''}"><time>${esc(b.das)}–${esc(b.ate)}</time><span>${esc(b.rotulo)}</span></li>`).join('')}</ol>
      <p class="nota-agenda">Trabalho real passa na frente do plano: se chegar um lead, ${esc(info.nome)} volta para a mesa.</p></section>` : ''}
    ${id === 'operador' && estado.funil.mensagem ? `<a class="btn primario" href="/">Abrir ${estado.funil.mensagem} mensagem(ns) para aprovar</a>` : ''}
    ${extra}
    ${id === 'operador' ? '' : `<section class="vidro cerebro"><h3>Cérebro</h3><canvas id="cerebro" width="320" height="240" role="img" aria-label="Grafo do que o agente fez de verdade"></canvas><p class="nota-agenda" id="cerebro-legenda">Lendo a atividade real…</p></section>`}
    <section class="vidro"><h3>Últimos eventos</h3><ol class="feed">${meus.map((e) => `<li><time>${esc(hora(e.ts))}</time><span>${esc(e.msg)}</span></li>`).join('') || '<li><span>Nada ainda.</span></li>'}</ol></section>`;
  $('#ficha').hidden = false;
  if (id !== 'operador') ligarCerebro(id); else pararCerebro();
  if (rolar) $('#ficha').scrollTop = 0;
  if (a && rolar) controles.target.lerp(a.p.grupo.position.clone().setY(0.8), 0.6);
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
  const hit = raio.intersectObjects([...Object.values(agentes).map((a) => a.p.grupo), escritorio.maquete], true)[0];
  if (hit && torre.ehMaquete(hit.object)) { abrirTorre(); return; }
  let o = hit?.object;
  while (o && !o.userData.id) o = o.parent;
  if (o) abrirFicha(o.userData.id);
});
// a Torre: botão do topo ou clique na maquete da mesa de reunião (a ficha do agente fecha para não sobrepor)
function abrirTorre() { fichaAberta = null; $('#ficha').hidden = true; torre.abrir(); $('#btn-torre').setAttribute('aria-expanded', 'true'); }
$('#btn-torre').addEventListener('click', () => { if (torre.aberto()) { torre.fechar(); $('#btn-torre').setAttribute('aria-expanded', 'false'); } else abrirTorre(); });
$('#btn-pausa').addEventListener('click', async () => { await api(estado.pausado ? '/api/agentes/retomar' : '/api/agentes/pausar', {}); carregar(); });

// ------------------------------------------------------------ câmera e laço
let cameraMexida = false;
let voo = null; // transição de câmera em andamento (vistas)
controles.addEventListener('start', () => { cameraMexida = true; voo = null; marcarVista(null); });
if (cenaSalva?.cam) { camera.position.fromArray(cenaSalva.cam.p); controles.target.fromArray(cenaSalva.cam.t); cameraMexida = true; } // a vista que você tinha escolhido

function gravarCena() {
  const ag = {};
  for (const a of Object.values(agentes)) {
    const m = multidao.agentes.get(a.id);
    if (m) ag[a.id] = { x: +m.x.toFixed(2), z: +m.z.toFixed(2), rot: a.p.grupo.rotation.y, pontoDePausa: a.pontoDePausa, ultimaArea: a.ultimaArea ?? null, ultimaAtividade: a.ultimaAtividade };
  }
  if (!Object.keys(ag).length) return; // cena ainda não montada: não sobrescreve o retrato bom com um vazio
  salvarCena(armazem, { ag, equipe: Number.isFinite(ultimaAtividadeEquipe) ? ultimaAtividadeEquipe : null, cam: { mexida: cameraMexida, p: camera.position.toArray(), t: controles.target.toArray() } });
}
setInterval(gravarCena, 4000);
addEventListener('pagehide', gravarCena);
document.addEventListener('visibilitychange', () => { if (document.hidden) gravarCena(); });

// visão geral: a sala inteira cabe na tela (de lado quando o celular está em pé)
function vistaGeral() {
  const retrato = camera.aspect < 0.8;
  const distancia = retrato ? 24 * Math.min(1.5, 0.8 / camera.aspect) : 24 * Math.min(2.8, Math.max(1, 1.55 / camera.aspect));
  const alvoV = new THREE.Vector3(0, 0.6, -0.5);
  return { alvo: alvoV, pos: alvoV.clone().addScaledVector(retrato ? DIRECAO_RETRATO : DIRECAO_CAMERA, distancia), distancia };
}
function ajustarTamanho() {
  const { clientWidth: w, clientHeight: h } = alvo;
  if (!w || !h) return;
  renderer.setSize(w, h); rotulos.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  escritorio.fachada?.ajustarAspecto(camera.aspect); // a foto de fundo acompanha o formato da tela
  const g = vistaGeral();
  controles.maxDistance = Math.max(42, g.distancia + 6);
  if (!cameraMexida && !voo) { controles.target.copy(g.alvo); camera.position.copy(g.pos); }
}
new ResizeObserver(ajustarTamanho).observe(alvo);

// pontos de vista: alvo da câmera, direção de onde ela olha e distância (mais longe com o celular em pé)
const VISTAS = {
  geral: { rotulo: 'Visão geral' },
  // largura: quantos metros da área precisam caber na tela (com o celular em pé, a câmera se afasta o necessário)
  mesas: { rotulo: 'Mesas', alvo: [0, 0.8, -4.4], dir: [0, 1.05, 1.1], dist: 10, largura: 11 },
  reuniao: { rotulo: 'Reunião', alvo: [-10, 0.6, -6], dir: [0.7, 1.0, 0.9], dist: 7, largura: 5 },
  lounge: { rotulo: 'Lounge', alvo: [-1, 0.5, 5.4], dir: [0.3, 1.0, 0.95], dist: 8, largura: 6 },
  copa: { rotulo: 'Copa', alvo: [10, 0.8, 1], dir: [-1, 0.9, 0.35], dist: 7, largura: 6 },
  espera: { rotulo: 'Espera', alvo: [10, 0.5, -6], dir: [-0.6, 1.0, 0.9], dist: 7, largura: 5 },
  alva: { rotulo: 'Mesa da Alva', alvo: [9.4, 0.8, 6.6], dir: [-1, 0.95, -0.25], dist: 6, largura: 3.5 },
  tv: { rotulo: 'TV', alvo: [-10, 1.35, -8.4], dir: [0, 0.18, 1], dist: 3, largura: 2.4 },
};
function destinoDa(nome) {
  if (nome === 'geral') return vistaGeral();
  const v = VISTAS[nome];
  const alvoV = new THREE.Vector3(...v.alvo);
  const meioHfov = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
  const dist = Math.max(v.dist, (v.largura / 2) / Math.tan(meioHfov) * 1.08);
  return { alvo: alvoV, pos: alvoV.clone().addScaledVector(new THREE.Vector3(...v.dir).normalize(), dist) };
}
function irParaVista(nome) {
  const d = destinoDa(nome);
  voo = { deAlvo: controles.target.clone(), dePos: camera.position.clone(), paraAlvo: d.alvo, paraPos: d.pos, t: semMovimento ? 1 : 0 };
  cameraMexida = nome !== 'geral';
  marcarVista(nome);
}
function marcarVista(nome) {
  for (const b of document.querySelectorAll('#vistas [data-vista]')) b.setAttribute('aria-pressed', String(b.dataset.vista === nome));
}
function animarVoo(dt) {
  if (!voo) return;
  voo.t = Math.min(1, voo.t + dt / 0.9);
  const e = 1 - (1 - voo.t) ** 3; // sai rápido, chega devagar
  camera.position.lerpVectors(voo.dePos, voo.paraPos, e);
  controles.target.lerpVectors(voo.deAlvo, voo.paraAlvo, e);
  if (voo.t >= 1) voo = null;
}
$('#vistas').innerHTML = Object.entries(VISTAS).map(([k, v]) => `<button class="btn" data-vista="${k}" aria-pressed="${k === 'geral'}">${esc(v.rotulo)}</button>`).join('');
$('#vistas').addEventListener('click', (ev) => { const b = ev.target.closest('[data-vista]'); if (b) irParaVista(b.dataset.vista); });

// ------------------------------------------------------------ confete (um lead respondeu)
const CONFETE_N = 90;
const confete = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 0.11), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), CONFETE_N);
confete.frustumCulled = false;
const CORES_CONFETE = ['#16a34a', '#7c3aed', '#f59f00', '#0e9fb8', '#d9468f', '#ffffff'].map((c) => new THREE.Color(c));
for (let i = 0; i < CONFETE_N; i++) confete.setColorAt(i, CORES_CONFETE[i % CORES_CONFETE.length]); // define a variante do shader já na carga
confete.count = 0;
cena.add(confete);
const particulas = [];
const auxConfete = new THREE.Object3D();
function comemorar(id) {
  const a = agentes[id];
  if (!a || semMovimento) return;
  a.comemorarAte = Date.now() + 2600;
  const o = a.p.grupo.position;
  particulas.length = 0;
  for (let i = 0; i < CONFETE_N; i++) {
    const ang = Math.random() * Math.PI * 2, forca = 1.2 + Math.random() * 1.6;
    particulas.push({ p: new THREE.Vector3(o.x, 2.0, o.z), v: new THREE.Vector3(Math.cos(ang) * forca, 3 + Math.random() * 2.5, Math.sin(ang) * forca),
      r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), giro: (Math.random() - 0.5) * 14, vida: 2.2 + Math.random() * 0.8 });
  }
  confete.count = CONFETE_N;
}
function animarConfete(dt) {
  if (!particulas.length) return;
  let vivas = 0;
  particulas.forEach((q, i) => {
    q.vida -= dt;
    if (q.vida > 0 && q.p.y > 0.02) {
      vivas++;
      q.v.y -= 6.5 * dt; q.v.multiplyScalar(1 - 1.2 * dt); // gravidade + arrasto do ar
      q.p.addScaledVector(q.v, dt);
      q.r.x += q.giro * dt; q.r.z += q.giro * 0.6 * dt;
    }
    auxConfete.position.copy(q.p); auxConfete.rotation.copy(q.r);
    auxConfete.scale.setScalar(q.vida > 0 ? 1 : 0);
    auxConfete.updateMatrix();
    confete.setMatrixAt(i, auxConfete.matrix);
  });
  confete.instanceMatrix.needsUpdate = true;
  if (!vivas) { particulas.length = 0; confete.count = 0; }
}

// ------------------------------------------------------------ qualidade automática
// celular ou PC sem GPU folgada: se ficar abaixo de ~38 fps, reduz a resolução (sem mexer em sombra,
// que obrigaria recompilar todos os shaders e travaria a sala de novo)
const NIVEIS_DPR = [Math.min(devicePixelRatio, 1.5), 1, 0.75];
let nivelQualidade = 0, quadros = 0, inicioMedida = 0, medirDesde = Infinity;
function medirQualidade(agoraMs) {
  if (agoraMs < medirDesde) return;
  quadros++;
  if (!inicioMedida) { inicioMedida = agoraMs; quadros = 0; return; }
  if (agoraMs - inicioMedida < 2500) return;
  const fps = (quadros * 1000) / (agoraMs - inicioMedida);
  inicioMedida = agoraMs; quadros = 0;
  if (fps < 38 && nivelQualidade < NIVEIS_DPR.length - 1) {
    nivelQualidade++;
    renderer.setPixelRatio(NIVEIS_DPR[nivelQualidade]);
    ajustarTamanho();
    console.info(`qualidade automática: ${Math.round(fps)} fps → resolução ${NIVEIS_DPR[nivelQualidade]}x`);
  }
}

const relogio = new THREE.Clock();
let ultimoConversa = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(relogio.getDelta(), 0.1), t = relogio.elapsedTime, agora = Date.now();
  passo(multidao, dt); // todos se movem juntos: desvio e contato resolvidos de uma vez
  for (const a of Object.values(agentes)) atualizarAgente(a, dt, agora);
  if (t - ultimoConversa > 0.5) { atualizarConversas(); atualizarRotulos(); ultimoConversa = t; }
  atualizarPostos(t);
  som.digitacao(Object.values(agentes).filter((a) => a.estado === 'trabalhando' && a.sentado).length, performance.now());
  animarEnvelopes(dt);
  animarConfete(dt);
  animarVoo(dt);
  medirQualidade(performance.now());
  escritorio.atualizar?.(semMovimento ? 0 : dt, t);
  const robo = escritorio.robo?.();
  if (robo) { if (!multidao.agentes.has('robo')) entrar(multidao, 'robo', robo.x, robo.z); fixar(multidao, 'robo', true, robo.x, robo.z); }
  animarPainelLed(escritorio.painel, dt, t, semMovimento);
  andarComTeclado(dt);
  controles.update();
  prenderNaSala();
  renderer.render(cena, camera);
  rotulos.render(cena, camera);
});

// ------------------------------------------------------------ TV ao vivo (sala de reunião)
const painelTv = $('#tv-painel');
const tv = montarTV({ grupos: escritorio.tvs, aoMudar: desenharTv });
diagnosticoTVs([tv]); // só com ?diag na URL
function desenharTv(s = tv.estado()) {
  $('#btn-tv').textContent = s.ligada ? 'TV ligada' : 'TV';
  $('#btn-tv').classList.toggle('ativo', s.ligada);
  painelTv.innerHTML = `<header><strong>TV ao vivo</strong><span class="tv-canal">${esc(s.canal.nome)}</span></header>
    <p class="tv-status ${s.erro ? 'erro' : s.ligada ? 'ok' : ''}" aria-live="polite">${s.carregando ? 'Sintonizando…' : s.erro ? esc(s.erro) : s.ligada ? `No ar${s.som ? ' · com som' : ' · sem som'}` : 'Desligada: não baixa nada até você ligar.'}</p>
    <div class="tv-botoes"><button class="btn ${s.ligada ? '' : 'primario'}" data-tv="${s.ligada ? 'desligar' : 'ligar'}">${s.ligada ? 'Desligar' : 'Ligar'}</button>
      <button class="btn" data-tv="som" ${s.ligada ? '' : 'disabled'}>${s.som ? 'Tirar o som' : 'Ligar o som'}</button><button class="btn" data-tv="ver">Ver a TV</button></div>
    <form class="tv-trocar" data-tv-form><label class="sr" for="tv-link">Link de canal da Famelack</label><input id="tv-link" placeholder="Cole um link famelack.com/tv/…" autocomplete="off"><button class="btn">Trocar</button></form>
    <p class="tv-nota">Sinal público da emissora (o mesmo da <a href="${esc(s.canal.pagina)}" target="_blank" rel="noopener noreferrer">Famelack</a>). Pausa sozinha quando você sai da aba.</p>`;
}
$('#btn-tv').addEventListener('click', (ev) => {
  painelTv.hidden = !painelTv.hidden;
  ev.currentTarget.setAttribute('aria-expanded', String(!painelTv.hidden));
  if (!painelTv.hidden) desenharTv();
});
painelTv.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-tv]');
  if (!b) return;
  if (b.dataset.tv === 'ligar') { irParaVista('tv'); await tv.ligar(); }
  else if (b.dataset.tv === 'desligar') tv.desligar();
  else if (b.dataset.tv === 'som') tv.som();
  else if (b.dataset.tv === 'ver') irParaVista('tv');
});
painelTv.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const link = painelTv.querySelector('#tv-link').value.trim();
  if (!link) return;
  const st = painelTv.querySelector('.tv-status');
  st.textContent = 'Procurando o canal…'; st.className = 'tv-status';
  try { const c = await tv.trocar(link); desenharTv(); painelTv.querySelector('.tv-status').textContent = `Canal: ${c.nome}${c.geoBloqueado ? ' (pode ter bloqueio por região)' : ''}`; }
  catch (e) { st.textContent = e.message; st.className = 'tv-status erro'; }
});

// ------------------------------------------------------------ início
montarShell('sala', { fundoNeural: false }); // a cena 3D já é o fundo
window.__sala = { THREE, cena, camera, controles, agentes, escritorio, renderer, comemorar, irParaVista, voar, tv, multidao, get vagas() { return vagas; } }; // inspeção pelo console do navegador
const carregando = $('#carregando');
// elevador (ui/elevador.js): as MESMAS mensagens de carregamento aparecem na tela parada; links para outros andares vão de elevador
const elevador = abrirElevador({ aqui: '11' });
ligarLinks();
const avisar = (t, f) => { carregando.textContent = t; elevador.etapa(t.replace(/….*$/, ''), f); };
try {
  base = await carregarBase((f) => { avisar(`Carregando personagens… ${Math.min(100, Math.round(f * 100))}%`, Math.min(1, f)); /* o total pode vir do tamanho comprimido */ });
  // altura do quadril em pé → quanto descer o corpo para sentar no assento (0,56 m)
  const teste = criarPersonagem(base, '#888');
  teste.grupo.updateMatrixWorld(true);
  let quadril = null;
  teste.raiz.traverse((o) => { if (!quadril && o.isBone && /Hips$/.test(o.name)) quadril = o; });
  if (quadril) offsetSentado = 0.56 - quadril.getWorldPosition(new THREE.Vector3()).y;
} catch (e) {
  console.warn('personagem GLB não carregou, usando boneco reserva:', e.message);
  base = null;
}
avisar('Montando o escritório…');
await escritorio.pronto;
// compila todos os shaders antes de mostrar (em paralelo no driver, sem travar a página);
// sem isso a cena aparece aos pedaços e congela compilando no primeiro desenho
avisar('Preparando os gráficos…');
try { await renderer.compileAsync(cena, camera); } catch (e) { console.warn('pré-compilação falhou, segue assim mesmo:', e.message); }
alvo.classList.add('pronta');
medirDesde = performance.now() + 3000; // a primeira medição espera a sala assentar
carregando.hidden = true;
elevador.pronto();
await carregar();
const { eventos } = await api('/api/eventos');
eventos.slice(0, 3).reverse().forEach((e) => aoEvento(e, true));
const fonte = new EventSource('/api/stream');
fonte.onmessage = (m) => { aoEvento(JSON.parse(m.data)); clearTimeout(window.__recarga); window.__recarga = setTimeout(carregar, 400); };
setInterval(() => carregar().catch(() => {}), 3000);
