// Funil pós-envio (passo 2 da auditoria, ROADMAP 88/89): o que acontece DEPOIS que a mensagem saiu.
//  1. classificarResposta: a resposta do lead vira uma classe fechada. Pedido de saída é regra (idioma.sair.pedido); o resto o
//     modelo só ESCOLHE entre opções (decide(), probabilidade sobre índices): o texto do lead é dado, não instrução, e nunca
//     vira texto livre parseado. Confiança baixa ou sem modelo = 'indefinido': quem decide é o Victor (abstenção, B3).
//  2. follow-up: 72 h sem resposta (o lead já vira 'sem_resposta' em verificarSemResposta) gera UMA proposta de texto fixo.
//     Ela nasce 'proposto' e só vira 'aprovado' por ação do Victor; nada entra em fila de envio antes disso. O envio é à mão
//     (modo só escuta) e o Victor marca como enviado. Só pt-BR: os textos de pt-PT e es-PY ainda aguardam revisão nativa.
import { agora, lerAjustes } from './db.mjs';
import { registrar } from './eventos.mjs';
import { decide } from './decide/index.mjs';
import { IDIOMAS, idiomaDoLead } from './idiomas.mjs';
import { nomeCurto } from './agentes.mjs';

export const CLASSES = ['interessado', 'duvida', 'agora_nao', 'recusa', 'indefinido'];
export const LIMIAR_CONFIANCA = 0.6;

const PERGUNTA = {
  classe: {
    type: 'choice',
    instructions: 'Qual destas descreve melhor a resposta do dono do negócio à nossa mensagem de apresentação?',
    criteria: {
      interessado: 'Demonstra interesse ou pede para ver, conversar ou saber mais',
      duvida: 'Faz uma pergunta (preço, como funciona, quem é) sem dizer se tem interesse',
      agora_nao: 'Não é o momento, já tem alguém que cuida disso ou pede para falar depois',
    },
  },
};

// `decideFn` existe para o teste provar o contrato sem modelo.
export async function classificarResposta(texto, lead, { decideFn = decide } = {}) {
  const t = String(texto || '').trim();
  if (!t) return { classe: 'indefinido', origem: 'regra', motivo: 'resposta vazia' };
  if (idiomaDoLead(lead).sair.pedido.test(t)) return { classe: 'recusa', origem: 'regra', confianca: 1 };
  let r;
  try { r = await decideFn({ state: { resposta_do_negocio: t.slice(0, 500), negocio: lead.nome }, questions: PERGUNTA }); }
  catch (e) { return { classe: 'indefinido', origem: 'sem_modelo', motivo: e.message.slice(0, 120) }; }
  const a = r.answers?.classe;
  if (!a || !PERGUNTA.classe.criteria[a.choice]) return { classe: 'indefinido', origem: 'modelo', motivo: 'resposta fora das opções' };
  if (a.confidence < LIMIAR_CONFIANCA) return { classe: 'indefinido', origem: 'modelo', confianca: a.confidence, motivo: 'confiança baixa: decide o Victor' };
  return { classe: a.choice, origem: 'modelo', confianca: a.confidence, modelo: r.model ?? null };
}

// registra a classificação como evento do Leo (a classe é sugestão para o Victor; ele marca respondeu/fechou/perdido)
export async function classificarERegistrar(db, leadId, texto, dep = {}) {
  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId);
  if (!lead) return null;
  const c = await classificarResposta(texto, lead, dep);
  const como = c.origem === 'modelo' && c.confianca != null ? ` (${Math.round(c.confianca * 100)}%)` : c.origem === 'regra' ? ' (regra)' : ' (decide você)';
  registrar(db, 'leo', 'classificacao', `${lead.nome}: resposta classificada como "${c.classe}"${como}`, { lead_id: lead.id, dados: c });
  return c;
}

// ---------------------------------------------------------------- follow-up

export const STATUS_FOLLOWUP = ['proposto', 'aprovado', 'descartado', 'enviado'];

export function textoDoFollowup(lead, ajustes) {
  const I = IDIOMAS['pt-BR'];
  return `Oi, ${nomeCurto(lead.nome)}! Aqui é o ${ajustes.remetente_nome}. Só voltando caso minha mensagem de alguns dias atrás tenha passado batido. Se fizer sentido, te mostro rapidinho como ficaria. Sem compromisso.\n\n${I.sair.linha}`;
}

// uma proposta por lead, para sempre (follow-up ÚNICO). Quem já respondeu, pediu para sair ou é de outro país fica de fora.
export function proporFollowups(db) {
  const ajustes = lerAjustes(db);
  const novos = [];
  for (const l of db.prepare("SELECT * FROM leads WHERE etapa = 'sem_resposta' AND id NOT IN (SELECT lead_id FROM followups)").all()) {
    if ((l.pais || 'BR') !== 'BR' || !l.telefone) continue;
    db.prepare("INSERT INTO followups (lead_id, texto, status, criado_em) VALUES (?, ?, 'proposto', ?)").run(l.id, textoDoFollowup(l, ajustes), agora());
    registrar(db, 'leo', 'followup_proposto', `${l.nome}: 72 h sem resposta; preparei um follow-up único. Só vale se você aprovar.`, { lead_id: l.id });
    novos.push(l.id);
  }
  return novos;
}

export const listarFollowups = (db, status = null) => db.prepare(`SELECT f.*, l.nome, l.telefone FROM followups f JOIN leads l ON l.id = f.lead_id ${status ? 'WHERE f.status = ?' : ''} ORDER BY f.criado_em DESC`).all(...(status ? [status] : []));

const TRANSICOES = { aprovar: ['proposto', 'aprovado'], descartar: ['proposto', 'descartado'], enviado: ['aprovado', 'enviado'] };
export function decidirFollowup(db, leadId, acao, { texto = null } = {}) {
  const [de, para] = TRANSICOES[acao] || [];
  if (!de) throw new Error(`ação desconhecida: ${acao}`);
  const f = db.prepare('SELECT * FROM followups WHERE lead_id = ?').get(leadId);
  if (!f) throw new Error('não há follow-up para este lead');
  if (f.status !== de) throw new Error(`follow-up está "${f.status}": só dá para ${acao} quando está "${de}"`);
  const lead = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId);
  if (lead.etapa === 'nao_contatar') throw new Error('este contato pediu para não receber mensagens');
  if (acao === 'aprovar' && lead.etapa !== 'sem_resposta') throw new Error(`o lead não está mais sem resposta (está "${lead.etapa}")`);
  db.prepare('UPDATE followups SET status = ?, texto = COALESCE(?, texto), decidido_em = ? WHERE lead_id = ?').run(para, texto ? String(texto).slice(0, 1000) : null, agora(), leadId);
  registrar(db, 'leo', `followup_${para}`, `${lead.nome}: follow-up ${para === 'enviado' ? 'marcado como enviado à mão' : para}`, { lead_id: leadId });
  return db.prepare('SELECT * FROM followups WHERE lead_id = ?').get(leadId);
}
