// Andar 9 (Fábrica de Canais): a sala 3D reaproveita a planta do Paraíso e muda só o ambiente (pedido do Victor, 17/10/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALTURA_MAX_TAPETE, AZUL_LAPIS, PEDRA, ehRosado, ehTapete, pegadaDeTapete } from '../public/andar9-visual.js';
import { ANDARES } from '../public/ui/elevador.js';

const ler = (rel) => fs.readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');

test('as paredes do andar 9 são as do Paraíso: as duas cores vêm da mesma linha de código da Sala', () => {
  const sala = ler('public/sala.js'), andar9 = ler('public/andar9.js');
  for (const cor of ['0xe9e3d8', '0xd8d2c6']) {
    assert.ok(sala.includes(`parede: ${cor}`), `a Sala não usa mais parede ${cor}`);
    assert.ok(andar9.includes(`${cor}`), `o andar 9 não usa a parede ${cor} da Sala`);
  }
  assert.match(andar9, /criarEscritorio\(cena, \{[^}]*parede: escuro \? 0xd8d2c6 : 0xe9e3d8/);
});

test('a estação é a mesma do Paraíso: o andar usa criarEscritorio e não redefine mesa, cadeira, monitor nem teclado', () => {
  const a = ler('public/andar9.js');
  assert.match(a, /import \{ criarEscritorio \} from '\.\/sala\/cena\.js'/);
  assert.doesNotMatch(a, /mesa-moderna|cadeira-gamer|monitor-iiyama|teclado-/);
  assert.match(a, /const ESTACAO = \{[^}]*nabu: 'alva'[^}]*nisaba: null/); // 5 estações da planta + 1 vaga extra para a Nisaba
});

test('sem rosa: tapete é todo grupo baixo no chão e vira azul-lápis; a paleta do andar não tem tom rosado', () => {
  assert.equal(ehTapete({ largura: 2.4, altura: 0.02, profundidade: 1.7 }), true);
  assert.equal(ehTapete({ largura: 2.4, altura: ALTURA_MAX_TAPETE, profundidade: 1.7 }), false); // 6 cm já é móvel baixo
  assert.equal(ehTapete({ largura: 0.4, altura: 0.01, profundidade: 0.3 }), false); // pano pequeno não é tapete
  assert.deepEqual(pegadaDeTapete({ min: { x: -11, z: -7 }, max: { x: -9, z: -5 } }), { x: -10, z: -6, largura: 2, profundidade: 2 });
  assert.equal(ehRosado(0xf4b8c8), true); // o rosa do kit antigo é detectado
  assert.equal(ehRosado(AZUL_LAPIS.cor), false);
  assert.equal(ehRosado(PEDRA.cor), false);
  assert.match(ler('public/andar9.js'), /m\.material = tapeteMat/);
});

test('o andar 9 abre pela Torre e pelo elevador, e o Paraíso/andar 10 continuam como estavam', () => {
  const andar = JSON.parse(ler('andares/canais/andar.json'));
  assert.equal(andar.cena, '/andar9.html');
  assert.deepEqual(ANDARES['9'], { url: '/andar9.html', nome: 'Fábrica de Canais', rotulo: 'Andar 9', ordem: 9 });
  assert.equal(ANDARES['10'].url, '/andar10.html');
  assert.equal(ANDARES['11'].url, '/sala.html');
  assert.ok(fs.existsSync(fileURLToPath(new URL('../public/andar9.html', import.meta.url))));
});

test('conforto: o andar 9 não tem som, voz, autoplay nem animação de luz; a fila só é redesenhada, nunca anima', () => {
  const a = ler('public/andar9.js') + ler('public/andar9.html');
  assert.doesNotMatch(a, /speechSynthesis|SpeechSynthesisUtterance|\.speak\(|AudioContext|autoplay/i);
  assert.match(ler('public/andar9.js'), /animar: false/);
  assert.doesNotMatch(ler('public/andar9.js'), /PointLight|SpotLight/); // sem luz pontual (RX 580: compilação lenta)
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

test('clicar no agente (corpo ou nome) abre a ficha: a sala chama /api/agente/:id/ficha e o servidor responde com como_funciona e eventos', () => {
  const js = ler('public/andar9.js'), html = ler('public/andar9.html'), srv = ler('src/server.mjs');
  assert.match(js, /fetch\(`\/api\/agente\/\$\{encodeURIComponent\(id\)\}\/ficha`\)/);
  assert.match(js, /raio\.intersectObjects\(\[\.\.\.pessoas\.map/);
  assert.match(js, /p\.grupo\.userData\.id = ag\.id/);
  assert.match(js, /el\.addEventListener\('click', \(\) => abrirFicha\(ag\.id\)\)/);
  assert.match(html, /id="ficha"/);
  assert.match(srv, /rota\('GET', '\/api\/agente\/:id\/ficha'/);
  assert.match(srv, /como_funciona:/);
});
