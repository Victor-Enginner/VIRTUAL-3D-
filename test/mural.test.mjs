import test from 'node:test';
import assert from 'node:assert/strict';
import { semanaDe, grafoDeMemoria, muralDoAndar } from '../src/mural.mjs';

test('calendário: semana de segunda a domingo com o dia real dentro', () => {
  assert.deepEqual(semanaDe(new Date(2026, 9, 14, 10)), ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16', '2026-10-17', '2026-10-18']);
  assert.equal(semanaDe(new Date(2026, 9, 18, 23))[0], '2026-10-12'); // domingo fecha a semana, não abre outra
});

test('memória: fichas viram grafo ficha → cidade e ficha → ramo, sem inventar nó', () => {
  const g = grafoDeMemoria([{ id: 'a', tipo: 'servico', titulo: 'A', publico: 'odontologia em Concepción', tales: { nota: 72 } },
    { id: 'b', tipo: 'landing', titulo: 'B', publico: 'odontologia sem site em Concepción', tales: { nota: 65 } }]);
  assert.equal(g.nos.length, 4);
  assert.equal(g.nos.find((n) => n.id === 'cidade:Concepción').peso, 2);
  assert.equal(g.arestas.length, 4);
  assert.deepEqual(grafoDeMemoria([]), { nos: [], arestas: [] });
});

test('mural do andar 10 lê o registro real (5 agentes com cor) e devolve null para andar que não existe', () => {
  const m = muralDoAndar('fabrica', { hoje: new Date(2026, 9, 14, 10), andaresDir: 'andares', fichasDir: null });
  assert.equal(m.hoje.iso, '2026-10-14');
  assert.deepEqual(m.agentes.map((a) => a.nome), ['Hefesto', 'Íris', 'Tales', 'Dédalo', 'Têmis']);
  assert.ok(m.agentes.every((a) => /^#[0-9a-f]{6}$/.test(a.cor)));
  assert.equal(m.memoria.fonte, null); // sem fichas: diz que não há, não inventa
  assert.equal(muralDoAndar('nao-existe', { andaresDir: 'andares' }), null);
});

test('andar 10: todo agente do andar.json tem mesa na cena (sem isso ninguém aparece — bug de 14/10)', async () => {
  // desde 17/10 a mesa de cada agente vem do montador comum (sala/montar-andar.js + andar-tema.js): o gerente na cabeceira, os 4 seguintes
  // nas outras estações da planta e, da 6ª pessoa em diante, uma mesa extra com o id do próprio agente (adicionarPosto)
  const fs = await import('node:fs');
  const { ESTACOES, estacaoDoAgente } = await import('../public/andar-tema.js');
  const montador = fs.readFileSync('public/sala/montar-andar.js', 'utf8');
  assert.match(montador, /todos\(\)\.forEach\(\(ag, i\) => \{ if \(estacaoDe\(ag, i\) === ag\.id\) escritorio\.adicionarPosto\(ag\.id\); \}\)/);
  for (const pasta of ['fabrica', 'canais', 'automacao']) {
    const andar = JSON.parse(fs.readFileSync(`andares/${pasta}/andar.json`, 'utf8'));
    [andar.gerente, ...andar.agentes].forEach((ag, i) => {
      const est = estacaoDoAgente(i, ag.id);
      assert.ok(est, `${ag.nome} sem mesa`);
      assert.ok(i < ESTACOES.length ? est === ESTACOES[i] : est === ag.id, `${ag.nome}: estação inesperada (${est})`);
    });
  }
});
