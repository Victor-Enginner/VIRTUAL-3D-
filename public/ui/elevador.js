// Elevador da Torre: tela de carregamento entre andares, no estilo "rastreador" (referência: ff-tracking, MIT, do Victor).
// Honesto por construção: cada linha é uma ETAPA REAL do carregamento da cena e cada "x: y:" é a posição real da caixa na
// tela. No fim, a caixa trava no nome do andar. Fundo: vídeo em laço leve (sem 3D extra: pesava o PC).
// Uso numa cena:  const el = abrirElevador({ aqui: '10' });  el.etapa('Carregando personagens', 0.4);  ...  await el.pronto();
// Para viajar:    viajar('/andar10.html', '10')  (ou links/botões com data-elevador="10")
import { movimentoReduzido } from './conforto.js';

export const ANDARES = {
  '11': { url: '/sala.html', nome: 'Paraíso Artificial', rotulo: 'Cobertura', ordem: 11 },
  'DECK': { url: '/andar2.html', nome: 'Deck do Etbaal', rotulo: 'Mezanino', ordem: 11.5 },
  '10': { url: '/andar10.html', nome: 'Fábrica de Produtos', rotulo: 'Andar 10', ordem: 10 },
};
const CHAVE = 'prospector.elevador';
const armazem = (() => { try { return window.sessionStorage; } catch { return null; } })();

export function andarDaUrl(url) {
  const p = new URL(url, location.href).pathname;
  return Object.entries(ANDARES).find(([, a]) => a.url === p)?.[0] || null;
}

// guarda a viagem (de → para) e navega; a página de destino lê isso para desenhar o sentido certo
export function viajar(url, para = andarDaUrl(url), de = andarDaUrl(location.href)) {
  try { armazem?.setItem(CHAVE, JSON.stringify({ de, para, em: Date.now() })); } catch { /* sem armazenamento: chega sem sentido */ }
  location.href = url;
}

// qualquer link para outra cena da Torre vira viagem de elevador
export function ligarLinks(raiz = document) {
  raiz.addEventListener('click', (ev) => {
    const a = ev.target.closest('a[href]');
    if (!a || ev.ctrlKey || ev.metaKey || ev.shiftKey || a.target === '_blank') return;
    const para = andarDaUrl(a.href);
    if (!para || para === andarDaUrl(location.href)) return;
    ev.preventDefault();
    viajar(a.href, para);
  });
}

const CSS = `
.elev{position:fixed;inset:0;z-index:50;background:#07080c;color:#efe9d6;font:14px/1.3 ui-monospace,Consolas,monospace;overflow:hidden;transition:opacity .45s}
.elev[hidden]{display:none}
.elev-canto{position:absolute;font-size:11px;letter-spacing:.06em;color:#9aa0a6;text-transform:uppercase}
.elev-palco{position:absolute;inset:0;display:grid;place-items:center;perspective:1300px}
.elev-quadro{position:relative;width:min(760px,90vw);padding:28px 32px 26px;background:#07080cd9;border:1px solid #efe9d633;box-shadow:0 30px 80px #000c;backdrop-filter:blur(3px)}
.elev-quadro::before{content:'';position:absolute;left:0;top:0;width:100%;height:3px;background:linear-gradient(90deg,#22d3ee,#e879f9)}
.elev-painel{display:flex;gap:22px;align-items:center;margin-bottom:22px;padding-bottom:18px;border-bottom:1px solid #efe9d622}
.elev-num{font-size:clamp(46px,8vw,92px);font-weight:700;line-height:1;color:#22d3ee;letter-spacing:.02em;min-width:2.2ch}
.elev-seta{font-size:clamp(26px,4vw,44px);color:#e879f9}
.elev-dest{display:grid;gap:4px}.elev-dest b{font-size:clamp(18px,2.4vw,26px);color:#efe9d6}.elev-dest span{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#9aa0a6}
.elev-linhas{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.elev-linhas li{justify-self:start;font-size:clamp(14px,1.7vw,19px);opacity:.92;filter:blur(1.2px);transition:filter .5s,opacity .5s;white-space:nowrap}
.elev-linhas li.foco{filter:none;opacity:1}
.elev-linhas li.feito{color:#9aa0a6}
.elev-linhas li b{color:#efe9d6;font-weight:600}
.elev-caixa{position:absolute;pointer-events:none;border:1px solid #efe9d6cc;transition:all .35s cubic-bezier(.2,.8,.2,1)}
.elev-caixa::before,.elev-caixa::after{content:"";position:absolute;width:12px;height:12px;border:2px solid #fff}
.elev-caixa::before{left:-7px;top:-7px;border-right:0;border-bottom:0}.elev-caixa::after{right:-7px;bottom:-7px;border-left:0;border-top:0}
.elev-caixa span{position:absolute;left:-1px;top:-22px;background:#efe9d6;color:#07080c;font-size:11px;padding:2px 6px;white-space:nowrap}
.elev-caixa.trava{border-color:#ff3b3b;box-shadow:0 0 0 1px #ff3b3b55}
.elev-caixa.trava span{background:#ff3b3b;color:#fff}
.elev-fios{position:absolute;inset:0;pointer-events:none;overflow:visible}
.elev-fundo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.85}
.elev{background:radial-gradient(ellipse at 50% 45%,#141a2a,#07080c 70%)}
.elev-palco,.elev-canto,.elev-fios,.elev-caixa{z-index:1}
.elev-linhas li,.elev-painel,.elev-canto{text-shadow:0 0 6px #000,0 0 14px #000}
.elev-painel{background:#07080ccc}
.elev-pular{position:absolute;right:16px;top:14px;font:inherit;font-size:12px;padding:5px 12px;border:1px solid #efe9d655;background:transparent;color:#efe9d6;cursor:pointer}
`;

export function abrirElevador({ aqui }) {
  const calmo = movimentoReduzido();
  let viagem = null;
  try { viagem = JSON.parse(armazem?.getItem(CHAVE) || 'null'); armazem?.removeItem(CHAVE); } catch { /* sem viagem */ }
  if (viagem && (viagem.para !== aqui || Date.now() - viagem.em > 60_000)) viagem = null;
  const destino = ANDARES[aqui] || { nome: document.title, rotulo: '' };
  const origem = viagem?.de && ANDARES[viagem.de];
  const descendo = origem ? origem.ordem > destino.ordem : true;
  const seta = origem ? (descendo ? '▼' : '▲') : '■';

  if (!document.getElementById('elev-css')) { const s = document.createElement('style'); s.id = 'elev-css'; s.textContent = CSS; document.head.append(s); }
  const raiz = document.createElement('div');
  raiz.className = `elev${calmo ? ' calmo' : ''}`;
  raiz.setAttribute('role', 'status'); raiz.setAttribute('aria-live', 'polite');
  raiz.innerHTML = `
    <video class="elev-fundo" aria-hidden="true" muted loop playsinline preload="auto"></video>
    <div class="elev-canto" style="left:18px;top:14px">PROSPECTOR://ELEVADOR ${esc(viagem?.de ?? '—')} → ${esc(aqui)}</div>
    <div class="elev-canto" id="elev-tc" style="right:110px;top:14px"></div>
    <div class="elev-canto" id="elev-foco" style="left:18px;bottom:14px"></div>
    <button class="elev-pular" type="button">Pular</button>
    <div class="elev-palco"><div class="elev-quadro">
      <div class="elev-painel">
        <span class="elev-seta" aria-hidden="true">${seta}</span>
        <span class="elev-num" id="elev-num">${esc(origem ? viagem.de : aqui)}</span>
        <span class="elev-dest"><span>${esc(origem ? `${descendo ? 'descendo' : 'subindo'} · ${viagem.de} → ${aqui}` : 'chegando')}</span><b>${esc(destino.rotulo ? `${destino.rotulo} · ` : '')}${esc(destino.nome)}</b></span>
      </div>
      <ol class="elev-linhas"></ol>
    </div></div>
    <svg class="elev-fios"></svg>
    <div class="elev-caixa" hidden><span></span></div>`;
  document.body.append(raiz);
  // fundo = vídeo em laço pré-gerado (ComfyUI → ffmpeg): o decodificador de vídeo da placa toca quase de graça.
  // Sem o arquivo (ou no modo calmo) fica o degradê parado. Subindo = o laço gravado ao contrário.
  const fundo = raiz.querySelector('.elev-fundo');
  if (calmo) fundo.remove();
  else { fundo.src = `/assets/elevador/${descendo ? 'descendo' : 'subindo'}.mp4`; fundo.onerror = () => fundo.remove(); fundo.play().catch(() => {}); }
  const lista = raiz.querySelector('.elev-linhas'), caixa = raiz.querySelector('.elev-caixa'), fios = raiz.querySelector('.elev-fios');
  const t0 = performance.now();
  const relogio = setInterval(() => { raiz.querySelector('#elev-tc').textContent = `TC ${((performance.now() - t0) / 1000).toFixed(2)}s · ${lista.children.length} etapas`; }, 100);
  const centros = [];
  let fechado = false;

  function travarEm(el, rotulo, final = false) {
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    Object.assign(caixa.style, { left: `${r.left - 8}px`, top: `${r.top - 6}px`, width: `${r.width + 16}px`, height: `${r.height + 12}px` });
    caixa.hidden = false;
    caixa.classList.toggle('trava', final);
    caixa.querySelector('span').textContent = `${rotulo} x: ${Math.round(r.left)} y: ${Math.round(r.top)}`; // coordenada REAL na tela
    raiz.querySelector('#elev-foco').textContent = `FOCO x: ${Math.round(r.left + r.width / 2)} y: ${Math.round(r.top + r.height / 2)}`;
    const c = [r.left + r.width / 2, r.top + r.height / 2];
    const ant = centros.at(-1);
    if (ant) fios.insertAdjacentHTML('beforeend', `<line x1="${ant[0]}" y1="${ant[1]}" x2="${c[0]}" y2="${c[1]}" stroke="#efe9d6" stroke-opacity=".45" stroke-dasharray="4 6"/><circle cx="${c[0]}" cy="${c[1]}" r="3.5" fill="#efe9d6"/>`);
    centros.push(c);
  }

  function etapa(texto, progresso = null) {
    if (fechado) return;
    const ultimo = lista.lastElementChild;
    if (ultimo && ultimo.dataset.texto === texto) { // mesma etapa avançando: atualiza o número, não cria linha
      ultimo.innerHTML = `<b>${esc(texto)}</b>${progresso != null ? ` ${Math.round(progresso * 100)}%` : ''}`;
      return;
    }
    for (const li of lista.children) { li.classList.remove('foco'); li.classList.add('feito'); }
    const li = document.createElement('li');
    li.dataset.texto = texto; li.className = 'foco';
    li.innerHTML = `<b>${esc(texto)}</b>${progresso != null ? ` ${Math.round(progresso * 100)}%` : ''}`;
    lista.append(li);
    while (lista.children.length > 7) lista.firstElementChild.remove();
    requestAnimationFrame(() => travarEm(li, 'track'));
  }


  function fechar() {
    if (fechado) return;
    fechado = true; clearInterval(relogio);
    raiz.style.opacity = '0';
    setTimeout(() => raiz.remove(), 460);
  }
  raiz.querySelector('.elev-pular').addEventListener('click', fechar);

  async function pronto() {
    if (fechado) return;
    for (const li of lista.children) { li.classList.remove('foco'); li.classList.add('feito'); }
    const li = document.createElement('li');
    li.className = 'foco'; li.innerHTML = `<b>${esc(destino.rotulo ? `${destino.rotulo} · ` : '')}${esc(destino.nome)}</b> ✓`;
    lista.append(li);
    await new Promise((r) => requestAnimationFrame(r));
    if (fundo.isConnected) fundo.playbackRate = 0.5; // chegando: o laço desacelera
    raiz.querySelector('#elev-num').textContent = aqui; // o mostrador vira o andar de chegada
    travarEm(li, 'lock', true);
    if (calmo) { setTimeout(fechar, 500); return; }
    setTimeout(fechar, 900);
  }

  if (calmo) raiz.querySelector('.elev-pular').hidden = true;
  return { etapa, pronto, fechar, viagem };
}

function esc(v) { return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
