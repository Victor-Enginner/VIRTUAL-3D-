// HUD da Torre (docs/estudos/22-torre-de-agentes.md): clicar na maquete da mesa de reunião abre o prédio.
// Esquerda: o elevador (11 andares, cobertura no topo). Direita: o andar escolhido — gerente, os agentes (quantos a função pedir), o que fazem.
// O andar escolhido acende na própria maquete (faixa fixa, sem piscar: conforto sensorial, docs/ACESSIBILIDADE.md).
// As janelas da maquete acendem pelo status real de cada andar (sala/luzes-predio.js), mesmo com o HUD fechado:
// fechado, busca /api/torre uma vez por minuto; aberto, a cada 5 s.
import * as THREE from 'three';
import { viajar } from '../ui/elevador.js';
import { iluminarMaquete, niveisDosAndares } from './luzes-predio.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS = { ativo: 'Ativo', em_construcao: 'Em construção', livre: 'Livre' };
const ESTADO_AGENTE = { trabalhando: 'Trabalhando', ocioso: 'Na mesa', pausado: 'Pausado', bloqueado: 'Bloqueado', falhou: 'Falhou', sem_sinal: 'Sem sinal', 'em construção': 'Em construção', 'a definir': 'A definir', desconhecido: '—' };
// números do resumo de cada tipo de andar (cada runtime mede coisas diferentes); valor ausente = "—", nunca "undefined"
const v = (x) => (x == null ? '—' : x);
function numeros(r) {
  if (!r) return '';
  const item = (rot, val) => `<div><dt>${rot}</dt><dd>${esc(String(val))}</dd></div>`;
  if (r.leads != null) return `<dl class="th-numeros">${item('Leads (sessão / total)', `${v(r.leads)} / ${v(r.leads_total)}`)}${item('Para aprovar', v(r.para_aprovar))}${item('Enviados hoje', `${v(r.enviados_hoje)}/${v(r.limite)}`)}${item('Responderam', v(r.responderam))}</dl>`;
  if (!r.ok) return `<p class="th-vazio">Último ciclo falhou: ${esc(r.erro || 'sem motivo registrado')}</p>`;
  // andar de vagas (6): os números dele são outros, então mostra os dele
  if (r.avaliados != null) return `<dl class="th-numeros">${item('Vagas avaliadas', v(r.avaliados))}${item('Novas', v(r.novos))}${item('Aderência alta', v(r.alta_aderencia))}</dl>`;
  return `<dl class="th-numeros">${item('Fichas', v(r.fichas))}${item('Para construir', v(r.construir))}${item('Prontos para você', v(r.produtos?.pronto_para_victor))}${item('Parados (com motivo)', v(r.parados?.length))}</dl>`;
}

export function criarHudTorre({ maquete, painel, total = 11 }) {
  let dados = null, escolhido = null, timer = null, faixa = null, geo = null;

  // ---------- destaque na maquete: uma faixa na altura EXATA do andar escolhido (medida das janelas do modelo)
  function medir() {
    if (geo || !maquete.children.length) return geo;
    const niveis = niveisDosAndares(maquete);
    if (!niveis) return null;
    const rot = maquete.rotation.y;
    maquete.rotation.y = 0; maquete.updateMatrixWorld(true);
    const caixa = new THREE.Box3().setFromObject(maquete);
    maquete.rotation.y = rot; maquete.updateMatrixWorld(true);
    const tam = caixa.getSize(new THREE.Vector3()), local = maquete.worldToLocal(caixa.getCenter(new THREE.Vector3()));
    geo = { tam, local, niveis, alturaAndar: niveis.length > 1 ? niveis[1] - niveis[0] : tam.y / total };
    return geo;
  }
  function acender(andar) {
    const g = medir(); if (!g || !g.niveis[andar.numero - 1]) return;
    if (!faixa) {
      const forma = new THREE.BoxGeometry(g.tam.x * 0.72, g.alturaAndar * 0.96, g.tam.z * 0.72);
      faixa = new THREE.Group();
      faixa.add(new THREE.Mesh(forma, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, depthWrite: false })));
      faixa.add(new THREE.LineSegments(new THREE.EdgesGeometry(forma), new THREE.LineBasicMaterial()));
      faixa.renderOrder = 5;
      maquete.add(faixa);
    }
    const cor = new THREE.Color(andar.cor || (andar.status === 'livre' ? '#64748b' : '#a3e635'));
    faixa.children.forEach((m) => m.material.color.copy(cor));
    faixa.position.set(g.local.x, g.niveis[andar.numero - 1], g.local.z);
    faixa.visible = true;
  }

  // ---------- painel
  const agenteHtml = (a) => `<li class="th-agente" style="--cor:${esc(a.cor || '#94a3b8')}">
      <b>${esc(a.nome || a.papel)}</b><span>${esc(a.nome ? a.papel : 'nome a definir')}</span>
      <em class="th-estado th-${esc(String(a.status).replace(/\s/g, '-'))}">${esc(ESTADO_AGENTE[a.status] || a.status)}</em>
      ${a.epiteto ? `<small class="th-epiteto">${esc(a.epiteto)}</small>` : ''}${a.tarefa ? `<small>${esc(typeof a.tarefa === 'object' ? JSON.stringify(a.tarefa) : a.tarefa)}</small>` : ''}${a.fila ? `<small>${a.fila} na fila</small>` : ''}</li>`;
  function detalhe(a) {
    if (a.status === 'livre') return `<h3>${esc(a.rotulo)}</h3><p class="th-vazio">Andar livre: vaga para a próxima empresa de agentes.<br>Criar um andar = registrar <code>andares/&lt;id&gt;/andar.json</code> com 1 gerente e os agentes que a função pedir.</p>`;
    const r = a.resumo;
    return `<p class="th-sobre">${esc(a.rotulo)} · ${a.tipo === 'cliente' ? 'Cliente' : 'Pessoal'}</p>
      <h3>${esc(a.nome)}</h3><p>${esc(a.missao)}</p>${a.cultura ? `<p class="th-sobre">${esc(a.cultura)}</p>` : ''}
      ${numeros(r)}
      <h4>Gerente</h4><ul class="th-agentes">${agenteHtml({ ...a.gerente, status: !a.gerente?.nome ? 'a definir' : a.gerente.status || (a.status === 'ativo' ? 'ativo' : 'em construção') })}</ul>
      <h4>Agentes</h4><ul class="th-agentes">${a.agentes.map(agenteHtml).join('')}</ul>
      ${a.runtime ? `<h4>Produtos para você</h4><div id="th-produtos" data-andar-id="${esc(a.id)}">${produtosCache[a.id] ?? '<p class="th-vazio">Lendo os produtos…</p>'}</div>` : ''}
      <div class="th-acoes">${a.cena ? `<button class="btn" data-th="entrar">Entrar no andar</button>` : `<span class="th-vazio">Em construção${a.repositorio ? ` · ${esc(a.repositorio)}` : ''}</span>`}
      ${a.mezanino ? `<a class="btn" href="${esc(a.mezanino.cena)}">↑ ${esc(a.mezanino.nome)}</a>` : ''}</div>`;
  }
  // ---------- produtos do andar (vídeo + Aprovar/Recusar). Só relê ao trocar de andar ou depois de uma decisão.
  const produtosCache = {};
  const ROTULO_PRODUTO = { pronto_para_victor: 'Pronto para você', aprovado_victor: 'Aprovado por você', recusado_victor: 'Recusado por você' };
  async function preencherProdutos(id) {
    let lista = [];
    try { lista = (await (await fetch(`/api/andar/${encodeURIComponent(id)}/produtos`)).json()).produtos || []; } catch { produtosCache[id] = '<p class="th-vazio">Sem resposta do servidor.</p>'; return; }
    const prontos = lista.filter((p) => p.status === 'pronto_para_victor'), decididos = lista.filter((p) => ROTULO_PRODUTO[p.status] && p.status !== 'pronto_para_victor');
    const parados = lista.filter((p) => !ROTULO_PRODUTO[p.status]).length;
    const cartao = (p) => `<li class="th-produto"><b>${esc(p.id)}</b><span>nota ${esc(String(p.nota ?? '—'))}</span>
      ${p.video ? `<video controls preload="metadata" src="/api/andar/${encodeURIComponent(id)}/produtos/${encodeURIComponent(p.id)}/video"></video>` : ''}
      ${p.decisao_pendente ? `<p class="th-vazio">Você ${p.decisao_pendente.decisao === 'aprovar' ? 'aprovou' : 'recusou'}: o gerente aplica no próximo ciclo.</p>`
        : `<input class="th-motivo" data-motivo="${esc(p.id)}" maxlength="300" placeholder="Motivo (opcional, ensina o analista)">
        <div class="th-acoes"><button class="btn" data-decidir="aprovar" data-pid="${esc(p.id)}">Aprovar</button><button class="btn" data-decidir="recusar" data-pid="${esc(p.id)}">Recusar</button></div>`}</li>`;
    produtosCache[id] = (prontos.length ? `<ul class="th-produtos">${prontos.map(cartao).join('')}</ul>` : '<p class="th-vazio">Nada esperando você agora.</p>')
      + (decididos.length ? `<p class="th-vazio">${decididos.map((p) => `${esc(p.id)}: ${ROTULO_PRODUTO[p.status]}`).join(' · ')}</p>` : '')
      + (parados ? `<p class="th-vazio">${parados} produto(s) parados ou em andamento, com o motivo no andar.</p>` : '');
    const alvo = painel.querySelector(`#th-produtos[data-andar-id="${id}"]`);
    if (alvo) alvo.innerHTML = produtosCache[id];
  }
  // enquanto você vê um vídeo ou escreve um motivo, o redesenho automático espera
  const emUso = () => [...painel.querySelectorAll('#th-produtos video')].some((v) => !v.paused) || painel.querySelector('#th-produtos')?.contains(document.activeElement);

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
          <span class="th-num">${a.numero === total ? '◆' : a.numero}</span><span class="th-nome">${esc(a.nome || 'Livre')}</span><span class="th-pill">${STATUS[a.status] || a.status}</span></button></li>`).join('')}</ol>
        <section class="th-detalhe" aria-live="polite">${detalhe(atual)}</section>
      </div>`;
    acender(atual);
    if (atual.runtime && !(atual.id in produtosCache)) preencherProdutos(atual.id);
  }
  // acende as janelas da maquete pelo status de cada andar (ativo / em construção / livre)
  let ultimoStatus = '';
  function iluminar() {
    if (!dados || !maquete.children.length) return;
    const status = Object.fromEntries(dados.andares.map((a) => [a.numero, a.status]));
    const chave = JSON.stringify(status);
    if (chave === ultimoStatus) return; // nada mudou: não reescreve as 175 janelas
    if (iluminarMaquete(maquete, status)) ultimoStatus = chave;
  }
  async function carregar() {
    try { dados = await (await fetch('/api/torre')).json(); iluminar(); if (!painel.hidden && !emUso()) desenhar(); } catch { /* servidor fora: mantém o último */ }
  }
  // com o HUD fechado, só as luzes precisam do status: 1 vez por minuto basta
  let timerLuzes = null;
  function ligarLuzes() { carregar(); clearInterval(timerLuzes); timerLuzes = setInterval(() => { if (painel.hidden) carregar(); }, 60_000); }

  painel.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-andar]');
    if (b) { escolhido = +b.dataset.andar; desenhar(); return; }
    const dec = ev.target.closest('[data-decidir]');
    if (dec) {
      const id = painel.querySelector('#th-produtos')?.dataset.andarId, pid = dec.dataset.pid;
      const motivo = painel.querySelector(`[data-motivo="${CSS.escape(pid)}"]`)?.value || null;
      dec.disabled = true;
      fetch(`/api/andar/${encodeURIComponent(id)}/produtos/${encodeURIComponent(pid)}/decisao`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decisao: dec.dataset.decidir, motivo }) })
        .then(async (r) => { if (!r.ok) throw new Error((await r.json()).erro); }).catch((e) => { dec.disabled = false; dec.textContent = `Erro: ${e.message}`; })
        .finally(() => preencherProdutos(id));
      return;
    }
    if (ev.target.closest('[data-th="entrar"]')) {
      // a cobertura é esta própria sala; os outros andares têm cena própria (ex.: andar 10 → /andar10.html)
      const andar = dados?.andares?.find((x) => x.numero === escolhido);
      if (andar?.cena && andar.cena !== location.pathname) { viajar(andar.cena); return; } // vai de elevador
      fechar();
    }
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
  return { abrir, fechar, ehMaquete, ligarLuzes, aberto: () => !painel.hidden };
}
