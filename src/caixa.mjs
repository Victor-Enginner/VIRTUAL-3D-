// Caixa do prédio: o jeito de um agente falar com o Victor, e do Victor falar com um agente, SEM virar conversa de chatbot.
//   · Pergunta do agente = um texto curto + EXATAMENTE 3 opções (as mais viáveis) + a saída "digitar outra coisa". Nunca parágrafo.
//   · Comando do Victor = vira uma habilidade do contrato do agente (opções fechadas); se o agente não tem certeza, ele devolve uma pergunta de 3 opções.
// Mesmo desenho de decisoes.jsonl (runtime-andar.mjs): arquivos que só crescem, na pasta de runtime de cada andar. O andar é dono do que escreve
// (perguntas.jsonl); o Victor escreve só o que é dele (respostas.jsonl, comandos.jsonl). Isolamento entre andares (arXiv 2609.39146): ninguém lê a pasta do vizinho.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const LIMITE_TEXTO = 180;
export const LIMITE_ROTULO = 80;
export const LIMITE_DIGITADO = 300;
export const N_OPCOES = 3; // regra do Victor (18/10/2026): três caixinhas, e embaixo a opção de digitar

const arquivo = (dir, nome) => path.join(dir, nome);
function lerJsonl(arq) {
  try { return fs.readFileSync(arq, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; }
}
function anexar(dir, nome, obj) {
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(arquivo(dir, nome), `${JSON.stringify(obj)}\n`);
}
const idCurto = (texto, ts) => crypto.createHash('sha1').update(`${texto}|${ts}|${Math.random()}`).digest('hex').slice(0, 8);
const slug = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// ---- pergunta do agente
export function validarPergunta(p) {
  const erros = [];
  if (!p || typeof p !== 'object') return ['pergunta vazia'];
  if (!p.agente || typeof p.agente !== 'string') erros.push('falta o agente que pergunta');
  const t = String(p.texto ?? '').trim();
  if (!t) erros.push('pergunta sem texto'); else if (t.length > LIMITE_TEXTO) erros.push(`pergunta com ${t.length} caracteres (máximo ${LIMITE_TEXTO}): pergunta curta, não parágrafo`);
  const ops = p.opcoes;
  if (!Array.isArray(ops) || ops.length !== N_OPCOES) erros.push(`a pergunta precisa de exatamente ${N_OPCOES} opções (veio ${Array.isArray(ops) ? ops.length : 'nenhuma'})`);
  else {
    const ids = new Set();
    ops.forEach((o, i) => {
      const r = String(o?.rotulo ?? '').trim();
      if (!r) erros.push(`opção ${i + 1} sem rótulo`); else if (r.length > LIMITE_ROTULO) erros.push(`opção ${i + 1} com ${r.length} caracteres (máximo ${LIMITE_ROTULO})`);
      const id = o?.id ? slug(o.id) : slug(r);
      if (ids.has(id)) erros.push(`opção ${i + 1} repete o id "${id}"`); ids.add(id);
    });
  }
  return erros;
}

export function registrarPergunta(dir, p, agora = new Date()) {
  const erros = validarPergunta(p);
  if (erros.length) throw new Error(erros.join('; '));
  const ts = agora.toISOString();
  const registro = {
    id: `p${idCurto(p.texto, ts)}`, ts, agente: p.agente, texto: String(p.texto).trim(),
    // `valor` = identificador opaco da ação que a opção dispara (ex.: hab:rodar_ciclo); o `id` é só o rótulo curto para a tela
    opcoes: p.opcoes.map((o) => ({ id: o.id ? slug(o.id) : slug(o.rotulo), rotulo: String(o.rotulo).trim(), ...(o.valor ? { valor: String(o.valor).slice(0, 60) } : {}), ...(o.efeito ? { efeito: String(o.efeito).slice(0, 140) } : {}) })),
    ...(p.origem ? { origem: String(p.origem).slice(0, 60) } : {}), ...(p.contexto ? { contexto: p.contexto } : {}),
  };
  anexar(dir, 'perguntas.jsonl', registro);
  return registro;
}

// ---- resposta do Victor: uma das 3 opções OU texto digitado (nunca os dois), uma vez só
export function registrarResposta(dir, { id, opcao = null, texto = null }, agora = new Date()) {
  const p = lerJsonl(arquivo(dir, 'perguntas.jsonl')).find((x) => x.id === id);
  if (!p) throw Object.assign(new Error('pergunta não encontrada'), { status: 404 });
  const antes = lerJsonl(arquivo(dir, 'respostas.jsonl')).find((r) => r.id === id);
  if (antes) throw Object.assign(new Error(antes.encerrada_por ? 'esta pergunta já foi encerrada pelo agente' : 'esta pergunta já foi respondida'), { status: 409 });
  const digitado = texto == null ? '' : String(texto).trim();
  if ((opcao ? 1 : 0) + (digitado ? 1 : 0) !== 1) throw Object.assign(new Error('responda com UMA das 3 opções ou com texto digitado'), { status: 400 });
  if (opcao && !p.opcoes.some((o) => o.id === opcao)) throw Object.assign(new Error(`opção "${opcao}" não existe nesta pergunta`), { status: 400 });
  if (digitado.length > LIMITE_DIGITADO) throw Object.assign(new Error(`texto digitado com ${digitado.length} caracteres (máximo ${LIMITE_DIGITADO})`), { status: 400 });
  const r = { id, ts: agora.toISOString(), ...(opcao ? { opcao } : { texto: digitado }) };
  anexar(dir, 'respostas.jsonl', r);
  return r;
}

// O agente encerra uma pergunta que perdeu o sentido (ex.: o Victor já decidiu no painel). Não é resposta do Victor: fica no histórico como "encerrada".
export function encerrarPergunta(dir, id, motivo, agora = new Date()) {
  const p = lerJsonl(arquivo(dir, 'perguntas.jsonl')).find((x) => x.id === id);
  if (!p) throw Object.assign(new Error('pergunta não encontrada'), { status: 404 });
  if (lerJsonl(arquivo(dir, 'respostas.jsonl')).some((r) => r.id === id)) return null; // já tem desfecho
  const r = { id, ts: agora.toISOString(), encerrada_por: p.agente, motivo: String(motivo ?? 'perdeu o sentido').slice(0, 140) };
  anexar(dir, 'respostas.jsonl', r);
  return r;
}

// perguntas do andar com o estado: aberta | respondida | encerrada. Mais novas primeiro.
export function lerCaixa(dir, { limite = 60 } = {}) {
  const respostas = new Map(lerJsonl(arquivo(dir, 'respostas.jsonl')).map((r) => [r.id, r]));
  const estadoDe = (r) => (!r ? 'aberta' : r.encerrada_por ? 'encerrada' : 'respondida');
  return lerJsonl(arquivo(dir, 'perguntas.jsonl')).map((p) => ({ ...p, estado: estadoDe(respostas.get(p.id)), resposta: respostas.get(p.id) ?? null })).reverse().slice(0, limite);
}
// para o agente: o que o Victor respondeu a uma pergunta que ele fez (ou null enquanto aberta; `encerrada_por` marca o fim sem resposta)
export const respostaDe = (dir, id) => lerJsonl(arquivo(dir, 'respostas.jsonl')).find((r) => r.id === id) ?? null;

// ---- comando do Victor para um agente: sempre uma habilidade do contrato (ou texto cru quando o agente ainda não sabe qual)
export function registrarComando(dir, { agente, habilidade = null, texto, via = 'texto', confianca = null }, agora = new Date()) {
  const t = String(texto ?? '').trim();
  if (!agente) throw new Error('comando sem agente');
  if (!t) throw new Error('comando vazio');
  const ts = agora.toISOString();
  const c = { id: `c${idCurto(t, ts)}`, ts, agente, habilidade, texto: t.slice(0, LIMITE_DIGITADO), via, confianca, estado: 'pendente' };
  anexar(dir, 'comandos.jsonl', c);
  return c;
}
// quem executa (o laço do andar) avisa o que fez: pendente → em_andamento → feito | recusado, com nota curta
export function marcarComando(dir, id, estado, nota = null, agora = new Date()) {
  if (!['em_andamento', 'feito', 'recusado'].includes(estado)) throw new Error(`estado "${estado}" inválido`);
  anexar(dir, 'comandos.jsonl', { id, ts: agora.toISOString(), evento: 'estado', estado, ...(nota ? { nota: String(nota).slice(0, 200) } : {}) });
}
export function lerComandos(dir, { limite = 30 } = {}) {
  const porId = new Map();
  for (const l of lerJsonl(arquivo(dir, 'comandos.jsonl'))) {
    if (l.evento === 'estado') { const c = porId.get(l.id); if (c) { c.estado = l.estado; c.nota = l.nota ?? null; c.atualizado_em = l.ts; } }
    else porId.set(l.id, { ...l });
  }
  return [...porId.values()].reverse().slice(0, limite);
}
export const comandosPendentes = (dir, agente = null) => lerComandos(dir, { limite: 200 }).filter((c) => c.estado === 'pendente' && (!agente || c.agente === agente)).reverse();
