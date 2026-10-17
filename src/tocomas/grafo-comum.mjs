// Contrato comum dos grafos de tarefa (passo 7 da auditoria, docs/ARQUITETURA-AGENTES.md). O Paraíso (tocomas/grafo.mjs, nós T1..T8)
// e os andares com runtime (runtime-andar.mjs, nó = agente) eram dois mecanismos; agora os dois descrevem o grafo no MESMO formato
// ($defs.grafo em contratos.schema.json), passam pela MESMA validação e usam a MESMA regra de "só passa trabalho por aresta".
//   nó:    { id, dono, ferramentas[], dominio?, memoria? }   dono = quem responde pelo nó; ferramentas = o que ele pode usar
//   aresta: [de, para]                                         handoff só existe onde há dependência (TOCOMAS, arXiv 2609.37953)
import { exigir } from './contratos.mjs';

export class GrafoInvalido extends Error {}

// Forma (JSON Schema) + estrutura: nó duplicado, aresta com ponta fora do grafo, auto-aresta e nó sem dono são erro de projeto.
export function validarGrafo(g) {
  exigir('grafo', g);
  const ids = new Set();
  for (const n of g.nos) {
    if (ids.has(n.id)) throw new GrafoInvalido(`grafo ${g.id}: nó duplicado ${n.id}`);
    if (!n.dono.trim()) throw new GrafoInvalido(`grafo ${g.id}: nó ${n.id} sem dono`);
    ids.add(n.id);
  }
  for (const [a, b, ...resto] of g.arestas) {
    if (resto.length) throw new GrafoInvalido(`grafo ${g.id}: aresta com mais de duas pontas (${a}, ${b}, ${resto[0]}…)`);
    if (!ids.has(a) || !ids.has(b)) throw new GrafoInvalido(`grafo ${g.id}: aresta com nó fora do grafo: ${a} → ${b}`);
    if (a === b) throw new GrafoInvalido(`grafo ${g.id}: aresta de um nó para ele mesmo: ${a}`);
  }
  return g;
}

export const podePassar = (g, de, para) => g.arestas.some(([a, b]) => a === de && b === para);

// a única porta de handoff dos dois mundos; `de` pode ser 'controle' (a gerência reabre qualquer nó) se `controle` for true
export function exigirAresta(g, de, para, { controle = false } = {}) {
  if (!g.nos.some((n) => n.id === para)) throw new GrafoInvalido(`grafo ${g.id}: nó desconhecido ${para}`);
  if (controle && de === 'controle') return { de, para };
  if (!podePassar(g, de, para)) throw new GrafoInvalido(`grafo ${g.id}: sem aresta ${de} → ${para}`);
  return { de, para };
}

// Grafo de um andar com runtime: cada agente é um nó dele mesmo, sem ferramentas declaradas no runtime (isso vive no agente).
export const grafoDeAndar = (andar, agentes, arestas) =>
  validarGrafo({ id: andar, nos: agentes.map((id) => ({ id, dono: id, ferramentas: [] })), arestas: arestas.map(([a, b]) => [a, b]) });

// Grafo do Paraíso a partir de NOS/ARESTAS de tocomas/grafo.mjs.
export const grafoDoParaiso = (NOS, ARESTAS) =>
  validarGrafo({ id: 'paraiso', nos: Object.entries(NOS).map(([id, n]) => ({ id, dono: n.dono, dominio: n.dominio, ferramentas: n.ferramentas })), arestas: ARESTAS.map(([a, b]) => [a, b]) });
