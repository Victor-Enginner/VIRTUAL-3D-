// Murais da parede de um andar (pedido do Victor, 14/10/2026): calendário com o dia REAL + tarefas da semana,
// e o "grafo de memória" do andar (o que os agentes acharam e aprenderam). Nada inventado: a data vem do relógio,
// as tarefas de andares/<id>/tarefas.json (cada uma com fonte) e a memória das fichas reais que a Íris gravou.
import fs from 'node:fs';
import path from 'node:path';
import { carregarAndares } from './torre.mjs';

const DIA = 86_400_000;
const iso = (d) => d.toISOString().slice(0, 10);

// semana de segunda a domingo que contém `hoje` (no fuso local do PC)
export function semanaDe(hoje = new Date()) {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const seg = new Date(d.getTime() - ((d.getDay() + 6) % 7) * DIA);
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(seg.getTime() + i * DIA);
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  });
}

// fichas mais recentes que a Íris gravou (andar-fabrica/data/fichas-AAAA-MM-DD.json)
export function lerFichas(dir) {
  if (!dir || !fs.existsSync(dir)) return { fichas: [], arquivo: null };
  const arq = fs.readdirSync(dir).filter((f) => /^fichas-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().pop();
  if (!arq) return { fichas: [], arquivo: null };
  return { fichas: JSON.parse(fs.readFileSync(path.join(dir, arq), 'utf8')), arquivo: arq };
}

// grafo: ficha → cidade e ficha → ramo (nós compartilhados mostram onde as oportunidades se concentram)
export function grafoDeMemoria(fichas) {
  const nos = new Map(), arestas = [];
  const no = (id, tipo, rotulo, peso = 1) => { const n = nos.get(id) || { id, tipo, rotulo, peso: 0 }; n.peso += peso; nos.set(id, n); return id; };
  for (const f of fichas) {
    const fid = no(`ficha:${f.id}`, f.tipo === 'landing' ? 'landing' : 'servico', f.titulo, f.tales?.nota ?? 0);
    const [ramo, cidade] = (f.publico || '').split(/ (?:sem site )?em /);
    if (cidade) arestas.push([fid, no(`cidade:${cidade}`, 'cidade', cidade)]);
    if (ramo) arestas.push([fid, no(`ramo:${ramo}`, 'ramo', ramo)]);
  }
  return { nos: [...nos.values()], arestas };
}

export function muralDoAndar(id, { hoje = new Date(), andaresDir, fichasDir } = {}) {
  const andar = carregarAndares(andaresDir).find((a) => a.id === id);
  if (!andar) return null;
  const semana = semanaDe(hoje);
  const arqTarefas = andaresDir ? path.join(andaresDir, id, 'tarefas.json') : null;
  const todas = arqTarefas && fs.existsSync(arqTarefas) ? JSON.parse(fs.readFileSync(arqTarefas, 'utf8')) : [];
  const tarefas = todas.filter((t) => t.dia >= semana[0] && t.dia <= semana[6]).sort((a, b) => a.dia.localeCompare(b.dia));
  const { fichas, arquivo } = lerFichas(fichasDir);
  return {
    hoje: { iso: semana.find((d) => d === `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`) || iso(hoje), agora: hoje.toISOString() },
    semana, tarefas,
    agentes: [{ ...andar.gerente, gerente: true }, ...andar.agentes],
    memoria: {
      fonte: arquivo ? `andar-fabrica/data/${arquivo}` : null,
      grafo: grafoDeMemoria(fichas),
      top: fichas.slice(0, 5).map((f) => ({ titulo: f.titulo, nota: f.tales?.nota ?? null, destino: f.tales?.destino ?? null })),
      licoes: andar.licoes || [],
    },
  };
}
