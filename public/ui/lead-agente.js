// Janela do agente: clicar num lead no CRM abre o agente que está com ele, explicando em primeira pessoa o que é o lead,
// por que vale a pena e como abordar, com as ações daquele momento (escrever, refinar, aprovar, abrir o WhatsApp, marcar enviado).
// Tudo é montado a partir dos fatos gravados (regra, sem modelo): o agente não inventa nada. Nada se move sozinho e nada é
// enviado daqui; o WhatsApp abre com o texto pronto e quem aperta enviar é você.
import { api, esc } from './util.js';

const DONO = {
  descoberto: 'atlas', auditado: 'nova', qualificado: 'maia', mensagem: 'maia', aprovado: 'leo', enviado: 'leo',
  respondeu: 'leo', sem_resposta: 'leo', fechado: 'alva', perdido: 'nova', descartado: 'nova', sem_contato: 'atlas', nao_contatar: 'leo',
};

// Como abordar, por ângulo. São conselhos de conversa, não fatos sobre o lead.
const CONDUTA = {
  ser_encontrado: ['Fale de ser achado por quem procura no Google, não do site em si.', 'Ofereça mostrar um exemplo pronto; não critique o negócio.'],
  independencia: ['Eles dependem de rede social ou plataforma: mostre que um site é deles e não muda com o algoritmo.', 'Cite o Instagram/iFood como ponto de partida, não como erro.'],
  modernizar: ['O site existe, mas está ruim: aponte UM problema concreto que o Atlas mediu.', 'Evite jargão técnico; fale do cliente que desiste no celular.'],
  reputacao: ['A nota no Google é o gancho: um site à altura das avaliações.', 'Elogie a nota primeiro; a proposta vem depois.'],
  recuperar: ['O endereço do site está quebrado: avise com cuidado, é um favor antes de ser venda.', 'Ofereça devolver o site ao ar rápido.'],
};

function fala(l, agentes, abordagens) {
  const d = typeof l.decisao === 'string' ? JSON.parse(l.decisao || 'null') : l.decisao;
  const angulo = d?.answers?.abordagem?.choice;
  const nota = l.rating ? `nota ${String(l.rating).replace('.', ',')} no Google${l.avaliacoes ? ` com ${l.avaliacoes} avaliações` : ''}` : 'sem nota no Google';
  const partes = [`${esc(l.nome)} é ${esc((l.categoria || 'negócio').toLowerCase())} em ${esc(l.cidade)}${l.uf ? `-${esc(l.uf)}` : ''}, ${nota}.`];
  if (l.situacao_rotulo) partes.push(`O Atlas mediu: <b>${esc(l.situacao_rotulo.toLowerCase())}</b>.`);
  if (l.score != null && !['descartado', 'sem_contato'].includes(l.etapa)) partes.push(`A Nova deu prioridade <b>${esc(l.score)}</b>${angulo && abordagens[angulo] ? ` e escolheu a abordagem: “${esc(abordagens[angulo])}”` : ''}.`);
  if (l.etapa === 'descartado' && l.motivo) partes.push(`Ficou de fora: ${esc(l.motivo)}.`);
  const proximo = {
    qualificado: 'Ainda não escrevi a mensagem. Posso escrever agora para você ler.',
    mensagem: 'A mensagem está pronta. Leia, ajuste se quiser e aprove, ou peça outra versão com outro ângulo.',
    aprovado: 'Está na fila. Abra o WhatsApp, envie você mesmo e volte para marcar “Já enviei”.',
    enviado: 'Já foi enviada. Quando responderem, marque aqui para eu acompanhar.',
    respondeu: 'Respondeu! Siga a conversa no WhatsApp e registre se fechou ou não.',
  }[l.etapa];
  if (proximo) partes.push(proximo);
  return { texto: partes.join(' '), angulo, permitidos: d?.angulos_permitidos || [] };
}

// Retrato real do agente (mesma imagem da aba Agentes, recortada no rosto); sem retrato fica a letra.
// O selo "IA" fica sempre visível: é um agente, não uma pessoa.
const ROSTO = { alva: [0.55, 0.32], atlas: [0.53, 0.35], nova: [0.51, 0.31], maia: [0.54, 0.32], leo: [0.55, 0.34] };
let identidade = null;
async function retrato(id, nome) {
  identidade ??= await api('/api/agentes/identidade').catch(() => ({}));
  const i = identidade?.agentes?.[id];
  const tipo = i?.icone ? 'icone' : i?.retrato ? 'retrato' : null;
  if (!tipo) return `<span class="la-letra">${esc(nome[0])}</span>`;
  const [fx, fy] = tipo === 'retrato' && ROSTO[id] ? ROSTO[id] : [0.5, 0.3];
  return `<img src="/api/agentes/${id}/${tipo}" alt="" style="--fx:${fx};--fy:${fy}">`;
}

// O que a Maia faz, na ordem em que o servidor faz: lê os fatos, escreve, confere contra os fatos e grava.
// O servidor responde de uma vez; as etapas avançam enquanto ele trabalha e só "Entregando" fecha quando a resposta chega.
const ETAPAS_MAIA = [
  ['pensando', 'Pensando', 'lendo os fatos e o ângulo da Nova'],
  ['escrevendo', 'Escrevendo', 'rascunho com o modelo local'],
  ['melhorando', 'Melhorando', 'conferindo contra os fatos; texto que contradiz é recusado'],
  ['entregando', 'Entregando', 'gravando a mensagem para você ler'],
];
const calmo = () => document.documentElement.dataset.calmo === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;

function mostrarRaciocinio(alvo) {
  alvo.hidden = false;
  alvo.innerHTML = `<ol class="la-passos">${ETAPAS_MAIA.map(([k, r, d]) => `<li data-passo="${k}"><i aria-hidden="true"></i><span><b>${r}</b><small>${d}</small></span></li>`).join('')}</ol>`;
  const itens = [...alvo.querySelectorAll('li')];
  let atual = 0;
  const marcar = (n) => itens.forEach((li, i) => { li.dataset.estado = i < n ? 'feito' : i === n ? 'ativo' : 'espera'; });
  marcar(0);
  alvo.scrollIntoView({ block: 'nearest', behavior: calmo() ? 'auto' : 'smooth' });
  // Só "Pensando" → "Escrevendo" avança no relógio; conferir e gravar acontecem no servidor e só são marcados quando ele responde.
  const relogios = [setTimeout(() => { if (atual === 0) { atual = 1; marcar(1); } }, 1400)];
  const inicio = Date.now();
  const nota = document.createElement('p');
  nota.className = 'la-tempo';
  alvo.append(nota);
  const tique = setInterval(() => {
    const s = Math.round((Date.now() - inicio) / 1000);
    nota.textContent = s < 12 ? `${s} s` : `${s} s · o modelo local (4B) está sendo carregado do disco; da próxima vez é rápido`;
  }, 1000);
  const parar = () => { relogios.forEach(clearTimeout); clearInterval(tique); };
  return {
    entregar() { parar(); marcar(2); setTimeout(() => marcar(3), calmo() ? 0 : 350); setTimeout(() => marcar(4), calmo() ? 0 : 700); nota.textContent = `${Math.round((Date.now() - inicio) / 1000)} s`; },
    falhou(msg) { parar(); itens[atual].dataset.estado = 'erro'; itens[atual].querySelector('small').textContent = msg; },
  };
}

// a mensagem nova aparece como se fosse digitada (uma vez, por causa do seu clique); no modo calmo aparece inteira
function revelar(campo, texto) {
  if (!campo) return;
  if (calmo()) { campo.value = texto; return; }
  const inicio = performance.now(), dur = Math.min(1400, 12 * texto.length);
  const passo = (t) => { const n = Math.ceil(texto.length * Math.min(1, (t - inicio) / dur)); campo.value = texto.slice(0, n); if (n < texto.length) requestAnimationFrame(passo); };
  campo.value = ''; requestAnimationFrame(passo);
}

function avisosDoLead(l) {
  const a = [];
  if (l.telefone_tipo === 'fixo') a.push('O número é fixo: pode não ter WhatsApp. Confira no Maps antes ou ligue.');
  if (!l.telefone) a.push('Sem telefone: não dá para abordar por WhatsApp.');
  return a;
}

export async function abrirLeadAgente(id, { aoMudar, revelarMensagem = false } = {}) {
  const [{ lead: l }, estado] = await Promise.all([api(`/api/leads/${encodeURIComponent(id)}`), api('/api/estado')]);
  const chave = DONO[l.etapa] || 'alva';
  const ag = estado.agentes?.[chave] || { nome: chave, papel: '' };
  const { texto, angulo, permitidos } = fala(l, estado.agentes, estado.abordagens || {});
  const conduta = CONDUTA[angulo] || [];
  const avisos = avisosDoLead(l);
  const podeEditar = ['mensagem'].includes(l.etapa);
  const foto = await retrato(chave, ag.nome);

  const dlg = document.createElement('dialog');
  dlg.className = 'la';
  dlg.setAttribute('aria-labelledby', 'la-nome');
  dlg.style.setProperty('--ag', `var(--ag-${chave}, var(--acento))`);
  dlg.innerHTML = `
    <header class="la-topo">
      <div><p class="la-etapa">${esc(estado.nichos?.[l.nicho] || l.categoria || '')} · ${esc(l.cidade)}${l.uf ? `-${esc(l.uf)}` : ''}</p>
        <h2 id="la-nome">${esc(l.nome)}</h2></div>
      <button class="btn icone fantasma" data-fechar aria-label="Fechar (Esc)"><svg class="ic" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <section class="la-agente" aria-label="${esc(ag.nome)} explica este lead">
      <div class="la-avatar" aria-hidden="true">${foto}<b class="la-ia" title="Agente de inteligência artificial">IA</b></div>
      <div class="la-balao"><p class="la-quem"><b>${esc(ag.nome)}</b> <span>${esc(ag.papel || '')}</span></p><p>${texto}</p></div>
    </section>
    ${conduta.length || avisos.length ? `<section class="la-conduta"><h3>Como se comportar</h3><ul>
      ${avisos.map((t) => `<li class="la-aviso">${esc(t)}</li>`).join('')}${conduta.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
    <section class="la-msg">
      <h3>Mensagem</h3>
      ${l.mensagem ? `<textarea id="la-texto" rows="6" ${podeEditar ? '' : 'readonly'} aria-label="Mensagem para o WhatsApp">${esc(l.mensagem)}</textarea>`
        : '<p class="la-vazio">Ainda não há mensagem.</p>'}
      ${permitidos.length > 1 && ['qualificado', 'mensagem'].includes(l.etapa) ? `<label class="la-angulo">Abordagem
        <select id="la-angulo">${permitidos.map((k) => `<option value="${esc(k)}"${k === angulo ? ' selected' : ''}>${esc(estado.abordagens?.[k] || k)}</option>`).join('')}</select></label>` : ''}
      <div class="la-raciocinio" id="la-raciocinio" aria-live="polite" hidden></div>
      <p class="la-status" id="la-status" role="status"></p>
    </section>
    <footer class="la-acoes">
      ${l.maps_url ? `<a class="btn fantasma" href="${esc(l.maps_url)}" target="_blank" rel="noopener noreferrer">Ver no Maps</a>` : ''}
      <a class="btn fantasma" href="/#lead=${encodeURIComponent(l.id)}">Ficha completa</a>
      <span class="la-espaco"></span>
      ${l.etapa === 'qualificado' ? '<button class="btn primario" id="la-escrever">Pedir para a Maia escrever</button>' : ''}
      ${l.etapa === 'mensagem' ? '<button class="btn" id="la-refinar">Refinar proposta</button><button class="btn primario" id="la-aprovar">Aprovar envio</button>' : ''}
      ${l.etapa === 'aprovado' && l.wa_link ? `<a class="btn primario" id="la-wa" href="${esc(l.wa_link)}" target="_blank" rel="noopener noreferrer">Abrir no WhatsApp</a><button class="btn" id="la-enviei">Já enviei</button>` : ''}
      ${l.etapa === 'enviado' ? '<button class="btn primario" id="la-respondeu">Respondeu</button>' : ''}
    </footer>`;
  document.body.append(dlg);
  const $ = (s) => dlg.querySelector(s);
  const status = (t) => { $('#la-status').textContent = t; };
  const fechar = () => { dlg.close(); };
  dlg.addEventListener('close', () => dlg.remove());
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-fechar]')) fechar(); });

  async function agir(botao, fazer, pronto) {
    botao.setAttribute('aria-busy', 'true'); botao.disabled = true;
    try { await fazer(); status(pronto); aoMudar?.(); fechar(); abrirLeadAgente(id, { aoMudar }); }
    catch (e) { status(e.message); botao.removeAttribute('aria-busy'); botao.disabled = false; }
  }
  async function refinar(botao) {
    dlg.querySelectorAll('.la-acoes button').forEach((b) => { b.disabled = true; });
    botao.setAttribute('aria-busy', 'true');
    dlg.classList.add('pensando');
    const r = mostrarRaciocinio($('#la-raciocinio'));
    try {
      const res = await api(`/api/leads/${encodeURIComponent(id)}/refinar`, { angulo: $('#la-angulo')?.value || undefined });
      r.entregar();
      status(res.mensagem_origem === 'modelo' ? 'Mensagem escrita e conferida.' : 'O modelo errou um fato; usei o texto pronto.');
      aoMudar?.();
      setTimeout(() => { fechar(); abrirLeadAgente(id, { aoMudar, revelarMensagem: true }); }, calmo() ? 0 : 900);
    } catch (e) {
      r.falhou(e.message); status(e.message); dlg.classList.remove('pensando');
      dlg.querySelectorAll('.la-acoes button').forEach((b) => { b.disabled = false; }); botao.removeAttribute('aria-busy');
    }
  }
  $('#la-escrever')?.addEventListener('click', (e) => refinar(e.currentTarget));
  $('#la-refinar')?.addEventListener('click', (e) => refinar(e.currentTarget));
  $('#la-aprovar')?.addEventListener('click', (e) => agir(e.currentTarget, () => api(`/api/leads/${encodeURIComponent(id)}/aprovar`, { texto: $('#la-texto').value }), 'Aprovado'));
  $('#la-enviei')?.addEventListener('click', (e) => agir(e.currentTarget, () => api(`/api/leads/${encodeURIComponent(id)}/enviado-manual`, {}), 'Marcado como enviado'));
  $('#la-respondeu')?.addEventListener('click', (e) => agir(e.currentTarget, () => api(`/api/leads/${encodeURIComponent(id)}/respondeu`, {}), 'Marcado como respondeu'));
  if (['qualificado', 'mensagem'].includes(l.etapa)) api('/api/maia/aquecer', {}).catch(() => {});
  dlg.showModal();
  if (revelarMensagem && l.mensagem) revelar($('#la-texto'), l.mensagem);
}
