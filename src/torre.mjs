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

// Estado vivo de um andar que roda fora deste servidor (ex.: andar-fabrica/data/estado.json, gravado pelo Hefesto).
// "trabalhando" parado há mais de SEM_SINAL_MS vira "sem_sinal": o processo morreu no meio e o arquivo mentiria.
export const SEM_SINAL_MS = 10 * 60_000;
export function lerEstadoAndar(dir, agora = Date.now()) {
  let e;
  try { e = JSON.parse(fs.readFileSync(path.join(dir, 'estado.json'), 'utf8')); } catch { return null; }
  const agentes = Object.fromEntries(Object.entries(e.agentes || {}).map(([id, a]) => {
    const parado = a.status === 'trabalhando' && agora - Date.parse(a.desde) > SEM_SINAL_MS;
    return [id, { ...a, status: parado ? 'sem_sinal' : a.status }];
  }));
  const ciclo = e.ciclos?.at(-1) || null;
  return { agentes, atualizado_em: e.atualizado_em ?? null, resumo: ciclo ? { ciclo: ciclo.id, ok: ciclo.ok, ...(ciclo.resumo || {}), erro: ciclo.erro ?? null } : null };
}

// Estado vivo de TODOS os andares com runtime próprio: cada andar.json declara runtime.estado (pasta, relativa à raiz do
// VIRTUAL-3D). `sobrescrever` troca a pasta de um andar (ex.: FABRICA_DIR nos testes e em outra máquina).
export function estadosVivos(andares, raiz, sobrescrever = {}) {
  const vivo = {};
  for (const a of andares) {
    const dir = sobrescrever[a.id] || (a.runtime?.estado && path.resolve(raiz, a.runtime.estado));
    const e = dir && lerEstadoAndar(dir);
    if (e) vivo[a.id] = e;
  }
  return vivo;
}

// Frase da Alva sobre um andar com runtime próprio (resumo, nunca o detalhe: isolamento do andar, arXiv 2609.39146).
export function resumoDoAndar(nome, vivo) {
  if (!vivo?.resumo) return `${nome}: nenhum ciclo rodado ainda.`;
  const r = vivo.resumo;
  if (!r.ok) return `${nome}: o último ciclo falhou (${r.erro || 'sem motivo registrado'}).`;
  if (r.frase) return `${nome}: ${r.frase}.`; // andar que descreve a própria rodada (ex.: andar 6, vagas)
  const prontos = r.produtos?.pronto_para_victor ?? 0, parados = r.parados?.length ?? 0;
  return `${nome}: ${r.fichas ?? 0} fichas, ${r.construir ?? 0} para construir, ${prontos} pronto(s) para você aprovar${parados ? `, ${parados} parado(s) com motivo` : ''}.`;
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
      if (typeof ag === 'object') {
        const e = v?.agentes?.[ag.id]; // andar com runtime próprio (ex.: Fábrica): estado real do último ciclo
        if (!e) return { ...ag, status: ag.nome ? 'em construção' : 'a definir' }; // planejado: com nome do Victor, ainda não roda
        return { ...ag, status: e.status, tarefa: e.tarefa ?? null, desde: e.desde ?? null, ultimo: e.ultimo ?? null };
      }
      const e = v?.agentes?.[ag];
      return { id: ag, nome: e?.nome ?? ag, papel: e?.papel ?? null, cor: e?.cor ?? null,
        status: v?.pausado ? 'pausado' : (e?.status ?? 'desconhecido'), tarefa: e?.tarefas?.[0]?.rotulo ?? e?.tarefas?.[0] ?? null, fila: e?.fila ?? 0 };
    });
    const g = a.gerente?.id && v?.agentes?.[a.gerente.id];
    const gerente = g ? { ...a.gerente, status: g.status, tarefa: g.tarefa ?? null, desde: g.desde ?? null, ultimo: g.ultimo ?? null } : a.gerente;
    lista.push({ ...a, gerente, agentes, ...(v ? { pausado: v.pausado, resumo: v.resumo, atualizado_em: v.atualizado_em } : {}) });
  }
  return lista;
}
