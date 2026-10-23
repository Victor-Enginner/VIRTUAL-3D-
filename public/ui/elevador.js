// Elevador da Torre: navegação entre andares (viajar/ligarLinks) e uma tela de carregamento simples e parada.
// Uso numa cena:  const el = abrirElevador({ aqui: '10' });  el.etapa('Carregando personagens', 0.4);  ...  await el.pronto();
// Para viajar:    viajar('/andar10.html', '10')  (ou links para outra cena da Torre)

export const ANDARES = {
  '11': { url: '/sala.html', nome: 'Paraíso Artificial', rotulo: 'Cobertura', ordem: 11 },
  'DECK': { url: '/andar2.html', nome: 'Deck do Etbaal', rotulo: 'Mezanino', ordem: 11.5 },
  '10': { url: '/andar10.html', nome: 'Fábrica de Produtos', rotulo: 'Andar 10', ordem: 10 },
  '9': { url: '/andar9.html', nome: 'Fábrica de Canais Dark', rotulo: 'Andar 9', ordem: 9 },
  '7': { url: '/andar7.html', nome: 'Templates de Automação', rotulo: 'Andar 7', ordem: 7 },
  '6': { url: '/andar6.html', nome: 'Trabalhos Freelance', rotulo: 'Andar 6', ordem: 6 },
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

// Tela de carregamento PARADA (16/10/2026): o Victor achou a animação pesada e feia. A versão anterior tocava um vídeo
// em tela cheia, com blur por cima e um relógio de 100 ms, disputando a RX 580 com a cena que estava carregando, e ainda
// segurava 900 ms depois de pronta. Agora: um texto com a etapa REAL atual, sem vídeo, blur, transição nem timer,
// e some na hora em que a cena fica pronta. Mesma interface (etapa/pronto/fechar), então as cenas não mudam.
const CSS = `
.elev{position:fixed;inset:0;z-index:50;display:grid;place-items:center;background:#07080c;color:#efe9d6;font:15px/1.4 ui-monospace,Consolas,monospace}
.elev p{margin:0;max-width:90vw;text-align:center}
.elev small{display:block;margin-top:6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#9aa0a6}
`;

export function abrirElevador({ aqui }) {
  let viagem = null;
  try { viagem = JSON.parse(armazem?.getItem(CHAVE) || 'null'); armazem?.removeItem(CHAVE); } catch { /* sem viagem */ }
  if (viagem && (viagem.para !== aqui || Date.now() - viagem.em > 60_000)) viagem = null;
  const destino = ANDARES[aqui] || { nome: document.title, rotulo: '' };

  if (!document.getElementById('elev-css')) { const s = document.createElement('style'); s.id = 'elev-css'; s.textContent = CSS; document.head.append(s); }
  const raiz = document.createElement('div');
  raiz.className = 'elev';
  raiz.setAttribute('role', 'status'); raiz.setAttribute('aria-live', 'polite');
  raiz.innerHTML = `<p><span id="elev-etapa">Carregando…</span><small>${esc(destino.rotulo ? `${destino.rotulo} · ` : '')}${esc(destino.nome)}</small></p>`;
  document.body.append(raiz);
  const texto = raiz.querySelector('#elev-etapa');
  let fechado = false;

  function etapa(t, progresso = null) {
    if (fechado) return;
    texto.textContent = `${t}${progresso != null ? ` ${Math.round(progresso * 100)}%` : ''}…`;
  }
  function fechar() {
    if (fechado) return;
    fechado = true;
    raiz.remove();
  }
  async function pronto() { fechar(); }

  return { etapa, pronto, fechar, viagem };
}

function esc(v) { return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
