// Monta a sala 3D de QUALQUER andar com agentes a partir do que o servidor já sabe dele (/api/torre → andares/<id>/andar.json e o
// runtime): gerente na estação da cabeceira, um agente por estação (a planta tem 5; a partir do 6º entra mais uma mesa), ficha do
// agente, clique na maquete da Torre, vida (café, reunião das 9 h), fila de produtos na parede da sala de reunião e as mesmas
// vistas e botões do Paraíso. Mesma planta e MESMAS paredes do Paraíso (a cor da parede nunca muda entre andares); o que o andar
// escolhe é o tema: piso, tapetes e luz. Andar novo = uma página pequena que chama esta função (andar7.js é o exemplo).
// Conforto (docs/ACESSIBILIDADE.md): nada se move, pisca ou toca sozinho; com movimento reduzido ou modo calmo ninguém sai da mesa.
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { criarEscritorio } from './cena.js';
import { criarHudTorre } from './torre-hud.js';
import { carregarBase, criarPersonagem } from './personagens.js';
import { movimentoReduzido } from '../ui/conforto.js';
import { montarShell } from '../ui/shell.js';
import { abrirElevador, ligarLinks } from '../ui/elevador.js';
import { ligarBotaoTorre, ligarCliques, montarFicha } from './ficha-andar.js';
import { criarVida, textoDoEstado } from './vida.js';
import { separarRotulos } from './rotulos.js';
import { ligarEquipe, montarFerramentas } from './painel-andar.js';
import { ehTapete, estacaoDoAgente, pegadaDeTapete } from '../andar-tema.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATUS = { ocioso: 'aguardando a próxima tarefa', trabalhando: 'trabalhando', bloqueado: 'bloqueado', falhou: 'falhou', sem_sinal: 'sem sinal (ciclo parou no meio)', 'em construção': 'em construção' };
const ROTULO_PRODUTO = { aprovado_victor: 'aprovado por você', recusado_victor: 'recusado por você', pronto_para_victor: 'pronto para você', barrado_qualidade: 'barrado pelo QA', processo_invalido: 'processo inválido', integracao_barrada: 'integração barrada', parado: 'parado' };

// tema: { piso: { cor, junta, rugosidade, veios: [escuro, claro] }, tapete: 0xRRGGBB, fundo: 0xRRGGBB, ceu: [céu, chão], sol: 0xRRGGBB, horaFachada,
//         opcionais: luz: { hemi: [céu, chão, intensidade], sol: [cor, intensidade, [x, y, z]] }, hdr: { url, intensidade }, exposicao,
//         pisoMaterial: (THREE) => material, fachadaAnimada, parede (EXCEÇÃO histórica do andar 10: os outros andares usam as paredes do Paraíso) }
// extras: async ({ THREE, cena, escritorio, elevador, quadro }) => ({ vistas }) — o que é só deste andar (props, murais, trilhas no chão)
export async function montarAndar({ id, numero, tema, extras = null }) {
  const calmo = movimentoReduzido();
  const elevador = abrirElevador({ aqui: String(numero) });
  elevador.etapa('Montando a planta do andar');
  ligarLinks();

  // o servidor diz quem trabalha neste andar e em que estado (andar.json + estado do runtime)
  const lerAndar = async () => (await (await fetch('/api/torre')).json()).andares.find((a) => a.id === id);
  let andarVivo = null;
  try { andarVivo = await lerAndar(); } catch { /* sem servidor: sala vazia, dito na linha de status */ }
  const todos = () => (andarVivo ? [andarVivo.gerente, ...andarVivo.agentes].filter((a) => a?.id) : []);
  const rotuloStatus = (e) => `${STATUS[e.status] || e.status}${e.status === 'trabalhando' && e.tarefa ? `: ${e.tarefa}` : ''}`;

  // menu em barra de vidro sobre a cena (em vez da faixa preta do topo) + o botão "Ativar equipe" e o menu de ferramentas, ligados ao servidor
  document.querySelector('.principal.sala')?.classList.add('flutuante');
  document.documentElement.dataset.andarId = id; // a caixa do prédio abre já falando com o gerente deste andar
  // altura REAL da barra (1 linha no computador, 2 no celular): a ficha e a Torre nascem abaixo dela, nunca por baixo (vidro-sala.css usa --barra-h)
  const barra = document.querySelector('.principal.sala .cabecalho');
  if (barra) { const medirBarra = () => document.documentElement.style.setProperty('--barra-h', `${Math.round(barra.getBoundingClientRect().bottom)}px`); new ResizeObserver(medirBarra).observe(barra); medirBarra(); }
  const equipe = { espera: false, ativa: false };
  const aplicarEquipe = (e) => { equipe.espera = e.espera; equipe.ativa = e.controlavel && e.ativa; };
  ligarEquipe({ btn: $('#btn-pausa'), id, aoMudar: aplicarEquipe }).then(aplicarEquipe);
  montarFerramentas({ palco: document.querySelector('.palco'), id });

  // ---------------------------------------------------------- renderização, câmera e luz fixa
  const alvo = $('#cena');
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = tema.exposicao ?? 1.0; renderer.debug.checkShaderErrors = false;
  alvo.appendChild(renderer.domElement);
  const rotulos = new CSS2DRenderer();
  Object.assign(rotulos.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '1' });
  alvo.appendChild(rotulos.domElement);
  const cena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  if (tema.hdr) { // reflexos por HDRI (ex.: andar 10, noturno); o fundo continua o mundo lá fora da fachada
    const { RGBELoader } = await import('three/addons/loaders/RGBELoader.js');
    new RGBELoader().load(tema.hdr.url, (hdr) => { cena.environment = pmrem.fromEquirectangular(hdr).texture; cena.environmentIntensity = tema.hdr.intensidade ?? 0.6; hdr.dispose(); });
  } else { cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; cena.environmentIntensity = 0.34; }
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  camera.position.copy(new THREE.Vector3(0.55, 0.78, 0.92).normalize().multiplyScalar(30));
  const controles = new MapControls(camera, renderer.domElement);
  Object.assign(controles, { enableDamping: true, screenSpacePanning: false, zoomToCursor: true, maxPolarAngle: Math.PI * 0.45, minDistance: 2.2 });
  controles.target.set(0, 0.6, -0.5);
  const [corSol, intSol, posSol] = tema.luz?.sol ?? [tema.sol ?? 0xffe2b8, 2.0, [-9, 13, 11]];
  const sol = new THREE.DirectionalLight(corSol, intSol);
  sol.position.set(...posSol); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004;
  Object.assign(sol.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 60 });
  cena.add(new THREE.HemisphereLight(...(tema.luz?.hemi ?? [tema.ceu?.[0] ?? 0xfff3e2, tema.ceu?.[1] ?? 0x8a7a68, 1.25])), sol, sol.target);
  cena.background = new THREE.Color(tema.fundo ?? 0xdfe9f2);

  // ---------------------------------------------------------- piso do tema (textura desenhada, sem download)
  function texturaLaje(p) {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d');
    let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    g.fillStyle = p.junta; g.fillRect(0, 0, 1024, 1024);
    const base = new THREE.Color(p.cor), colunas = 4, linhas = 8, w = 1024 / colunas, h = 1024 / linhas; // lajes de 1 m × 0,5 m (tile de 4 m)
    for (let l = 0; l < linhas; l++) for (let k = -1; k <= colunas; k++) {
      const x = k * w + (l % 2) * (w / 2), y = l * h;
      g.fillStyle = `#${base.clone().offsetHSL((rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.06).getHexString()}`;
      g.fillRect(x + 2, y + 2, w - 4, h - 4);
      g.globalAlpha = 0.05;
      for (let v = 0; v < 7; v++) { g.fillStyle = p.veios[rnd() > 0.5 ? 0 : 1]; g.fillRect(x + 2, y + 4 + rnd() * (h - 8), w - 4, 1 + rnd() * 1.6); }
      g.globalAlpha = 1;
    }
    for (let n = 0; n < 5000; n++) { g.globalAlpha = 0.05; g.fillStyle = p.veios[rnd() > 0.5 ? 0 : 1]; g.fillRect(rnd() * 1024, rnd() * 1024, 1.5, 1.5); }
    g.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(26 / 4, 18 / 4); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return tex;
  }
  const existe = async (url) => { const c = new AbortController(); try { const r = await fetch(url, { signal: c.signal }); c.abort(); return r.ok; } catch { return false; } };
  const fundoUrl = (await existe('/assets/fundo/paraiso-artificial.jpg')) ? '/assets/fundo/paraiso-artificial.jpg' : null;
  const escuro = matchMedia('(prefers-color-scheme: dark)').matches;
  // paredes IGUAIS às do Paraíso (0xe9e3d8 no tema claro, 0xd8d2c6 no escuro): nunca mudam entre andares
  const escritorio = criarEscritorio(cena, { piso: tema.piso.cor, parede: tema.parede ?? (escuro ? 0xd8d2c6 : 0xe9e3d8),
    pisoMaterial: tema.pisoMaterial ? tema.pisoMaterial(THREE) : new THREE.MeshStandardMaterial({ map: texturaLaje(tema.piso), roughness: tema.piso.rugosidade, metalness: 0 }),
    fundoUrl, chuvaUrl: null, animar: Boolean(tema.fachadaAnimada) && !calmo });
  escritorio.fachada?.aplicarHora?.(tema.horaFachada ?? 0.8);

  // uma estação por agente: gerente na cabeceira, os outros na ordem; da 6ª em diante, mesa extra na 2ª fileira
  const estacaoDe = (ag, i) => estacaoDoAgente(i, ag.id);
  todos().forEach((ag, i) => { if (estacaoDe(ag, i) === ag.id) escritorio.adicionarPosto(ag.id); });
  await escritorio.pronto;

  // tapetes do tema no lugar dos rosas do kit antigo (todo grupo no chão com menos de 6 cm é tapete)
  const tapeteMat = new THREE.MeshStandardMaterial({ color: tema.tapete, roughness: 0.95, metalness: 0 });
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

  // sala de reunião: três pendentes de latão (material emissivo fixo; nenhuma luz real: RX 580)
  const latao = new THREE.MeshStandardMaterial({ color: 0xb08d57, roughness: 0.35, metalness: 0.85, side: THREE.DoubleSide });
  const brilho = new THREE.MeshStandardMaterial({ color: 0x2a2118, emissive: 0xffd9a0, emissiveIntensity: 1.1, roughness: 0.6 });
  for (const dx of [-0.55, 0, 0.55]) {
    const g = new THREE.Group();
    const cabo = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.0, 8), latao); cabo.position.y = 2.1;
    const cupula = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.2, 24, 1, true), latao); cupula.position.y = 1.55;
    const boca = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), brilho); boca.rotation.x = Math.PI / 2; boca.position.y = 1.449;
    g.add(cabo, cupula, boca); g.position.set(-10 + dx, 0, -6 + (dx === 0 ? 0.2 : -0.1)); cena.add(g);
  }

  // ---------------------------------------------------------- fila de produtos na parede da sala de reunião (dado real do runtime)
  const quadro = (w, h, px = 1024) => {
    const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return { c, ctx: c.getContext('2d'), t, m: new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })) };
  };
  const corDoAndar = andarVivo?.cor || '#d6a84f';
  function desenharFila(q, produtos, resumo) {
    const { ctx, c } = q, W = c.width;
    ctx.fillStyle = '#16181f'; ctx.fillRect(0, 0, W, c.height);
    ctx.strokeStyle = corDoAndar; ctx.lineWidth = 6; ctx.strokeRect(6, 6, W - 12, c.height - 12);
    ctx.fillStyle = '#f1ead9'; ctx.font = 'bold 44px system-ui'; ctx.fillText('Fila de produtos', 34, 66);
    ctx.fillStyle = '#9aa4b2'; ctx.font = '24px system-ui';
    ctx.fillText(resumo ? `${resumo.fichas ?? 0} no andar · ${resumo.produtos?.pronto_para_victor ?? 0} esperando você` : 'o andar ainda não rodou um ciclo', 34, 104);
    if (!produtos.length) { ctx.fillStyle = '#9aa4b2'; ctx.font = '30px system-ui'; ctx.fillText('Nenhum produto ainda.', 34, 190); }
    produtos.slice(0, 6).forEach((p, i) => {
      const y = 150 + i * 78;
      ctx.fillStyle = '#20232c'; ctx.fillRect(28, y, W - 56, 64);
      ctx.fillStyle = p.status === 'pronto_para_victor' ? '#d6a84f' : p.status === 'aprovado_victor' ? '#4fb286' : p.status === 'recusado_victor' ? '#c45a5a' : '#6b7280'; ctx.fillRect(28, y, 8, 64);
      ctx.fillStyle = '#f1ead9'; ctx.font = 'bold 28px system-ui'; ctx.fillText(String(p.id).slice(0, 34), 52, y + 28);
      ctx.fillStyle = '#9aa4b2'; ctx.font = '22px system-ui'; ctx.fillText(`${ROTULO_PRODUTO[p.status] || p.status}${p.motivo ? ` · ${p.motivo}` : ''}`.slice(0, 64), 52, y + 54);
    });
    q.t.needsUpdate = true;
  }
  const fila = quadro(3.2, 2.0);
  fila.m.position.set(-12.75, 1.45, -6.2); fila.m.rotation.y = Math.PI / 2; // parede esquerda, de frente para a mesa de reunião
  cena.add(fila.m);
  async function atualizarFila() {
    try {
      andarVivo = (await lerAndar()) || andarVivo;
      const prod = (await (await fetch(`/api/andar/${id}/produtos`)).json()).produtos || [];
      desenharFila(fila, prod, andarVivo?.resumo);
    } catch { desenharFila(fila, [], null); }
  }
  elevador.etapa('Lendo a fila de produtos');
  await atualizarFila();
  setInterval(atualizarFila, 60_000); // só redesenha: sem animação
  const extra = extras ? await extras({ THREE, cena, escritorio, elevador, quadro }) : null; // o que é só deste andar

  // ---------------------------------------------------------- agentes com vida
  const pessoas = [];
  let vida = null;
  const aVida = [];
  try {
    const base = await carregarBase((f) => elevador.etapa('Carregando personagens', Math.min(1, f)));
    const teste = criarPersonagem(base, '#888'); teste.grupo.updateMatrixWorld(true);
    let quadril = null; teste.raiz.traverse((o) => { if (!quadril && o.isBone && /Hips$/.test(o.name)) quadril = o; });
    const offset = quadril ? 0.56 - quadril.getWorldPosition(new THREE.Vector3()).y : -0.4;
    for (const [i, ag] of todos().entries()) {
      const postoId = estacaoDe(ag, i), posto = escritorio.postos[postoId];
      if (!posto) continue;
      const p = criarPersonagem(base, ag.cor);
      p.grupo.position.set(posto.assento.x, offset, posto.assento.z); p.grupo.rotation.y = posto.assento.rot; p.tocar('sentado', 0);
      for (let k = 0; k < 50 && !posto.tela; k++) await new Promise((r) => setTimeout(r, 100)); // a estação extra termina de carregar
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
      el.className = 'rotulo-andar'; el.style.setProperty('--cor', ag.cor); el.dataset.agente = ag.id; // data-agente: a caixa (ui/caixa.js) põe o "?" nos que têm pergunta esperando
      el.innerHTML = `${esc(ag.nome)}<small>${esc(ag.papel)} · ${esc(rotuloStatus(ag))}</small>`;
      el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', `Abrir ficha de ${ag.nome}`);
      el.addEventListener('click', () => ficha.abrir(ag.id));
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ficha.abrir(ag.id); } });
      p.grupo.userData.id = ag.id;
      const r = new CSS2DObject(el); r.position.set(0, 2.1 - offset, 0); p.grupo.add(r);
      cena.add(p.grupo); pessoas.push(p);
      aVida.push({ id: ag.id, posto: postoId, p, info: ag, el });
    }
    vida = criarVida({ escritorio, agentes: [], estadoDe: (aid) => todos().find((a) => a.id === aid), offsetSentado: offset, calmo, emEspera: () => equipe.espera, equipeAtiva: () => equipe.ativa });
    for (const v of aVida) vida.adicionar(v);
  } catch (e) { console.warn(`agentes do andar ${numero}:`, e.message); }
  function atualizarRotulos() {
    for (const a of vida?.vivos.values() ?? []) {
      const ag = todos().find((x) => x.id === a.id) || a.info;
      const html = `${esc(a.info.nome)}<small>${esc(a.info.papel)} · ${esc(textoDoEstado(a, ag.status === 'ocioso' ? STATUS.ocioso : ag.status, ag.tarefa))}</small>`;
      if (a.el.__html !== html) { a.el.innerHTML = html; a.el.__html = html; }
    }
    separarRotulos([...(vida?.vivos.values() ?? [])].map((a) => a.el));
    window.__caixa?.marcar?.(); // o rótulo só entra na página no primeiro quadro desenhado, depois da primeira leitura da caixa: remarca a cada rodada
  }

  function ajustar() {
    const w = alvo.clientWidth, h = alvo.clientHeight;
    renderer.setSize(w, h); rotulos.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  // observa o próprio palco (não só a janela): a barra lateral do shell aparece depois e deixava uma faixa preta à direita
  addEventListener('resize', ajustar); new ResizeObserver(ajustar).observe(alvo); ajustar();

  // ---------------------------------------------------------- os mesmos controles do Paraíso
  const CHAVE_TEXTOS = 'prospector.sala.sem-textos';
  let textosOcultos = false;
  try { textosOcultos = localStorage.getItem(CHAVE_TEXTOS) === '1'; } catch { /* só nesta visita */ }
  const pintarTextos = () => { document.documentElement.dataset.semTextos = textosOcultos ? '1' : ''; const b = $('#btn-textos'); b.textContent = textosOcultos ? 'Mostrar textos' : 'Ocultar textos'; b.setAttribute('aria-pressed', String(textosOcultos)); };
  pintarTextos();
  $('#btn-textos').addEventListener('click', () => { textosOcultos = !textosOcultos; pintarTextos(); try { localStorage.setItem(CHAVE_TEXTOS, textosOcultos ? '1' : '0'); } catch { /* ok */ } });
  const torre = criarHudTorre({ maquete: escritorio.maquete, painel: $('#torre-hud') });
  torre.ligarLuzes();
  const ficha = montarFicha({ painel: $('#ficha'), conteudo: $('#ficha-conteudo'), fechar: $('#fechar-ficha'), agentes: todos, rotuloStatus, torre, btnTorre: $('#btn-torre') });
  ligarCliques({ renderer, camera, objetos: () => pessoas.map((p) => p.grupo), maquete: escritorio.maquete, torre, btnTorre: $('#btn-torre'), ficha });
  ligarBotaoTorre({ btn: $('#btn-torre'), torre, ficha });
  const gerente = andarVivo?.gerente?.nome || 'gerente';
  const VISTAS = {
    geral: { rotulo: 'Visão geral', alvo: [0, 0, 0], dir: [0.55, 0.78, 0.92], dist: 30 },
    mesas: { rotulo: 'Mesas', alvo: [0, 0.8, -4.4], dir: [0, 1.05, 1.1], dist: 10 },
    reuniao: { rotulo: 'Reunião', alvo: [-10, 0.6, -6], dir: [0.7, 1.0, 0.9], dist: 7 },
    fila: { rotulo: 'Fila de produtos', alvo: [-12.5, 1.4, -6.2], dir: [1, 0.2, 0], dist: 6 },
    ...(extra?.vistas || {}),
    lounge: { rotulo: 'Lounge', alvo: [-1, 0.5, 5.4], dir: [0.3, 1.0, 0.95], dist: 8 },
    copa: { rotulo: 'Copa', alvo: [10, 0.8, 1], dir: [-1, 0.9, 0.35], dist: 7 },
    gerente: { rotulo: `Mesa de ${gerente}`, alvo: [9.4, 0.8, 6.6], dir: [-1, 0.95, -0.25], dist: 6 },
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
    const r = andarVivo?.resumo;
    $('#chips').innerHTML = [item(s.ok ? 'ok' : 'erro', s.ok ? 'Servidor ligado' : 'Servidor com problema'), item(r ? (r.ok ? 'ok' : 'erro') : 'alerta', r ? (r.frase ? `Último ciclo: ${r.frase}` : `Último ciclo: ${r.fichas ?? 0} no andar, ${r.produtos?.pronto_para_victor ?? 0} esperando você`) : 'Nenhum ciclo rodado ainda')].join('');
  }).catch(() => { $('#chips').textContent = 'Sem resposta do servidor'; });
  elevador.etapa('Compilando os gráficos');
  try { await renderer.compileAsync(cena, camera); } catch { /* compila no primeiro quadro */ }
  alvo.classList.add('pronta');
  elevador.pronto();
  montarShell('sala', { fundoNeural: false });

  const relogio = new THREE.Clock();
  let quadros = 0, desde = performance.now(), ultimoRotulo = 0;
  const api = { cena, camera, controles, renderer, escritorio, pessoas, tapetes, equipe, get vida() { return vida; }, fps: null };
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, relogio.getDelta()), t0 = performance.now();
    vida?.atualizar(dt);
    if (t0 - ultimoRotulo > 1500) { atualizarRotulos(); ultimoRotulo = t0; }
    if (voo) { voo.t = Math.min(1, voo.t + dt / 0.9); const e = 1 - (1 - voo.t) ** 3; camera.position.lerpVectors(voo.deP, voo.paraP, e); controles.target.lerpVectors(voo.deA, voo.paraA, e); if (voo.t >= 1) voo = null; }
    controles.update();
    renderer.render(cena, camera);
    rotulos.render(cena, camera);
    quadros++;
    if (t0 - desde > 2000) { api.fps = Math.round(quadros * 1000 / (t0 - desde)); const f = $('#andar-fps'); if (f) f.textContent = `${api.fps} FPS`; quadros = 0; desde = t0; }
  });
  return api;
}
