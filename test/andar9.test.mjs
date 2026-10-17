// Andar 9 (Fábrica de Canais): a sala 3D reaproveita a planta do Paraíso e muda só o ambiente (pedido do Victor, 17/10/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALTURA_MAX_TAPETE, AZUL_LAPIS, PEDRA, ehRosado, ehTapete, pegadaDeTapete } from '../public/andar9-visual.js';
import { TEMAS } from '../public/andar-tema.js';
import { ANDARES } from '../public/ui/elevador.js';

const ler = (rel) => fs.readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

test('as paredes do andar 9 são as do Paraíso: o montador usa as duas cores da Sala e o tema do 9 não escolhe parede', async () => {
  const { TEMAS } = await import('../public/andar-tema.js');
  const sala = ler('public/sala.js'), montador = ler('public/sala/montar-andar.js');
  for (const cor of ['0xe9e3d8', '0xd8d2c6']) {
    assert.ok(sala.includes(`parede: ${cor}`), `a Sala não usa mais parede ${cor}`);
    assert.ok(montador.includes(cor), `o montador não usa a parede ${cor} da Sala`);
  }
  assert.equal(TEMAS.canais.parede, undefined);
  assert.match(ler('public/andar9.js'), /montarAndar\(\{ id: 'canais', numero: 9, tema: TEMAS\.canais \}\)/);
});

test('a estação é a mesma do Paraíso: o montador usa criarEscritorio e não redefine mesa, cadeira, monitor nem teclado', async () => {
  const a = ler('public/sala/montar-andar.js');
  const { estacaoDoAgente } = await import('../public/andar-tema.js');
  assert.match(a, /import \{ criarEscritorio \} from '\.\/cena\.js'/);
  assert.doesNotMatch(a, /mesa-moderna|cadeira-gamer|monitor-iiyama|teclado-/);
  // nabu na cabeceira, os quatro primeiros nas estações da planta e a Nisaba (6ª pessoa) numa mesa extra com o próprio id
  assert.deepEqual(['nabu', 'shamash', 'enheduanna', 'inanna', 'enki', 'nisaba'].map((id, i) => estacaoDoAgente(i, id)), ['alva', 'atlas', 'nova', 'maia', 'leo', 'nisaba']);
});

test('sem rosa: tapete é todo grupo baixo no chão e vira azul-lápis; a paleta do andar não tem tom rosado', () => {
  assert.equal(ehTapete({ largura: 2.4, altura: 0.02, profundidade: 1.7 }), true);
  assert.equal(ehTapete({ largura: 2.4, altura: ALTURA_MAX_TAPETE, profundidade: 1.7 }), false); // 6 cm já é móvel baixo
  assert.equal(ehTapete({ largura: 0.4, altura: 0.01, profundidade: 0.3 }), false); // pano pequeno não é tapete
  assert.deepEqual(pegadaDeTapete({ min: { x: -11, z: -7 }, max: { x: -9, z: -5 } }), { x: -10, z: -6, largura: 2, profundidade: 2 });
  assert.equal(ehRosado(0xf4b8c8), true); // o rosa do kit antigo é detectado
  assert.equal(ehRosado(AZUL_LAPIS.cor), false);
  assert.equal(ehRosado(PEDRA.cor), false);
  assert.match(ler('public/sala/montar-andar.js'), /m\.material = tapeteMat/);
  assert.equal(ehRosado(TEMAS.canais.tapete), false);
  assert.equal(ehRosado(TEMAS.fabrica.tapete), false); // o andar 10 também trocou o rosa do kit antigo por grafite
});

test('o andar 9 abre pela Torre e pelo elevador, e o Paraíso/andar 10 continuam como estavam', () => {
  const andar = JSON.parse(ler('andares/canais/andar.json'));
  assert.equal(andar.cena, '/andar9.html');
  assert.deepEqual(ANDARES['9'], { url: '/andar9.html', nome: 'Fábrica de Canais Dark', rotulo: 'Andar 9', ordem: 9 });
  assert.equal(ANDARES['10'].url, '/andar10.html');
  assert.equal(ANDARES['11'].url, '/sala.html');
  assert.ok(fs.existsSync(fileURLToPath(new URL('../public/andar9.html', import.meta.url))));
});

test('conforto: as salas montadas não têm som, voz, autoplay nem luz pontual; a fachada só anima se o tema pedir e o modo calmo desligar', () => {
  const a = ler('public/sala/montar-andar.js') + ler('public/andar9.html') + ler('public/andar10-extras.js');
  assert.doesNotMatch(a, /speechSynthesis|SpeechSynthesisUtterance|\.speak\(|AudioContext|autoplay/i);
  assert.match(ler('public/sala/montar-andar.js'), /animar: Boolean\(tema\.fachadaAnimada\) && !calmo/);
  assert.doesNotMatch(ler('public/sala/montar-andar.js'), /PointLight|SpotLight/); // sem luz pontual (RX 580: compilação lenta)
});

test('os 6 agentes do andar 9 têm .md agente/2 válido e batem com o andar.json (nome e cor), para a ficha da sala', async () => {
  const { carregarAgentesMd } = await import('../src/agente-md.mjs');
  const andar = JSON.parse(ler('andares/canais/andar.json'));
  const md = Object.fromEntries(carregarAgentesMd('andares').filter((a) => a.andar === 'canais').map((a) => [a.cabecalho.id, a]));
  for (const ag of [andar.gerente, ...andar.agentes]) {
    assert.ok(md[ag.id], `${ag.nome} sem .md`);
    assert.deepEqual(md[ag.id].erros, [], ag.id);
    assert.equal(md[ag.id].cabecalho.name, ag.nome);
    assert.equal(md[ag.id].cabecalho.color, ag.cor);
    assert.equal(md[ag.id].contrato.avaliacao.testes.length > 0, true);
  }
  assert.equal(Object.keys(md).length, 6);
});
