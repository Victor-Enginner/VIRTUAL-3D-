// Caixa do prédio, em TODAS as telas (montada pelo shell): o Victor fala com qualquer agente e os agentes perguntam a ele, sem conversa de chatbot.
//   · Pergunta do agente = texto curto + 3 caixinhas (as opções mais viáveis) + "ou digite" embaixo. Nada de parágrafo, nada de resposta livre de modelo.
//   · Comando = texto digitado ou falado → o agente entende uma opção fechada; se não tiver certeza, devolve as 3 mais prováveis e a saída de digitar.
// Servidor: GET /api/caixa, POST /api/agentes/:id/comando, POST /api/caixa/responder (src/rotas-caixa.mjs). Voz: ui/voz.js (só entrada, pelo microfone).
// Conforto (docs/ACESSIBILIDADE.md): sem som, sem animação, sem piscar; o selo é um número parado.
import { ligarVoz, vozDisponivel } from './voz.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICONE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg>';
const ICONE_MIC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4"/></svg>';
let montada = false;

export function montarCaixa() {
  if (montada || typeof document === 'undefined') return window.__caixa;
  montada = true;
  if (!document.querySelector('link[href="/ui/caixa.css"]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/ui/caixa.css'; document.head.append(l); }

  // foco: aberta pelo "Falar com X" da ficha de um agente, a caixa mostra só aquele agente (as perguntas dele ou as 3 opções dele)
  const estado = { aberta: false, alvo: null, foco: null, dados: { abertas: [], recentes: [], comandos: [], agentes: [] }, aviso: null };
  const aside = document.createElement('aside');
  aside.className = 'caixa'; aside.id = 'caixa'; aside.hidden = true; aside.setAttribute('aria-label', 'Falar com o prédio');
  aside.innerHTML = `
    <header class="caixa-topo"><h2 id="caixa-h">Falar com o prédio</h2><button type="button" class="caixa-todos" id="caixa-todos" hidden>Ver o prédio todo</button><button type="button" class="caixa-fechar" aria-label="Fechar" data-caixa-fechar>×</button></header>
    <div class="caixa-rolagem">
      <div id="caixa-resposta" class="caixa-resposta" aria-live="polite"></div>
      <section class="caixa-sec" id="caixa-perguntas" aria-live="polite"></section>
      <section class="caixa-sec" id="caixa-historico" aria-label="Pedidos recentes"></section>
    </div>
    <section class="caixa-sec caixa-falar" aria-label="Falar com um agente">
      <label class="caixa-rotulo" id="caixa-alvo-rotulo" for="caixa-alvo">Falar com</label>
      <select id="caixa-alvo" class="caixa-alvo"></select>
      <form id="caixa-form" class="caixa-form" autocomplete="off">
        <input id="caixa-texto" type="text" maxlength="300" placeholder='Ex.: "o que você está fazendo?", "pausar", "faça um vídeo sobre…"' aria-label="Comando para o agente">
        <button type="button" id="caixa-mic" class="caixa-mic" aria-label="Falar o comando">${ICONE_MIC}</button>
        <button type="submit" class="caixa-enviar">Enviar</button>
      </form>
      <p class="caixa-aviso" id="caixa-aviso" role="status"></p>
    </section>`;
  document.body.append(aside);
  const $ = (s) => aside.querySelector(s);

  // botão: dentro da barra de vidro das salas 3D (se houver) ou flutuante nas demais telas
  const botao = document.createElement('button');
  botao.type = 'button'; botao.setAttribute('aria-controls', 'caixa'); botao.setAttribute('aria-expanded', 'false'); botao.dataset.abrirCaixa = '';
  const acoes = document.querySelector('.cabecalho .acoes');
  if (acoes) { botao.className = 'btn caixa-btn-barra'; botao.innerHTML = `${ICONE}<span>Falar</span><b class="caixa-selo" hidden></b>`; acoes.prepend(botao); }
  else { botao.className = 'caixa-fab'; botao.setAttribute('aria-label', 'Falar com o prédio'); botao.title = 'Falar com o prédio ( / )'; botao.innerHTML = `${ICONE}<b class="caixa-selo" hidden></b>`; document.body.append(botao); }

  const selo = () => { const n = estado.dados.abertas.length; for (const b of document.querySelectorAll('.caixa-selo')) { b.textContent = n > 99 ? '99+' : n; b.hidden = !n; } botao.title = n ? `${n} pergunta(s) esperando você` : 'Falar com o prédio ( / )'; };

  const cartao = (c) => {
    if (!c) return '';
    if (c.tipo === 'pergunta') return perguntaHtml({ ...c.pergunta, agente: { ...c.agente, ...c.pergunta.agente_info } });
    return `<article class="cx-cartao cx-${esc(c.tipo)}"><h3>${esc(c.titulo || '')}</h3>${(c.linhas || []).map((l) => `<p>${esc(l)}</p>`).join('')}</article>`;
  };
  const avatar = (a) => `<span class="cx-avatar" style="background:${esc(a?.cor || '#64748b')}">${esc((a?.nome || '?')[0])}</span>`;
  // roteiro para ler antes de responder (pergunta do roteirista: contexto.linhas = uma frase por cena)
  const roteiroHtml = (linhas) => (linhas?.length ? `<details class="cx-roteiro" open><summary>Roteiro: ${linhas.length} cenas, leia antes de responder</summary><ol>${linhas.map((l) => `<li>${esc(l)}</li>`).join('')}</ol></details>` : '');
  function perguntaHtml(p) {
    const quem = p.agente || {};
    return `<article class="cx-pergunta" data-id="${esc(p.id)}" data-andar="${esc(p.andar?.id)}">
      <header>${avatar(quem)}<div><strong>${esc(quem.nome || p.agente)}</strong><small>${p.andar?.numero ? `andar ${esc(p.andar.numero)}` : esc(p.andar?.nome || '')}</small></div></header>
      <p class="cx-texto">${esc(p.texto)}</p>
      ${roteiroHtml(p.contexto?.linhas)}
      <div class="cx-opcoes">${p.opcoes.map((o) => `<button type="button" class="cx-opcao" data-opcao="${esc(o.id)}" title="${esc(o.efeito || '')}"><span>${esc(o.rotulo)}</span>${o.efeito ? `<small>${esc(o.efeito)}</small>` : ''}</button>`).join('')}</div>
      <form class="cx-digitar" autocomplete="off"><input type="text" maxlength="300" placeholder="ou digite outra coisa" aria-label="Resposta digitada"><button type="submit">Responder</button></form>
    </article>`;
  }

  // só redesenha o que mudou: o refresh de 8 s não pode apagar o que o Victor está digitando numa caixinha nem trocar o agente que ele escolheu
  const assinaturas = {};
  const trocar = (el, chave, html) => { if (assinaturas[chave] !== html) { assinaturas[chave] = html; el.innerHTML = html; } };
  // conversa com UM agente: as perguntas dele; sem pergunta, as 3 coisas que dá para pedir a ele com um clique
  function desenharFoco(ag) {
    const minhas = estado.dados.abertas.filter((p) => (p.agente?.id || p.agente) === ag.id);
    const atalhos = (ag.atalhos || []).map((o) => `<button type="button" class="cx-opcao" data-atalho="${esc(o.id)}"><span>${esc(o.rotulo)}</span></button>`).join('');
    trocar($('#caixa-perguntas'), 'perguntas', minhas.length ? minhas.map(perguntaHtml).join('')
      : `<article class="cx-pergunta cx-atalhos"><header>${avatar(ag)}<div><strong>${esc(ag.nome)}</strong><small>${esc(ag.papel || '')}${ag.andar?.numero ? ` · andar ${esc(ag.andar.numero)}` : ''}</small></div></header>
         <p class="cx-texto">O que você quer de mim agora?</p><div class="cx-opcoes">${atalhos}</div></article>`);
  }
  function desenhar() {
    const d = estado.dados;
    const foco = estado.foco && d.agentes.find((a) => a.id === estado.foco);
    $('#caixa-h').textContent = foco ? `Falar com ${foco.nome}` : 'Falar com o prédio';
    $('#caixa-todos').hidden = !foco;
    $('#caixa-alvo').hidden = Boolean(foco); $('#caixa-alvo-rotulo').hidden = Boolean(foco);
    $('#caixa-historico').hidden = Boolean(foco);
    if (foco) desenharFoco(foco);
    else trocar($('#caixa-perguntas'), 'perguntas', d.abertas.length
      ? `<h3 class="caixa-titulo">Esperando você <b>${d.abertas.length}</b></h3>${d.abertas.map(perguntaHtml).join('')}`
      : '<p class="caixa-vazio">Nenhum agente está esperando uma resposta sua.</p>');
    // seletor de agente, agrupado por andar; só os que existem de verdade
    const grupos = new Map();
    for (const a of d.agentes) { const k = a.andar?.id || '?'; if (!grupos.has(k)) grupos.set(k, { nome: a.andar?.numero ? `Andar ${a.andar.numero} · ${a.andar.nome}` : a.andar?.nome, itens: [] }); grupos.get(k).itens.push(a); }
    const seletor = $('#caixa-alvo');
    const atual = seletor.value || estado.alvo;
    const opcoes = [...grupos.values()].map((g) => `<optgroup label="${esc(g.nome)}">${g.itens.map((a) => `<option value="${esc(a.id)}"${a.status === 'em construção' ? ' disabled' : ''}>${esc(a.nome)} — ${esc(a.papel || '')}${a.status === 'em construção' ? ' (em construção)' : ''}</option>`).join('')}</optgroup>`).join('');
    if (assinaturas.alvos !== opcoes) {
      assinaturas.alvos = opcoes; seletor.innerHTML = opcoes;
      const padrao = d.agentes.find((a) => a.id === (atual || padraoDaPagina()));
      seletor.value = padrao ? padrao.id : (d.agentes.find((a) => a.id === 'alva') ? 'alva' : d.agentes[0]?.id || '');
    }
    const hist = [...d.comandos.map((c) => ({ ts: c.ts, html: `<li><b>${esc(c.agente_info?.nome || c.agente)}</b> · ${esc(c.texto)} <em class="cx-est cx-est-${esc(c.estado)}">${esc(c.estado.replace('_', ' '))}</em>${c.nota ? `<small>${esc(c.nota)}</small>` : ''}</li>` })),
      ...d.recentes.map((r) => ({ ts: r.resposta?.ts || r.ts, html: `<li><b>${esc(r.agente?.nome || r.agente)}</b> · ${esc(r.texto)} <em class="cx-est cx-est-feito">${r.estado === 'encerrada' ? `encerrada: ${esc(r.resposta?.motivo ?? '')}` : `você: ${esc(r.resposta?.opcao ? (r.opcoes.find((o) => o.id === r.resposta.opcao)?.rotulo ?? r.resposta.opcao) : r.resposta?.texto ?? '')}`}</em></li>` }))]
      .sort((a, b) => String(b.ts).localeCompare(String(a.ts))).slice(0, 6);
    trocar($('#caixa-historico'), 'historico', hist.length ? `<h3 class="caixa-titulo">Recentes</h3><ul class="caixa-lista">${hist.map((h) => h.html).join('')}</ul>` : '');
    selo(); marcar();
  }
  // "?" nos rótulos 3D (elementos com data-agente) de quem tem pergunta esperando; parado, sem piscar
  function marcar() {
    const n = new Map();
    for (const p of estado.dados.abertas) { const id = p.agente?.id; if (id) n.set(id, (n.get(id) || 0) + 1); }
    for (const el of document.querySelectorAll('[data-agente]')) { const q = n.get(el.dataset.agente); if (q) el.dataset.perguntas = String(q); else delete el.dataset.perguntas; }
  }
  // na sala de um andar, o padrão é o gerente daquele andar; nas outras telas, a Alva
  const padraoDaPagina = () => { const an = document.documentElement.dataset.andarId; return (an && estado.dados.agentes.find((a) => a.andar?.id === an && a.gerente)?.id) || 'alva'; };

  async function carregar() {
    try { estado.dados = await (await fetch('/api/caixa')).json(); desenhar(); }
    catch { $('#caixa-aviso').textContent = 'Sem resposta do servidor.'; }
  }
  const mostrar = (c) => { $('#caixa-resposta').innerHTML = cartao(c); aside.querySelector('.caixa-rolagem').scrollTop = 0; };
  async function post(url, corpo) {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || j.error || `erro ${r.status}`);
    return j;
  }
  async function enviar(texto, via = 'texto') {
    const t = String(texto || '').trim(); const alvo = $('#caixa-alvo').value;
    if (!t || !alvo) return;
    $('#caixa-aviso').textContent = 'Enviando…';
    try { const j = await post(`/api/agentes/${encodeURIComponent(alvo)}/comando`, { texto: t, via }); $('#caixa-texto').value = ''; $('#caixa-aviso').textContent = ''; mostrar(j.card); await carregar(); }
    catch (e) { $('#caixa-aviso').textContent = e.message; }
  }
  async function atalho(opcao) {
    $('#caixa-aviso').textContent = 'Enviando…';
    try { const j = await post(`/api/agentes/${encodeURIComponent(estado.foco)}/comando`, { opcao }); $('#caixa-aviso').textContent = ''; mostrar(j.card); await carregar(); }
    catch (e) { $('#caixa-aviso').textContent = e.message; }
  }
  async function responder(art, corpo) {
    try { const j = await post('/api/caixa/responder', { andar: art.dataset.andar, id: art.dataset.id, ...corpo }); mostrar(j.card); await carregar(); }
    catch (e) { $('#caixa-aviso').textContent = e.message; }
  }

  aside.addEventListener('click', (e) => {
    if (e.target.closest('[data-caixa-fechar]')) return fechar();
    if (e.target.closest('#caixa-todos')) { estado.foco = null; return desenhar(); }
    const at = e.target.closest('[data-atalho]'); if (at) return atalho(at.dataset.atalho);
    const op = e.target.closest('.cx-opcao'); if (op) responder(op.closest('.cx-pergunta'), { opcao: op.dataset.opcao });
  });
  aside.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'caixa-form') return enviar($('#caixa-texto').value);
    const art = e.target.closest('.cx-pergunta'); const t = art?.querySelector('input')?.value.trim();
    if (t) responder(art, { texto: t });
  });
  const voz = ligarVoz($('#caixa-mic'), { aoParcial: (t) => { $('#caixa-texto').value = t; }, aoFinal: (t) => enviar(t, 'voz'), aoErro: (m) => { $('#caixa-aviso').textContent = m; } });
  if (!vozDisponivel()) $('#caixa-mic').title = 'Este navegador não tem reconhecimento de voz (Chrome e Edge têm; Brave e Firefox não). Digite o comando.';

  function abrir({ alvo = null } = {}) {
    if (alvo) estado.alvo = alvo;
    estado.foco = alvo; // pelo botão "Falar" do topo (sem alvo) volta a ser a caixa do prédio inteiro
    assinaturas.perguntas = null; $('#caixa-resposta').innerHTML = '';
    estado.aberta = true; aside.hidden = false; botao.setAttribute('aria-expanded', 'true'); document.body.classList.add('caixa-aberta');
    carregar().then(() => {
      const seletor = $('#caixa-alvo');
      if (alvo && [...seletor.options].some((o) => o.value === alvo)) seletor.value = alvo;
      // com pergunta esperando, o foco fica nas caixinhas (e o teclado do celular não cobre a tela); sem pergunta, vai direto para o campo de comando
      if (alvo || !estado.dados.abertas.length) $('#caixa-texto').focus();
    });
  }
  function fechar() { estado.aberta = false; aside.hidden = true; botao.setAttribute('aria-expanded', 'false'); document.body.classList.remove('caixa-aberta'); voz?.parar(); botao.focus?.(); }
  botao.addEventListener('click', () => (estado.aberta ? fechar() : abrir()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && estado.aberta) fechar();
    if (e.key === '/' && !estado.aberta && !/^(input|textarea|select)$/i.test(e.target.tagName) && !e.target.isContentEditable) { e.preventDefault(); abrir(); }
  });
  // o selo atualiza sozinho (30 s fechada, 8 s aberta); sem som e sem piscar
  const ciclo = () => { carregar().finally(() => setTimeout(ciclo, estado.aberta ? 8000 : 30000)); };
  ciclo();

  window.__caixa = { abrir, fechar, carregar, enviar, marcar, get estado() { return estado; } };
  return window.__caixa;
}
