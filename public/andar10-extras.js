// O que é só do andar 10 (Fábrica de Produtos, estilo cyber lanhouse; docs/estudos/23-andar-10-cyber-lanhouse.md) e que o montador comum
// (sala/montar-andar.js) chama como "extras": trilhas de placa de circuito no chão (LED FIXO, nada pisca), props do Cyberpunk Game Kit
// (Quaternius, CC0), os dois murais com dado real (calendário e memória do andar) e a retirada das estantes (Victor, 14/10: "pode retirar").
// Tudo isto vinha de andar10.js; o visual é o mesmo, só mudou de lugar.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const A = '/assets/andar10';
const X0 = -13, X1 = 13, Z0 = -9, Z1 = 9;

// piso: borracha preta PBR (cor + relevo + rugosidade), repetida em placas de 2 m (ambientCG, CC0)
export function materialDoPiso(THREE) {
  const tl = new THREE.TextureLoader();
  const tex = (n, cor) => { const t = tl.load(`${A}/texturas/rubber004-${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(13, 9); if (cor) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  return new THREE.MeshStandardMaterial({ map: tex('cor', true), normalMap: tex('normal'), roughnessMap: tex('rugosidade'), color: 0xc8ccd8, metalness: 0.0, roughness: 0.9 });
}

export async function extrasAndar10({ THREE, cena, escritorio, elevador, quadro }) {
  // ---------------------------------------------------------- LEDs no chão: trilhas de placa de circuito (pedido do Victor, 14/10)
  // Regras de roteamento de PCB: trilhas a 90° com cantos chanfrados a 45°, barramentos paralelos, vias nas pontas e chips com pinos.
  // Tudo numa textura só sobre o piso (1 objeto: leve na RX 580). LED fixo, sem brilho.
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
    const CX = 1.5, CZ = 2.5; // chip central (o "processador" do andar) e barramentos ao longo das paredes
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
    chip(CX, CZ, 2.2, 1.5, '#a3e635'); chip(-7.5, 6.6, 1.0, 0.8, '#22d3ee'); chip(8.5, -6.5, 1.0, 0.8, '#e879f9');
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 18), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.renderOrder = 1;
    cena.add(m);
  }
  placaDeCircuito(escritorio.postos);

  // ---------------------------------------------------------- sem estantes neste andar; a cobertura continua com as dela
  const fora = [];
  cena.traverse((o) => { if (/^(bookcase|books)/i.test(o.name)) fora.push(o); });
  fora.forEach((o) => o.parent?.remove(o));

  // ---------------------------------------------------------- props do Cyberpunk Game Kit (Quaternius, CC0)
  const gl = new GLTFLoader();
  async function prop(nome, x, y, z, rot = 0, altura = 1) {
    const g = await gl.loadAsync(`${A}/quaternius/${nome}.gltf`);
    const m = g.scene;
    const caixa = new THREE.Box3().setFromObject(m);
    const s = altura / Math.max(0.001, caixa.max.y - caixa.min.y);
    m.scale.setScalar(s); m.position.set(x, y - caixa.min.y * s, z); m.rotation.y = rot;
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material?.emissive && o.material.emissiveMap) o.material.emissiveIntensity = 2; } });
    cena.add(m);
    return m;
  }
  elevador.etapa('Colocando letreiros, cabos e luzes');
  await Promise.allSettled([
    prop('Sign_1', -11.5, 1.6, Z0 + 0.35, 0, 0.9), prop('Sign_3', -6, 1.7, Z0 + 0.35, 0, 0.8), prop('Sign_Small_2', -9, 1.9, Z0 + 0.35, 0, 0.5),
    prop('Sign_2', X0 + 0.35, 1.6, 6.8, Math.PI / 2, 0.9), prop('Sign_Small_1', X0 + 0.35, 1.9, 3, Math.PI / 2, 0.5),
    prop('AC_Stacked', X1 - 0.6, 0, -7.5, -Math.PI / 2, 1.4), prop('AC', X1 - 0.5, 1.6, 6.5, -Math.PI / 2, 0.6),
    prop('Cable_Long', -2, 2.45, Z0 + 0.25, 0, 0.25), prop('Pipe_1', 2, 2.35, Z0 + 0.25, 0, 0.3),
    prop('Light_Square', -6, 2.5, -2, 0, 0.12), prop('Light_Square', 0, 2.5, -2, 0, 0.12), prop('Light_Square', 6, 2.5, -2, 0, 0.12),
    prop('TV_2', X1 - 0.5, 1.2, 1.5, -Math.PI / 2, 0.9), prop('Antenna_1', X1 - 0.6, 0, 3.5, -Math.PI / 2, 1.2),
  ]);

  // ---------------------------------------------------------- murais (dado real: /api/andar/fabrica/mural)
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
    const x0 = W * 0.70; // lado direito: o que acharam e o que aprenderam
    ctx.fillStyle = '#facc15'; ctx.font = 'bold 24px system-ui'; ctx.fillText('Melhores fichas (Tales)', x0, 150);
    ctx.font = '19px system-ui';
    mural.memoria.top.forEach((f, i) => { ctx.fillStyle = '#e2e8f0'; ctx.fillText(`${f.nota} · ${f.titulo.replace(/ \(..\)$/, '')}`.slice(0, 34), x0, 186 + i * 30); });
    ctx.fillStyle = '#a3e635'; ctx.font = 'bold 24px system-ui'; ctx.fillText('Aprenderam', x0, 370);
    ctx.font = '19px system-ui';
    mural.memoria.licoes.forEach((l, i) => { ctx.fillStyle = '#e2e8f0'; ctx.fillText(`· ${l}`.slice(0, 36), x0, 404 + i * 30); });
    q.t.needsUpdate = true;
  }
  const cal = quadro(3.2, 2.0), mem = quadro(4.0, 2.2);
  // parede da esquerda (x = X0), no trecho livre ao lado das estantes; viradas para dentro. NÃO na parede do fundo: lá fica o painel do Prospector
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

  return { vistas: { murais: { rotulo: 'Murais', alvo: [-12.5, 1.4, -1.2], dir: [1, 0.25, 0], dist: 9 } } };
}
