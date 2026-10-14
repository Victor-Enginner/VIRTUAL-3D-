// A Torre (docs/estudos/22-torre-de-agentes.md): cada andar é um registro em andares/<id>/andar.json.
// Isolamento (arXiv 2609.39146): a torre só lê o RESUMO de cada andar; o detalhe é do gerente daquele andar.
// A Alva é a gerente da empresa: vê o prédio inteiro, mas só em resumo.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ANDARES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'andares');
export const ANDARES_DO_PREDIO = 11; // a maquete tem 11 andares de torre (o 11º é a cobertura) + o térreo, que é a recepção

export function carregarAndares(dir = ANDARES_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory())
    .map((d) => path.join(dir, d.name, 'andar.json')).filter((f) => fs.existsSync(f))
    .map((f) => JSON.parse(fs.readFileSync(f, 'utf8')))
    .sort((a, b) => b.numero - a.numero);
}

// Monta o prédio inteiro, de cima para baixo. `vivo` = estado real dos andares que já rodam ({ paraiso: {...} }).
// Andar sem registro aparece como "livre": é vaga para a próxima empresa de agentes.
export function montarTorre(andares, vivo = {}, total = ANDARES_DO_PREDIO) {
  const porNumero = new Map(andares.map((a) => [a.numero, a]));
  const lista = [];
  for (let n = total; n >= 1; n--) {
    const a = porNumero.get(n);
    if (!a) { lista.push({ numero: n, rotulo: `Andar ${n}`, status: 'livre' }); continue; }
    const v = vivo[a.id];
    const agentes = a.agentes.map((ag) => {
      if (typeof ag === 'object') return { ...ag, status: ag.nome ? 'em construção' : 'a definir' }; // planejado: com nome do Victor, ainda não roda
      const e = v?.agentes?.[ag];
      return { id: ag, nome: e?.nome ?? ag, papel: e?.papel ?? null, cor: e?.cor ?? null,
        status: v?.pausado ? 'pausado' : (e?.status ?? 'desconhecido'), tarefa: e?.tarefas?.[0]?.rotulo ?? e?.tarefas?.[0] ?? null, fila: e?.fila ?? 0 };
    });
    lista.push({ ...a, agentes, ...(v ? { pausado: v.pausado, resumo: v.resumo } : {}) });
  }
  return lista;
}
