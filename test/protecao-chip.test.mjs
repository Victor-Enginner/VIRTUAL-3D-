// Proteção do número de WhatsApp: aquecimento do chip novo, disjuntor por falha/bloqueio e divisão entre chips.
import test from 'node:test';
import assert from 'node:assert/strict';
import { avaliarEnvio, escolherChip, limiteDoChip, saudeDoChip } from '../src/envio/politica.mjs';

const cfg = { limite_diario: 40, intervalo_min_s: 360, intervalo_max_s: 900, janela_inicio_h: 9, janela_fim_h: 19, dias_semana: [1, 2, 3, 4, 5, 6] };
const inicio = new Date(2026, 9, 12, 10); // segunda, 12/10/2026
const noDia = (n) => new Date(2026, 9, 11 + n, 11);

test('aquecimento: chip novo sobe 5 → 10 → 20 → 30 → teto, nunca acima do teto', () => {
  assert.deepEqual([1, 3, 4, 7, 8, 14, 15, 21, 22, 60].map((d) => limiteDoChip(cfg, inicio, noDia(d))), [5, 5, 10, 10, 20, 20, 30, 30, 40, 40]);
  assert.equal(limiteDoChip({ ...cfg, limite_diario: 8 }, inicio, noDia(30)), 8, 'o teto do operador sempre vale');
  assert.equal(limiteDoChip(cfg, null, noDia(1)), 40, 'chip sem data de início é tratado como já aquecido');
});

test('aquecimento barra o envio e explica o motivo', () => {
  const a = avaliarEnvio({ agora: noDia(1), enviadosHoje: 5, proximoPermitido: null, cfg, aleatorio: () => 0, limiteHoje: 5 });
  assert.equal(a.pode, false);
  assert.match(a.motivo, /aquecimento do chip: 5 por dia/);
});

test('disjuntor: bloqueio pausa na hora; falha acima de 20% pausa; poucos dados não decidem', () => {
  assert.equal(saudeDoChip(['entregue', 'bloqueado']).pausar, true);
  assert.equal(saudeDoChip(['falhou', 'falhou', 'falhou']).pausar, false, 'menos de 10 desfechos: cedo demais');
  const ruim = [...Array(7).fill('entregue'), ...Array(3).fill('falhou')];
  assert.equal(saudeDoChip(ruim).pausar, true);
  assert.match(saudeDoChip(ruim).motivo, /30% de falha/);
  assert.equal(saudeDoChip([...Array(9).fill('lida'), 'falhou']).pausar, false, '10% de falha é tolerável');
  assert.equal(saudeDoChip(Array(20).fill('enviado')).pausar, false, 'sem desfecho conhecido não há sinal');
});

test('dois chips aquecidos dividem 40/dia: 20 em cada, nenhum esgota antes do outro', () => {
  const chips = [{ id: 'A', enviados_hoje: 0, limite_hoje: 20 }, { id: 'B', enviados_hoje: 0, limite_hoje: 20 }];
  for (let i = 0; i < 40; i++) escolherChip(chips, noDia(30)).enviados_hoje++;
  assert.deepEqual(chips.map((c) => c.enviados_hoje), [20, 20]);
  assert.equal(escolherChip(chips, noDia(30)), null, 'os dois no limite: ninguém envia');
});

test('chip pausado pelo disjuntor fica de fora até a pausa acabar', () => {
  const chips = [{ id: 'A', enviados_hoje: 0, limite_hoje: 20, pausado_ate: new Date(2026, 9, 13).toISOString() }, { id: 'B', enviados_hoje: 5, limite_hoje: 20 }];
  assert.equal(escolherChip(chips, new Date(2026, 9, 12, 12)).id, 'B');
  assert.equal(escolherChip(chips, new Date(2026, 9, 13, 12)).id, 'A');
});
