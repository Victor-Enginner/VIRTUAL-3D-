// Cérebro do agente (pedido do Victor, 16/10/2026): um grafo do que o agente REALMENTE fez, nunca animação inventada.
// Ideia de proveniência do semantica (MIT): cada nó e cada ligação apontam para eventos com data; a "causa" é a registrada
// por quem gerou o evento (causa_id no Paraíso, passa_para na Fábrica), não uma dedução.
//   núcleo      = o agente
//   neurônio    = tipo de ação que ele executou (peso = quantas vezes na memória de 7 dias)
//   mundo       = lead / ficha em que ele mexeu
//   sinapse     = outro agente ligado por causa registrada (quem causou / para quem passou o trabalho)
//   capacidade  = habilidade declarada no contrato (agente/2); fica apagada: declaração não é evidência
//   pulso       = evento real dentro da janela "agora" (padrão 10 min). Sem pulso, o cérebro está quieto.
import fs from 'node:fs';
import path from 'node:path';

export const MEMORIA_MS = 7 * 86_400_000;
export const AGORA_MS = 10 * 60_000;
const MAX_MUNDO = 12;

// eventos do Paraíso (tabela eventos) no formato comum
export function eventosDoParaiso(db, id, desdeIso) {
  return db.prepare(`SELECT e.id, e.ts, e.tipo, e.msg, e.lead_id, l.nome AS lead_nome, c.agente AS causa_agente
      FROM eventos e LEFT JOIN leads l ON l.id = e.lead_id LEFT JOIN eventos c ON c.id = e.causa_id
      WHERE e.agente = ? AND e.ts >= ? ORDER BY e.id`).all(id, desdeIso)
    .map((e) => ({ ts: e.ts, tipo: e.tipo, msg: e.msg, mundo: e.lead_id ? { id: `lead:${e.lead_id}`, rotulo: e.lead_nome || e.lead_id } : null,
      sinapse: e.causa_agente && e.causa_agente !== id ? { agente: e.causa_agente, sentido: 'recebeu' } : null }));
}

// eventos de um andar com runtime próprio (<dir>/eventos.jsonl, gravado por src/runtime-andar.mjs)
export function eventosDoRuntime(dir, id, desdeIso) {
  let linhas = [];
  try { linhas = fs.readFileSync(path.join(dir, 'eventos.jsonl'), 'utf8').trim().split('\n'); } catch { return []; }
  const out = [];
  for (const l of linhas) {
    let e; try { e = JSON.parse(l); } catch { continue; }
    if (e.agente !== id || !e.em || e.em < desdeIso) continue;
    if (e.passa_para) out.push({ ts: e.em, tipo: 'passou_trabalho', msg: `passou para ${e.passa_para}: ${e.o ?? ''}`, mundo: null, sinapse: { agente: e.passa_para, sentido: 'passou' } });
    else if (e.produto) out.push({ ts: e.em, tipo: `produto_${e.status}`, msg: `${e.produto}: ${e.status}${e.motivo ? ` (${e.motivo})` : ''}`, mundo: { id: `ficha:${e.produto}`, rotulo: e.produto }, sinapse: null });
    else if (e.status) out.push({ ts: e.em, tipo: e.status, msg: e.tarefa || e.erro || e.status, mundo: null, sinapse: null });
  }
  return out;
}

export function montarCerebro({ id, eventos, habilidades = [], agora = Date.now(), janelaAgoraMs = AGORA_MS }) {
  const nos = new Map(), arestas = new Map();
  const no = (nid, tipo, rotulo) => { const n = nos.get(nid) || { id: nid, tipo, rotulo, peso: 0, ultimo: null }; nos.set(nid, n); return n; };
  const liga = (a, b) => { const k = `${a}>${b}`; arestas.set(k, { de: a, para: b, peso: (arestas.get(k)?.peso || 0) + 1 }); };
  const nucleo = no(`agente:${id}`, 'nucleo', id);
  for (const h of habilidades) no(`cap:${h.id}`, 'capacidade', h.descricao || h.id);
  const mundoVisto = new Map();
  for (const e of eventos) {
    const neuronio = no(`acao:${e.tipo}`, 'neuronio', e.tipo);
    neuronio.peso++; neuronio.ultimo = e.ts; nucleo.peso++; nucleo.ultimo = e.ts;
    liga(nucleo.id, neuronio.id);
    if (e.mundo) mundoVisto.set(e.mundo.id, { ...e.mundo, ts: e.ts, de: neuronio.id });
    if (e.sinapse) { const s = no(`agente:${e.sinapse.agente}`, 'sinapse', e.sinapse.agente); s.peso++; s.ultimo = e.ts; e.sinapse.sentido === 'passou' ? liga(neuronio.id, s.id) : liga(s.id, neuronio.id); }
  }
  // só as coisas do mundo mais recentes (o resto é memória longa, não cabe na tela)
  for (const m of [...mundoVisto.values()].sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, MAX_MUNDO)) {
    const n = no(m.id, 'mundo', m.rotulo); n.peso++; n.ultimo = m.ts; liga(m.de, m.id);
  }
  const limite = new Date(agora - janelaAgoraMs).toISOString();
  const pulsos = eventos.filter((e) => e.ts >= limite).slice(-40).map((e) => ({ ts: e.ts, no: `acao:${e.tipo}`, mundo: e.mundo?.id ?? null, sinapse: e.sinapse ? `agente:${e.sinapse.agente}` : null, msg: e.msg }));
  return {
    id, vivo: pulsos.length > 0, ultimo_evento: eventos.at(-1)?.ts ?? null, eventos_memoria: eventos.length,
    nos: [...nos.values()], arestas: [...arestas.values()], pulsos,
    janela: { memoria_dias: MEMORIA_MS / 86_400_000, agora_min: janelaAgoraMs / 60_000 },
  };
}
