// Comando do Victor para UM agente (texto ou voz já transcrita) → uma opção fechada. Sem conversa de chatbot:
//   · o agente só entende o que está no catálogo dele: 5 comandos que TODO agente tem + as habilidades do contrato (agente/2);
//   · quem escolhe a opção é o modelo de decisão (probabilidade sobre as opções, LLM2Jev, arXiv 2610.02076) ou, sem modelo, a regra de palavras;
//   · pouca certeza → o agente NÃO chuta: devolve as 3 opções mais prováveis e a saída "digitar outra coisa" (caixa de perguntas, src/caixa.mjs).
import { N_OPCOES } from './caixa.mjs';

// o que qualquer agente do prédio entende, igual em todos os andares (administrar sem decorar cada contrato)
export const COMANDOS_UNIVERSAIS = [
  { id: 'status', rotulo: 'Dizer o que está fazendo agora', efeito: 'leitura', palavras: /status|fazendo|situa[cç][aã]o|andamento|como (est[aá]|vai)|o que (voc[eê]|ele|ela) (faz|tem)|em que (est[aá]|parou)/i },
  { id: 'motivo', rotulo: 'Explicar por que parou ou falhou', efeito: 'leitura', palavras: /por ?que|motivo|parou|falhou|erro|travou|deu (ruim|errado)|barrad|aconteceu/i },
  // "para" no meio da frase é a preposição ("faça um vídeo para o canal"): só vale no começo; "desliga" não pode virar "liga"
  { id: 'pausar', rotulo: 'Pausar o andar', efeito: 'controle', palavras: /paus|\bpare\b|^\s*para\b|\bparar\b|desliga|desativ|segura|\bespera[r]?\b|interrompe/i },
  { id: 'retomar', rotulo: 'Retomar o andar', efeito: 'controle', palavras: /retom|continu|volta|\bliga[r]?\b|reativ|\bativ[ae]/i },
  { id: 'priorizar', rotulo: 'Fazer primeiro o que eu pedir', efeito: 'fila', palavras: /prioriz|primeiro|urgente|fa[cç]a|fazer|quero(?!\s+(?:ver|saber|entender|olhar|conferir|checar))|cria[r]?\b|monta[r]?\b|pesquisa[r]?|busca[r]?|varre[r]?|gera[r]?|refaz|refaça/i }, // "agora" e "quero ver" ficam de fora: "pausa agora" e "quero ver o status" são outras coisas
];

const sem = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const tokens = (s) => sem(s).split(/[^a-z0-9]+/).filter((t) => t.length > 3);

// catálogo do agente: universais + habilidades do contrato ("hab:<id>")
export function opcoesDoAgente(contrato) {
  const habilidades = (contrato?.habilidades || []).map((h) => ({ id: `hab:${h.id}`, rotulo: h.descricao, efeito: h.efeito, base: [h.id, h.descricao, h.entrada, h.saida].filter(Boolean).join(' ') }));
  return [...COMANDOS_UNIVERSAIS.map((c) => ({ ...c })), ...habilidades];
}

// Regra de palavras: pontua cada opção; vira "probabilidade" por normalização (só serve para ordenar e para saber se há vencedor claro)
export function ranquearPorPalavras(texto, opcoes) {
  const alvo = new Set(tokens(texto));
  const pontos = opcoes.map((o) => {
    let p = 0.05;
    if (o.palavras?.test(sem(texto)) || o.palavras?.test(texto)) p += 2;
    if (o.base) { const inter = tokens(o.base).filter((t) => alvo.has(t)).length; p += inter * 1.2; }
    return p;
  });
  const soma = pontos.reduce((a, b) => a + b, 0);
  return opcoes.map((o, i) => ({ id: o.id, rotulo: o.rotulo, efeito: o.efeito, p: pontos[i] / soma })).sort((a, b) => b.p - a.p);
}

export const LIMIAR = { confianca: 0.55, folga: 0.15 };
export const vencedorClaro = (ranking) => ranking[0].p >= LIMIAR.confianca && ranking[0].p - (ranking[1]?.p ?? 0) >= LIMIAR.folga;

// O modelo de 1,7 B é confiante demais (visto em 18/10: "faça um vídeo sobre…" virou "status" com 66% e "blá blá" virou habilidade com 61%).
// Por isso o pedido só é aceito quando o MODELO e a REGRA DE PALAVRAS concordam: a nota final é a mistura das duas (45% modelo, 55% palavras).
// Palavra sem pista (frase solta) deixa a regra neutra e o modelo sozinho nunca chega ao limiar: nesse caso o agente pergunta, não chuta.
export const PESO_MODELO = 0.45;
// `decidir` = decide() do motor local; sem ele (ou com o Ollama fora) vale só a regra de palavras, e a resposta diz qual usou.
export async function interpretarComando({ texto, agente, contrato = null, decidir = null }) {
  const opcoes = opcoesDoAgente(contrato);
  const palavras = ranquearPorPalavras(texto, opcoes);
  if (decidir) {
    try {
      const criterios = Object.fromEntries(opcoes.map((o) => [o.id, o.rotulo]));
      const { answers } = await decidir({
        state: { agente: agente.nome, papel: agente.papel, pedido: String(texto).slice(0, 300) },
        questions: { comando: { type: 'choice', instructions: `Qual destas coisas o pedido quer que o agente ${agente.nome} (${agente.papel}) faça?`, criteria: criterios } },
        papel: 'comando',
      });
      const r = answers.comando;
      if (r && r.coverage >= 0.5) {
        const pm = new Map(palavras.map((x) => [x.id, x.p]));
        const ranking = opcoes.map((o) => ({ id: o.id, rotulo: o.rotulo, efeito: o.efeito, p_modelo: r.probabilities[o.id] ?? 0, p_palavras: pm.get(o.id) ?? 0 }))
          .map((x) => ({ ...x, p: PESO_MODELO * x.p_modelo + (1 - PESO_MODELO) * x.p_palavras })).sort((a, b) => b.p - a.p);
        return { ranking, confianca: ranking[0].p, origem: 'modelo+palavras', claro: vencedorClaro(ranking) };
      }
    } catch { /* modelo fora do ar: só a regra de palavras */ }
  }
  return { ranking: palavras, confianca: palavras[0].p, origem: 'palavras', claro: vencedorClaro(palavras) };
}

// as 3 opções da caixa a partir do ranking: as 3 mais prováveis; sem opção suficiente, completa com saídas seguras
const SAIDAS = [{ id: 'depois', rotulo: 'Deixar para depois', efeito: 'nada acontece' }, { id: 'cancelar', rotulo: 'Cancelar, não era isso', efeito: 'nada acontece' }];
export function tresOpcoes(ranking) {
  const base = ranking.slice(0, N_OPCOES).map(({ id, rotulo, efeito }) => ({ id, valor: id, rotulo, ...(efeito ? { efeito } : {}) }));
  for (const s of SAIDAS) if (base.length < N_OPCOES && !base.some((b) => b.id === s.id)) base.push({ ...s, valor: s.id });
  return base;
}
