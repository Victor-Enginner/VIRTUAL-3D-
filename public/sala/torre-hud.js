// HUD da Torre (docs/estudos/22-torre-de-agentes.md): clicar na maquete da mesa de reunião abre o prédio.
// Esquerda: o elevador (13 andares, cobertura no topo). Direita: o andar escolhido — gerente, 4 agentes, o que fazem.
// O andar escolhido acende na própria maquete (faixa fixa, sem piscar: conforto sensorial, docs/ACESSIBILIDADE.md).
// Só busca /api/torre com o HUD aberto: fechado, custo zero.
import * as THREE from 'three';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS = { ativo: 'Ativo', em_construcao: 'Em construção', livre: 'Livre' };
const ESTADO_AGENTE = { trabalhando: 'Trabalhando', ocioso: 'Na mesa', pausado: 'Pausado', 'a definir': 'A definir', desconhecido: '—' };

export function criarHudTorre({ maquete, painel, total = 13 }) {
  let dados = null, escolhido = null, timer = null, faixa = null, geo = null;

  // ---------- destaque na maquete: uma faixa na altura do andar escolhido
  function medir() {
    if (geo || !maquete.children.length) return geo;
    const rot = maquete.rotation.y;
    maquete.rotation.y = 0; maquete.updateMatrixWorld(true);
    const caixa = new THREE.Box3().setFromObject(maquete);
    maquete.rotation.y = rot; maquete.updateMatrixWorld(true);
    const tam = caixa.getSize(new THREE.Vector3()), centro = caixa.getCenter(new THREE.Vector3());
    const local = maquete.worldToLocal(centro.clone());
    // o primeiro ~14% da altura é a base de mármore e o térreo; o resto se divide pelos andares
    const base = tam.y * 0.14, alturaAndar = (tam.y - base) / total;
    geo = { tam, local, base, alturaAndar, minY: local.y - tam.y / 2 };
    return geo;
  }
  function acender(andar) {
    const g = medir(); if (!g) return;
    if (!faixa) {
      const forma = new THREE.BoxGeometry(g.tam.x * 1.08, g.alturaAndar * 0.92, g.tam.z * 1.08);
      faixa = new THREE.Group();
      faixa.add(new THREE.Mesh(forma, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false })));
      faixa.add(new THREE.LineSegments(new THREE.EdgesGeometry(forma), new THREE.LineBasicMaterial()));
      faixa.renderOrder = 5;
      maquete.add(faixa);
    }
    const cor = new THREE.Color(andar.cor || (andar.status === 'livre' ? '#64748b' : '#a3e635'));
    faixa.children.forEach((m) => m.material.color.copy(cor));
    faixa.position.set(g.local.x, g.minY + g.base + (andar.numero - 0.5) * g.alturaAndar, g.local.z);
    faixa.visible = true;
  }

  // ---------- painel
  const agenteHtml = (a) => `<li class="th-agente" style="--cor:${esc(a.cor || '#94a3b8')}">
      <b>${esc(a.nome || a.papel)}</b><span>${esc(a.nome ? a.papel : 'nome a definir')}</span>
      <em class="th-estado th-${esc(String(a.status).replace(/\s/g, '-'))}">${esc(ESTADO_AGENTE[a.status] || a.status)}</em>
      ${a.tarefa ? `<small>${esc(typeof a.tarefa === 'object' ? JSON.stringify(a.tarefa) : a.tarefa)}</small>` : ''}${a.fila ? `<small>${a.fila} na fila</small>` : ''}</li>`;
  function detalhe(a) {
    if (a.status === 'livre') return `<h3>${esc(a.rotulo)}</h3><p class="th-vazio">Andar livre: vaga para a próxima empresa de agentes.<br>Criar um andar = registrar <code>andares/&lt;id&gt;/andar.json</code> com 1 gerente + 4 agentes.</p>`;
    const r = a.resumo;
    return `<p class="th-sobre">${esc(a.rotulo)} · ${a.tipo === 'cliente' ? 'Cliente' : 'Pessoal'}</p>
      <h3>${esc(a.nome)}</h3><p>${esc(a.missao)}</p>
      ${r ? `<dl class="th-numeros"><div><dt>Leads (sessão / total)</dt><dd>${r.leads} / ${r.leads_total ?? "?"}</dd></div><div><dt>Para aprovar</dt><dd>${r.para_aprovar}</dd></div><div><dt>Enviados hoje</dt><dd>${r.enviados_hoje}/${r.limite}</dd></div><div><dt>Responderam</dt><dd>${r.responderam}</dd></div></dl>` : ''}
      <h4>Gerente</h4><ul class="th-agentes">${agenteHtml({ ...a.gerente, status: a.gerente?.nome ? 'ativo' : 'a definir' })}</ul>
      <h4>Agentes</h4><ul class="th-agentes">${a.agentes.map(agenteHtml).join('')}</ul>
      <div class="th-acoes">${a.cena ? `<button class="btn" data-th="entrar">Entrar no andar</button>` : `<span class="th-vazio">Em construção${a.repositorio ? ` · ${esc(a.repositorio)}` : ''}</span>`}
      ${a.mezanino ? `<a class="btn" href="${esc(a.mezanino.cena)}">↑ ${esc(a.mezanino.nome)}</a>` : ''}</div>`;
  }
  function desenhar() {
    if (!dados) return;
    const atual = dados.andares.find((a) => a.numero === escolhido) || dados.andares[0];
    escolhido = atual.numero;
    const g = dados.gerente_empresa;
    painel.querySelector('#th-conteudo').innerHTML = `
      <header class="th-topo"><p class="th-sobre">A Torre</p><h2>Prédio de agentes</h2>
        <p class="th-gerente" style="--cor:${esc(g.cor)}"><b>${esc(g.nome)}</b> · ${esc(g.cargo)} — vê ${esc(g.ve)}</p></header>
      <div class="th-corpo">
        <ol class="th-elevador" aria-label="Andares">${dados.andares.map((a) => `<li><button data-andar="${a.numero}" aria-current="${a.numero === escolhido}" style="--cor:${esc(a.cor || '#475569')}" class="th-${a.status}">
          <span class="th-num">${a.numero === 13 ? '◆' : a.numero}</span><span class="th-nome">${esc(a.nome || 'Livre')}</span><span class="th-pill">${STATUS[a.status] || a.status}</span></button></li>`).join('')}</ol>
        <section class="th-detalhe" aria-live="polite">${detalhe(atual)}</section>
      </div>`;
    acender(atual);
  }
  async function carregar() {
    try { dados = await (await fetch('/api/torre')).json(); desenhar(); } catch { /* servidor fora: mantém o último */ }
  }

  painel.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-andar]');
    if (b) { escolhido = +b.dataset.andar; desenhar(); return; }
    if (ev.target.closest('[data-th="entrar"]')) fechar(); // a cobertura é esta própria sala
    if (ev.target.closest('#fechar-torre')) fechar();
  });
  painel.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') fechar();
    if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
      ev.preventDefault();
      escolhido = Math.max(1, Math.min(total, escolhido + (ev.key === 'ArrowUp' ? 1 : -1)));
      desenhar(); painel.querySelector(`[data-andar="${escolhido}"]`)?.focus();
    }
  });

  function abrir() {
    painel.hidden = false;
    carregar();
    clearInterval(timer); timer = setInterval(carregar, 5000);
    painel.querySelector('#fechar-torre')?.focus();
  }
  function fechar() {
    painel.hidden = true;
    clearInterval(timer); timer = null;
    if (faixa) faixa.visible = false;
  }
  const ehMaquete = (obj) => { for (let o = obj; o; o = o.parent) if (o === maquete) return true; return false; };
  return { abrir, fechar, ehMaquete, aberto: () => !painel.hidden };
}
