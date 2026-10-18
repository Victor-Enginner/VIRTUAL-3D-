// Duas peças reais de um andar, ligadas ao servidor (nada de dado de exemplo):
//   ligarEquipe: o botão "Ativar equipe / Pausar equipe" (GET/POST /api/andar/:id/equipe). Sem controle no andar, o botão fica desligado e diz por quê.
//   montarFerramentas: o botão redondo de ferramentas (canto do palco) que abre uma grade de ícones das ferramentas reais do andar
//                      (GET /api/andar/:id/ferramentas, com o estado "no ar" medido pelo servidor). Nada abre, toca ou pisca sozinho.
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function ligarEquipe({ btn, id, aoMudar = () => {} }) {
  const estado = { controlavel: false, ativa: false, get espera() { return this.controlavel && !this.ativa; } };
  const pintar = () => {
    btn.disabled = false;
    btn.textContent = estado.ativa ? 'Pausar equipe' : 'Ativar equipe';
    btn.title = estado.ativa ? 'Põe a equipe do andar em espera: ninguém começa ciclo novo até você ativar de novo' : 'A equipe sobe em espera e só faz o que você pedir. Ativar libera o andar para tomar iniciativa; nada é publicado sem a sua aprovação';
    btn.setAttribute('aria-pressed', String(estado.ativa));
    btn.classList.toggle('primario', !estado.ativa);
    aoMudar(estado);
  };
  try {
    const r = await (await fetch(`/api/andar/${encodeURIComponent(id)}/equipe`)).json();
    if (!r.controlavel) return estado; // o botão segue desligado, com o motivo que o HTML do andar já traz
    Object.assign(estado, { controlavel: true, ativa: r.ativa === true });
  } catch { return estado; }
  pintar();
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      const r = await (await fetch(`/api/andar/${encodeURIComponent(id)}/equipe`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ativa: !estado.ativa }) })).json();
      if (typeof r.ativa === 'boolean') estado.ativa = r.ativa;
    } catch { /* mantém o estado anterior */ }
    pintar();
  });
  return estado;
}

const ICONES = { // traços simples (24x24), um por tipo de ferramenta
  voz: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/>',
  imagem: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
  modelo: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  menu: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
  ferramenta: '<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2-2z"/>',
  agenda: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M8 3v4M16 3v4M3.5 10h17M8 14h3"/>',
  postar: '<path d="M21 3L10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3z"/>',
};

export function montarFerramentas({ palco, id }) {
  const raiz = document.createElement('div');
  raiz.className = 'ferramentas';
  raiz.innerHTML = `<button class="ferramentas-botao" id="btn-ferramentas" aria-expanded="false" aria-controls="ferramentas-painel" aria-label="Ferramentas do andar" title="Ferramentas do andar">
      <svg viewBox="0 0 24 24" aria-hidden="true">${ICONES.menu}</svg></button>
    <section class="ferramentas-painel" id="ferramentas-painel" hidden aria-label="Ferramentas do andar"><h2>Ferramentas</h2><div class="ferramentas-grade" id="ferramentas-grade"><p class="th-vazio">Conferindo o que está no ar…</p></div></section>`;
  palco.appendChild(raiz);
  const btn = raiz.querySelector('#btn-ferramentas'), painel = raiz.querySelector('#ferramentas-painel'), grade = raiz.querySelector('#ferramentas-grade');
  const carregar = async () => {
    grade.innerHTML = '<p class="th-vazio">Conferindo o que está no ar…</p>';
    try {
      const { ferramentas } = await (await fetch(`/api/andar/${encodeURIComponent(id)}/ferramentas`)).json();
      // três estados, todos reais: no ar (abre), desligada agora (medido na hora) e a ligar (planejada: o texto diz o que falta)
      const icone = (f) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[f.icone] || ICONES.ferramenta}</svg>`;
      const tile = (f) => f.planejada
        ? `<div class="ferramenta planejada" tabindex="0" title="${esc(f.para_que)} — ${esc(f.falta)}">${icone(f)}<strong>${esc(f.nome)}</strong><small>a ligar</small></div>`
        : `<a class="ferramenta ${f.no_ar ? 'no-ar' : 'desligada'}" ${f.no_ar ? `href="${esc(f.url)}" target="_blank" rel="noopener"` : 'aria-disabled="true" tabindex="0"'} title="${esc(f.para_que)}">${icone(f)}<strong>${esc(f.nome)}</strong><small>${f.no_ar ? 'no ar' : 'desligada agora'}</small></a>`;
      grade.innerHTML = ferramentas.length ? ferramentas.map(tile).join('') : '<p class="th-vazio">Este andar ainda não tem ferramentas registradas.</p>';
    } catch { grade.innerHTML = '<p class="th-vazio">Sem resposta do servidor.</p>'; }
  };
  btn.addEventListener('click', () => {
    const abrir = painel.hidden; painel.hidden = !abrir; btn.setAttribute('aria-expanded', String(abrir));
    if (abrir) carregar();
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !painel.hidden) { painel.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
  return raiz;
}
