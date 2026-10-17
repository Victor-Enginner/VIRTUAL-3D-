// Runtime de andar: o backend que faz os agentes de QUALQUER andar trabalharem (nasceu no Hefesto, andar 10, 16/10/2026).
// Cada andar declara seus agentes e o grafo de quem passa trabalho para quem (TOCOMAS: coordenação por estrutura).
// Grava o estado real de cada agente em <dir>/estado.json (escrita atômica) e cada evento em <dir>/eventos.jsonl.
// A Torre lê esse estado.json (src/torre.mjs → lerEstadoAndar), apontado pelo campo runtime.estado do andar.json.
import fs from 'node:fs';
import path from 'node:path';
import { exigirAresta, grafoDeAndar } from './tocomas/grafo-comum.mjs';

export const STATUS = ['ocioso', 'trabalhando', 'bloqueado', 'falhou'];
const MAX_CICLOS = 30;

export function criarRegistroAndar(dir, { andar, agentes, arestas, relogio = () => new Date() }) {
  if (!andar || !agentes?.length) throw new Error('runtime de andar: falta andar ou agentes');
  for (const [a, b] of arestas || []) if (!agentes.includes(a) || !agentes.includes(b)) throw new Error(`aresta com agente fora do andar: ${a} → ${b}`);
  const grafo = grafoDeAndar(andar, agentes, arestas || []); // mesmo contrato e mesma validação do Paraíso (tocomas/grafo-comum.mjs)
  const arq = path.join(dir, 'estado.json'), log = path.join(dir, 'eventos.jsonl');
  fs.mkdirSync(dir, { recursive: true });
  const vazio = () => ({ andar, atualizado_em: null, agentes: Object.fromEntries(agentes.map((a) => [a, { status: 'ocioso', tarefa: null, desde: null, ultimo: null }])), produtos: {}, ciclos: [] });
  let estado = vazio();
  try {
    const lido = JSON.parse(fs.readFileSync(arq, 'utf8'));
    estado = { ...vazio(), ...lido, agentes: { ...vazio().agentes, ...lido.agentes } };
  } catch { /* primeiro ciclo */ }
  const agora = () => relogio().toISOString();
  const salvar = () => { estado.atualizado_em = agora(); const tmp = `${arq}.tmp`; fs.writeFileSync(tmp, JSON.stringify(estado, null, 2)); fs.renameSync(tmp, arq); };
  const evento = (e) => fs.appendFileSync(log, JSON.stringify({ em: agora(), ...e }) + '\n');

  return {
    get estado() { return estado; },
    marcar(agente, status, { tarefa = null, resultado, erro } = {}) {
      if (!agentes.includes(agente)) throw new Error(`agente desconhecido: ${agente}`);
      if (!STATUS.includes(status)) throw new Error(`status inválido: ${status}`);
      const a = estado.agentes[agente];
      const ultimo = resultado !== undefined || erro !== undefined ? { resultado: resultado ?? null, erro: erro ?? null, em: agora() } : a.ultimo;
      estado.agentes[agente] = { status, tarefa, desde: agora(), ultimo };
      evento({ agente, status, tarefa, ...(resultado !== undefined ? { resultado } : {}), ...(erro !== undefined ? { erro } : {}) });
      salvar();
    },
    // só uma aresta do grafo pode passar trabalho; qualquer outra é erro de estrutura, não de modelo
    passar(de, para, o) {
      try { exigirAresta(grafo, de, para); } catch { throw new Error(`sem aresta ${de} → ${para}`); }
      evento({ agente: de, passa_para: para, o });
    },
    produto(id, dados) { estado.produtos[id] = { ...estado.produtos[id], ...dados, em: agora() }; evento({ agente: agentes[0], produto: id, ...dados }); salvar(); },
    fecharCiclo(resumo) { estado.ciclos = [...estado.ciclos, resumo].slice(-MAX_CICLOS); salvar(); },
  };
}

// Decisão do Victor sobre um produto do andar (aprovar / recusar, com motivo). Arquivo só de acréscimo
// (<dir>/decisoes.jsonl): o servidor escreve, o gerente do andar aplica no próximo ciclo. Nunca disputam o estado.json.
export const DECISOES = ['aprovar', 'recusar'];
export function registrarDecisaoHumana(dir, { produto, decisao, motivo = null, quem = 'victor', relogio = () => new Date() }) {
  if (!produto || !/^[a-z0-9-]+$/.test(produto)) throw new Error('produto inválido');
  if (!DECISOES.includes(decisao)) throw new Error('decisão: aprovar ou recusar');
  const d = { em: relogio().toISOString(), produto, decisao, motivo: motivo ? String(motivo).slice(0, 300) : null, quem };
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, 'decisoes.jsonl'), JSON.stringify(d) + '\n');
  return d;
}
export function lerDecisoes(dir) {
  let linhas = [];
  try { linhas = fs.readFileSync(path.join(dir, 'decisoes.jsonl'), 'utf8').trim().split('\n'); } catch { return []; }
  return linhas.flatMap((l, seq) => { try { const d = JSON.parse(l); return DECISOES.includes(d.decisao) ? [{ ...d, seq }] : []; } catch { return []; } });
}
