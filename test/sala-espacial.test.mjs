// Passo 9 da auditoria: medição espacial da Sala por código (scripts/medicao-sala.mjs): tamanho real dos GLB + posições da cena.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { area, caixaDoGlb, caixaNoMundo, lerColocacoes, lerMedidas, medirSala, pegada } from '../scripts/medicao-sala.mjs';

const GLB = path.resolve(import.meta.dirname, '..', 'public', 'assets', 'modelos');

test('o leitor de GLB mede certo: a pegada normalizada bate com a medida real declarada em MODELOS (altura, largura ou profundidade)', () => {
  const med = lerMedidas();
  const eixo = { y: 'altura', x: 'largura', z: 'profundidade' };
  let conferidos = 0;
  for (const [slug, m] of Object.entries(med)) {
    if (!m || m.eixo === 'maior' || m.giro || m.deitar) continue; // giro e "maior" trocam eixos: a regra geral já é testada pelos outros
    const p = pegada(slug, med, GLB);
    assert.ok(Math.abs(p[eixo[m.eixo]] - m.m) < 0.005, `${slug}: ${eixo[m.eixo]} ${p[eixo[m.eixo]].toFixed(3)} ≠ ${m.m}`);
    conferidos++;
  }
  assert.ok(conferidos >= 8, `só ${conferidos} modelos conferidos`);
  assert.ok(caixaDoGlb(path.join(GLB, 'mesa-reuniao.glb')).max[1] > 0);
});

test('a sala tem a largura e a profundidade da cena e as colocações foram lidas do código', () => {
  const { sala, itens } = lerColocacoes();
  assert.deepEqual([sala.x1 - sala.x0, sala.z1 - sala.z0], [26, 18]);
  assert.ok(itens.length >= 12, `só ${itens.length} colocações lidas`);
  const lounge = itens.find((i) => i.slug === 'mesa-centro-vidro');
  assert.deepEqual([lounge.x, lounge.z], [10, -6]);
});

test('geometria: caixa girada e sobreposição de área (controle negativo e positivo)', () => {
  const a = caixaNoMundo({ largura: 2, profundidade: 1 }, { x: 0, z: 0, rot: 0 });
  assert.deepEqual([a.x1 - a.x0, a.z1 - a.z0], [2, 1]);
  const b = caixaNoMundo({ largura: 2, profundidade: 1 }, { x: 0, z: 0, rot: Math.PI / 2 });
  assert.ok(Math.abs(b.x1 - b.x0 - 1) < 1e-9 && Math.abs(b.z1 - b.z0 - 2) < 1e-9);
  assert.equal(area(a, caixaNoMundo({ largura: 1, profundidade: 1 }, { x: 5, z: 0, rot: 0 })), 0);
  assert.ok(Math.abs(area(a, caixaNoMundo({ largura: 1, profundidade: 1 }, { x: 0.5, z: 0, rot: 0 })) - 1) < 1e-9);
});

test('nenhum móvel de chão (modelos GLB do Victor) sai da sala nem se sobrepõe a outro', () => {
  const r = medirSala();
  assert.ok(r.medidos.length >= 10, `só ${r.medidos.length} móveis medidos`);
  assert.deepEqual(r.fora.map((i) => i.slug), [], 'móvel fora da sala');
  assert.deepEqual(r.sobrepostos, [], 'móveis de chão sobrepostos');
});
