// Andar 7 (Templates de Automação) na Torre: registro, runtime declarado e os 5 agentes em Markdown batendo com o andar.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { carregarAgentesMd } from '../src/agente-md.mjs';

const ler = (rel) => fs.readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');
const andar = JSON.parse(ler('andares/automacao/andar.json'));

test('andar 7 está ativo na Torre, com runtime próprio e a venda declarada (Notion + site Systèmes), sem prometer ganho', () => {
  assert.equal(andar.status, 'ativo');
  assert.equal(andar.runtime.estado, '../andar-automacao/data');
  assert.match(andar.missao, /Notion/);
  assert.match(andar.missao, /Systèmes/);
  assert.match(andar.missao, /preço e o teste ponta a ponta são do Victor/);
  assert.doesNotMatch(JSON.stringify(andar), /garant|renda (extra|passiva)|lucro certo/i);
  assert.ok(andar.licoes.includes('Integração só por API oficial'));
});

test('os 5 agentes do andar 7 têm .md agente/2 válido e batem com o andar.json (nome e cor)', () => {
  const md = Object.fromEntries(carregarAgentesMd('andares').filter((a) => a.andar === 'automacao').map((a) => [a.cabecalho.id, a]));
  for (const ag of [andar.gerente, ...andar.agentes]) {
    assert.ok(md[ag.id], `${ag.nome} sem .md`);
    assert.deepEqual(md[ag.id].erros, [], ag.id);
    assert.equal(md[ag.id].cabecalho.name, ag.nome);
    assert.equal(md[ag.id].cabecalho.color, ag.cor);
  }
  assert.equal(Object.keys(md).length, 5);
});

test('nenhum agente do andar 7 pode publicar, definir preço ou marcar teste como feito: isso é do Victor', () => {
  for (const a of carregarAgentesMd('andares').filter((x) => x.andar === 'automacao')) {
    const proibido = a.contrato.permissoes.proibido;
    assert.ok(proibido.includes('publicar'), `${a.cabecalho.id} precisa proibir publicar`);
    for (const h of a.contrato.habilidades) assert.ok(['leitura', 'escrita', 'rede_passiva'].includes(h.efeito));
  }
  const q = carregarAgentesMd('andares').find((a) => a.cabecalho?.id === 'quetzalcoatl');
  assert.ok(q.contrato.permissoes.proibido.includes('definir_preco'));
  assert.ok(q.contrato.permissoes.proibido.includes('marcar_teste_como_feito'));
});
