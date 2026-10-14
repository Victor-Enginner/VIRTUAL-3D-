import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { validarMarkdown, carregarAgentesMd } from '../src/agente-md.mjs';

test('todo agente em andares/*/agentes/*.md segue o formato agente/2 (cabeçalho, 6 seções, contrato válido)', () => {
  const lista = carregarAgentesMd('andares');
  assert.ok(lista.length >= 5);
  for (const a of lista) assert.deepEqual(a.erros, [], a.arquivo);
});

test('os agentes do andar 10 em Markdown são os mesmos do andar.json (nome e cor)', () => {
  const andar = JSON.parse(fs.readFileSync('andares/fabrica/andar.json', 'utf8'));
  const md = Object.fromEntries(carregarAgentesMd('andares').filter((a) => a.andar === 'fabrica').map((a) => [a.cabecalho.id, a.cabecalho]));
  for (const ag of [andar.gerente, ...andar.agentes]) {
    assert.equal(md[ag.id]?.name, ag.nome, `${ag.nome} sem .md`);
    assert.equal(md[ag.id].color, ag.cor);
  }
});

test('persona sem contrato, sem seção ou com métrica inventada não passa', () => {
  const base = '---\nid: x\nname: X\ndescription: d\ncolor: #000000\nemoji: x\nvibe: v\nandar: a\nbase: b\n---\n';
  assert.match(validarMarkdown(`${base}## Missão\nalgo\n`).erros.join(), /falta a seção "Contrato"/);
  const secoes = ['Identidade e memória', 'Missão', 'Regras inegociáveis', 'Processo', 'Entregáveis'].map((s) => `## ${s}\na\n`).join('');
  const metrica = `${base}${secoes}## Métricas de sucesso\n- Garantir 25% de ROI\n## Contrato\n${'```'}json\n{}\n${'```'}\n`;
  const e = validarMarkdown(metrica).erros.join();
  assert.match(e, /métrica sem forma de medir/);
  assert.match(e, /Contrato:/);
});
