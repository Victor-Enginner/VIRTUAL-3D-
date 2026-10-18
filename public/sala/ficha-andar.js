// Ficha do agente e cliques da cena, iguais em TODOS os andares (antes só o Paraíso tinha; no 10 e no 2 não dava para abrir a ficha
// nem clicar na maquete da Torre, então só o botão do topo trocava de andar). Dados: GET /api/agente/:id/ficha (quem é, como funciona
// o agente em andares/<andar>/agentes/<id>.md e os últimos eventos do runtime) e o Cérebro (ui/cerebro.js).
import * as THREE from 'three';
import { ligarCerebro, pararCerebro } from '../ui/cerebro.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lista = (titulo, itens) => (itens?.length ? `<section class="vidro"><h3>${esc(titulo)}</h3><ul class="lista">${itens.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>` : '');
const horaDe = (iso) => { try { return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
// perguntas deste agente esperando o Victor (a caixa do prédio guarda a lista, ui/caixa.js)
const esperando = (id) => (window.__caixa?.estado?.dados?.abertas || []).filter((p) => p.agente?.id === id).length;

// painel/conteudo/fechar: elementos do HTML (#ficha, #ficha-conteudo, #fechar-ficha) · agentes(): [{id,nome,papel,epiteto,cor,status,tarefa}]
// rotuloStatus(ag): texto do estado · torre: o HUD da Torre (fecha a ficha ao abrir e vice-versa)
export function montarFicha({ painel, conteudo, fechar, agentes, rotuloStatus, torre, btnTorre = null }) {
  let aberta = null;
  const fecharFicha = () => { aberta = null; pararCerebro(); painel.hidden = true; };
  fechar.addEventListener('click', fecharFicha);

  async function abrir(id) {
    const ag = agentes().find((a) => a.id === id);
    if (!ag) return;
    aberta = id;
    if (torre?.aberto()) { torre.fechar(); btnTorre?.setAttribute('aria-expanded', 'false'); }
    let f = null;
    try { f = await (await fetch(`/api/agente/${encodeURIComponent(id)}/ficha`)).json(); } catch { /* sem servidor: só o que o andar.json trouxe */ }
    if (aberta !== id) return; // outro agente foi aberto enquanto carregava
    const c = f?.como_funciona;
    painel.style.setProperty('--cor', ag.cor || '#888');
    conteudo.innerHTML = `
      <div class="cabeca"><div class="avatar" aria-hidden="true">${esc(ag.nome.charAt(0).toUpperCase())}</div><div><h2>${esc(ag.nome)}</h2><p class="papel">${esc(ag.papel)}${f?.gerente ? ' · gerente do andar' : ''}</p></div></div>
      <p class="funcao">${esc(c?.descricao || ag.epiteto || '')}</p>
      <span class="estado"><i></i>${esc(rotuloStatus(ag))}</span>
      <button type="button" class="btn" data-falar>${esperando(ag.id) ? `Responder ${esperando(ag.id)} pergunta${esperando(ag.id) > 1 ? 's' : ''} de ${esc(ag.nome)}` : `Falar com ${esc(ag.nome)}`}</button>
      ${c ? lista('O que ele faz', c.missao) + lista('Como funciona, passo a passo', c.processo) + lista('O que entrega', c.entregaveis) + lista('Regras que não quebra', c.regras)
        + `<section class="vidro"><h3>O que ele não pode fazer</h3><p class="proibido">${c.proibido.map((x) => esc(x.replaceAll('_', ' '))).join(' · ') || 'nada declarado'}</p></section>`
        : '<section class="vidro"><h3>Sem descrição ainda</h3><p class="proibido">Este agente ainda não tem o arquivo de descrição (andares/&lt;andar&gt;/agentes).</p></section>'}
      <section class="vidro cerebro"><h3>Cérebro</h3><canvas id="cerebro" width="320" height="240" role="img" aria-label="Grafo do que o agente fez de verdade"></canvas><p class="nota-agenda" id="cerebro-legenda">Lendo a atividade real…</p></section>
      <section class="vidro"><h3>Últimos eventos</h3><ol class="feed">${(f?.eventos || []).map((e) => `<li><time>${esc(horaDe(e.ts))}</time><span>${esc(e.msg)}</span></li>`).join('') || '<li><span>Nada ainda.</span></li>'}</ol></section>`;
    conteudo.querySelector('[data-falar]')?.addEventListener('click', () => window.__caixa?.abrir({ alvo: id })); // abre a caixa do prédio já falando com ele
    painel.hidden = false;
    painel.scrollTop = 0;
    ligarCerebro(id);
  }
  return { abrir, fechar: fecharFicha, aberta: () => aberta };
}

// Cliques da cena, os mesmos de todo andar: no agente abre a ficha; na MAQUETE DA TORRE (a mesa da sala de reunião) abre a Torre,
// de onde se troca de andar. Arrastar a câmera (mais de 4 movimentos) não conta como clique.
export function ligarCliques({ renderer, camera, objetos, maquete, torre, btnTorre, ficha }) {
  const raio = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
  let arrasto = 0;
  renderer.domElement.addEventListener('pointerdown', () => { arrasto = 0; });
  renderer.domElement.addEventListener('pointermove', () => { arrasto++; });
  renderer.domElement.addEventListener('pointerup', (ev) => {
    if (arrasto > 4) return;
    const r = renderer.domElement.getBoundingClientRect();
    ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raio.setFromCamera(ponteiro, camera);
    const hit = raio.intersectObjects([...objetos(), maquete], true)[0];
    if (hit && torre.ehMaquete(hit.object)) { ficha.fechar(); torre.abrir(); btnTorre?.setAttribute('aria-expanded', 'true'); return; }
    let o = hit?.object;
    while (o && !o.userData.id) o = o.parent;
    if (o) ficha.abrir(o.userData.id);
  });
}

// botão "Torre" do topo: abre ou fecha, e a ficha aberta fecha para não sobrepor
export function ligarBotaoTorre({ btn, torre, ficha }) {
  btn.addEventListener('click', () => {
    if (torre.aberto()) { torre.fechar(); btn.setAttribute('aria-expanded', 'false'); } else { ficha.fechar(); torre.abrir(); btn.setAttribute('aria-expanded', 'true'); }
  });
}
