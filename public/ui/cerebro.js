// Cérebro do agente no painel (dados: GET /api/agente/:id/cerebro, src/cerebro.mjs). Nada aqui é inventado:
// cada nó e cada ligação vêm de eventos reais; um pulso só corre quando chega um evento NOVO enquanto o painel está aberto.
// Conforto (docs/ACESSIBILIDADE.md): sem laço de animação. Cada pulso é um disparo único de ~0,7 s ligado a um evento real;
// no modo calmo / "reduzir movimento" o neurônio só acende, parado. Agente quieto = cérebro apagado, sem nenhum movimento.
import { movimentoReduzido } from './conforto.js';

const ESPERA_MS = 5000; // nova leitura enquanto o painel está aberto
let atual = null; // { id, dados, visto, timer, pulsosVivos }

const COR = { nucleo: '#f5f5f7', neuronio: '#22d3ee', mundo: '#a3e635', sinapse: '#e879f9', capacidade: '#64748b' };
const hora = (ts) => (ts ? new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
const dia = (ts) => (ts ? new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');

// posições: núcleo no centro; ações no 1º anel; outros agentes e coisas do mundo no anel de fora; capacidades em volta do núcleo
function posicoes(nos, w, h) {
  const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 18;
  const anel = (lista, raio, giro = 0) => lista.forEach((n, i) => { const a = giro + (i / Math.max(1, lista.length)) * Math.PI * 2; n.x = cx + Math.cos(a) * raio; n.y = cy + Math.sin(a) * raio; });
  const por = (t) => nos.filter((n) => n.tipo === t);
  por('nucleo').forEach((n) => { n.x = cx; n.y = cy; });
  anel(por('capacidade'), r * 0.22, Math.PI / 4);
  anel(por('neuronio'), r * 0.5);
  anel([...por('sinapse'), ...por('mundo')], r * 0.92, Math.PI / 7);
}

function brilho(n, agora, vivo) {
  if (!vivo || !n.ultimo) return n.tipo === 'nucleo' && vivo ? 1 : 0.18;
  const idade = agora - Date.parse(n.ultimo);
  return idade < 10 * 60_000 ? 1 : idade < 86_400_000 ? 0.55 : 0.3;
}

function desenhar(canvas, d, pulsosVivos = []) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height, agora = Date.now();
  ctx.clearRect(0, 0, w, h);
  const por = new Map(d.nos.map((n) => [n.id, n]));
  posicoes(d.nos, w, h);
  ctx.lineWidth = 1;
  for (const a of d.arestas) {
    const p = por.get(a.de), q = por.get(a.para); if (!p || !q) continue;
    ctx.strokeStyle = `rgba(245,245,247,${d.vivo ? 0.08 + Math.min(0.25, a.peso / 60) : 0.06})`;
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
  }
  for (const n of d.nos) {
    const b = brilho(n, agora, d.vivo), raio = n.tipo === 'nucleo' ? 9 : 3 + Math.min(7, Math.sqrt(n.peso || 0));
    ctx.globalAlpha = b; ctx.fillStyle = d.vivo ? COR[n.tipo] : '#475569';
    ctx.beginPath(); ctx.arc(n.x, n.y, raio, 0, Math.PI * 2);
    if (n.tipo === 'capacidade') { ctx.strokeStyle = ctx.fillStyle; ctx.setLineDash([2, 3]); ctx.stroke(); ctx.setLineDash([]); } else ctx.fill();
    if (n.tipo === 'neuronio' || n.tipo === 'sinapse') { ctx.globalAlpha = Math.max(0.35, b); ctx.fillStyle = '#e5e7eb'; ctx.font = '10px system-ui'; ctx.fillText(String(n.rotulo).slice(0, 18), n.x + raio + 3, n.y + 3); }
  }
  ctx.globalAlpha = 1;
  // pulsos em andamento (disparo único por evento real): um ponto corre núcleo → ação → mundo/agente
  for (const p of pulsosVivos) {
    const t = Math.min(1, (agora - p.inicio) / 700), cam = p.caminho.map((id) => por.get(id)).filter(Boolean);
    if (cam.length < 2) continue;
    const seg = Math.min(cam.length - 2, Math.floor(t * (cam.length - 1))), f = t * (cam.length - 1) - seg;
    const x = cam[seg].x + (cam[seg + 1].x - cam[seg].x) * f, y = cam[seg].y + (cam[seg + 1].y - cam[seg].y) * f;
    ctx.fillStyle = '#ffffff'; ctx.shadowColor = COR.neuronio; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
  }
}

function legenda(el, d) {
  if (!el) return;
  if (d.vivo) el.textContent = `Vivo: ${d.pulsos.length} evento(s) real(is) nos últimos ${d.janela.agora_min} min · último às ${hora(d.ultimo_evento)} · fonte: ${d.fonte}`;
  else el.textContent = d.ultimo_evento ? `Quieto: nenhuma atividade nos últimos ${d.janela.agora_min} min (último evento ${dia(d.ultimo_evento)}) · ${d.eventos_memoria} evento(s) em ${d.janela.memoria_dias} dias` : `Sem nenhuma atividade registrada · fonte: ${d.fonte}`;
}

function animar() {
  if (!atual) return;
  const canvas = document.getElementById('cerebro');
  atual.pulsosVivos = atual.pulsosVivos.filter((p) => Date.now() - p.inicio < 700);
  if (canvas && atual.dados) desenhar(canvas, atual.dados, atual.pulsosVivos);
  if (atual.pulsosVivos.length) requestAnimationFrame(animar); // para sozinho quando o último pulso termina
}

async function ler() {
  if (!atual) return;
  const id = atual.id;
  let d; try { d = await (await fetch(`/api/agente/${encodeURIComponent(id)}/cerebro`)).json(); } catch { return; }
  if (!atual || atual.id !== id || d.erro) return;
  const novos = atual.visto ? d.pulsos.filter((p) => p.ts > atual.visto) : []; // na abertura não reprisa nada
  atual.visto = d.ultimo_evento || atual.visto;
  atual.dados = d;
  legenda(document.getElementById('cerebro-legenda'), d);
  if (novos.length && !movimentoReduzido()) {
    for (const p of novos) atual.pulsosVivos.push({ inicio: Date.now(), caminho: [`agente:${id}`, p.no, p.mundo || p.sinapse].filter(Boolean) });
    requestAnimationFrame(animar);
  } else animar();
}

// chamado a cada render do painel do agente: mesmo agente = só redesenha; outro agente = começa de novo
export function ligarCerebro(id) {
  if (atual?.id !== id) { pararCerebro(); atual = { id, dados: null, visto: null, timer: setInterval(ler, ESPERA_MS), pulsosVivos: [] }; ler(); }
  else { animar(); legenda(document.getElementById('cerebro-legenda'), atual.dados || { vivo: false, janela: {}, fonte: '' }); }
}
export function pararCerebro() { if (atual) clearInterval(atual.timer); atual = null; }
