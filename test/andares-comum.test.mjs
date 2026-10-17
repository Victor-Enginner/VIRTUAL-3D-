// Os andares com sala 3D (9 e 10) se comportam igual ao Paraíso: ficha do agente, clique na maquete da Torre e agentes com vida.
// Antes só a cobertura tinha isso; no andar 10 não dava para clicar no prédio da sala de reunião, então só o botão do topo trocava de andar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { textoDoEstado } from '../public/sala/vida-texto.js';
import { blocoAgora, planoDoDia, REUNIAO } from '../public/sala/rotina.js';
import { PERSONALIDADE, proximoEstado } from '../public/sala/comportamento.js';

const ler = (rel) => fs.readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');
const ANDARES = { andar9: 'public/andar9.js', andar10: 'public/andar10.js' };

test('andares 7, 9 e 10 são páginas pequenas que chamam o MESMO montador; o que é só do andar 10 vive em extras', () => {
  const paginas = { 'public/andar7.js': ["id: 'automacao'", 'numero: 7'], 'public/andar9.js': ["id: 'canais'", 'numero: 9'], 'public/andar10.js': ["id: 'fabrica'", 'numero: 10'] };
  for (const [arq, marcas] of Object.entries(paginas)) {
    const js = ler(arq);
    assert.match(js, /import \{ montarAndar \} from '\.\/sala\/montar-andar\.js'/, `${arq} não usa o montador`);
    for (const m of marcas) assert.ok(js.includes(m), `${arq} sem ${m}`);
    assert.ok(js.split('\n').length <= 12, `${arq} voltou a ter lógica própria: mova para o montador, o tema ou extras`);
    const html = ler(arq.replace('.js', '.html'));
    for (const id of ['cena', 'vistas', 'chips', 'btn-torre', 'torre-hud', 'ficha', 'ficha-conteudo', 'fechar-ficha', 'btn-textos', 'andar-fps']) assert.ok(html.includes(`id="${id}"`), `${arq.replace('.js', '.html')} sem #${id}`);
    assert.doesNotMatch(html, /rotulo-a9|rotulo-a10|a9-fps|a10-fps/);
  }
  assert.match(ler('public/andar10.js'), /extras: extrasAndar10/);
  const montador = ler('public/sala/montar-andar.js');
  assert.match(montador, /ligarCliques\(\{[^}]*maquete: escritorio\.maquete[^}]*torre[^}]*ficha/, 'o clique na maquete da Torre é do montador, igual em todo andar');
  assert.match(montador, /ligarBotaoTorre\(/);
  assert.match(montador, /montarFicha\(\{/);
  assert.match(montador, /criarVida\(\{/);
  assert.match(montador, /p\.grupo\.userData\.id = ag\.id/);
  assert.match(montador, /ficha\.abrir\(ag\.id\)/);
  assert.doesNotMatch(montador, /for \(const p of pessoas\) p\.mixer\?\.update/);
});

test('sala/ficha-andar.js: a ficha lê /api/agente/:id/ficha, o clique usa a maquete e arrastar a câmera não conta como clique', () => {
  const f = ler('public/sala/ficha-andar.js');
  assert.match(f, /fetch\(`\/api\/agente\/\$\{encodeURIComponent\(id\)\}\/ficha`\)/);
  assert.match(f, /torre\.ehMaquete\(hit\.object\)/);
  assert.match(f, /if \(arrasto > 4\) return;/);
  assert.match(f, /ligarCerebro\(id\)/);
  assert.match(f, /pararCerebro\(\)/);
});

test('vida dos agentes: usa os módulos puros do Paraíso, respeita o modo calmo e não fala nem toca som', () => {
  const v = ler('public/sala/vida.js');
  for (const m of ['comportamento.js', 'rotina.js', 'vagas.js', 'multidao.js', 'caminhos.js']) assert.ok(v.includes(`./${m}`), `vida.js não usa ${m}`);
  assert.match(v, /calmo \? \{ estado: trabalhando \? 'trabalhando' : 'na_mesa', destino: 'mesa' \}/); // calmo: ninguém sai da mesa
  assert.doesNotMatch(v, /speechSynthesis|AudioContext|autoplay|\.speak\(/i);
});

test('regras de vida (as mesmas do Paraíso): a reunião das 9 h manda todos, quem gerencia apresenta na TV; café só com a equipe parada', () => {
  const d = new Date('2026-10-17T09:05:00');
  const bloco = (id) => blocoAgora(planoDoDia(id, '2026-10-17'), d);
  assert.deepEqual([REUNIAO.inicio, REUNIAO.fim], [540, 555]);
  assert.deepEqual([bloco('alva').atividade, bloco('alva').area], ['reuniao', 'tv']); // a estação do gerente do andar
  for (const id of ['atlas', 'nova', 'maia', 'leo', 'estacao-nova-qualquer']) assert.deepEqual([bloco(id).atividade, bloco(id).area], ['reuniao', 'reuniao']);
  const t = Date.UTC(2026, 9, 17, 15, 0, 0);
  const ocioso = { trabalhando: false, pausadoGlobal: false, ultimaAtividade: t - 600_000, ultimaAtividadeEquipe: -Infinity, pontoDePausa: 'copa', bloco: null, cafeBloqueadoAte: 0 };
  assert.deepEqual(proximoEstado(ocioso, t), { estado: 'pausa', destino: 'copa' });
  assert.equal(proximoEstado({ ...ocioso, ultimaAtividadeEquipe: t - 1000 }, t).estado, 'na_mesa'); // alguém trabalhou há pouco: todos esperam na mesa
  assert.equal(proximoEstado({ ...ocioso, trabalhando: true }, t).estado, 'trabalhando');
  assert.equal(PERSONALIDADE.nabu, undefined); // quem não está na tabela usa o padrão (copa), então qualquer agente de andar funciona
});

test('texto do estado: o nome sobre o agente diz o que ele faz agora, com o status real do runtime', () => {
  assert.equal(textoDoEstado({ estado: 'na_mesa' }, 'ocioso'), 'Na mesa, aguardando a próxima pauta');
  assert.equal(textoDoEstado({ estado: 'trabalhando' }, 'trabalhando', 'montando o fluxo'), 'montando o fluxo');
  assert.equal(textoDoEstado({ estado: 'pausa' }), 'Tomando um café');
  assert.equal(textoDoEstado({ estado: 'reuniao' }), 'Na reunião diária');
  assert.equal(textoDoEstado({ estado: 'apresentando', bloco: { atividade: 'reuniao' } }), 'Conduz a reunião diária');
  assert.equal(textoDoEstado({ estado: 'na_mesa' }, 'falhou'), 'falhou');
});

test('todo andar com sala 3D no andar.json tem a página, a entrada do elevador e o mesmo nome (uma fonte de verdade, sem divergir)', async () => {
  const { ANDARES } = await import('../public/ui/elevador.js');
  const raiz = fileURLToPath(new URL('../andares/', import.meta.url));
  const comCena = fs.readdirSync(raiz, { withFileTypes: true }).filter((d) => d.isDirectory())
    .map((d) => JSON.parse(fs.readFileSync(`${raiz}${d.name}/andar.json`, 'utf8'))).filter((a) => a.cena);
  assert.ok(comCena.length >= 3, 'esperava Paraíso, andar 10 e andar 9');
  for (const a of comCena) {
    assert.ok(fs.existsSync(fileURLToPath(new URL(`../public${a.cena}`, import.meta.url))), `${a.cena} não existe em public/`);
    const e = Object.values(ANDARES).find((x) => x.url === a.cena);
    assert.ok(e, `${a.nome}: falta a entrada em ui/elevador.js (ANDARES)`);
    assert.equal(e.nome, a.nome, `${a.cena}: o nome no elevador difere do andar.json`);
  }
});

test('andar 7: a sala vem do montador comum (mesmas paredes do Paraíso, ficha, cliques e vida) e o tema não tem rosa', async () => {
  const { TEMAS, ESTACOES, estacaoDoAgente, ehRosado } = await import('../public/andar-tema.js');
  const m = ler('public/sala/montar-andar.js'), a7 = ler('public/andar7.js'), sala = ler('public/sala.js');
  assert.match(a7, /montarAndar\(\{ id: 'automacao', numero: 7, tema: TEMAS\.automacao \}\)/);
  for (const cor of ['0xe9e3d8', '0xd8d2c6']) { assert.ok(sala.includes(`parede: ${cor}`)); assert.ok(m.includes(cor), `o montador não usa a parede ${cor} do Paraíso`); }
  assert.match(m, /ligarCliques\(\{[^}]*maquete: escritorio\.maquete[^}]*torre[^}]*ficha/);
  assert.match(m, /montarFicha\(\{/);
  assert.match(m, /criarVida\(\{/);
  assert.match(m, /animar: Boolean\(tema\.fachadaAnimada\) && !calmo/);
  assert.doesNotMatch(m, /PointLight|SpotLight|speechSynthesis|AudioContext|autoplay/i);
  // o tema não escolhe a parede: a ÚNICA exceção é a lanhouse do andar 10 (parede escura desde 14/10, confirmada pelo Victor em 17/10)
  assert.deepEqual(Object.entries(TEMAS).filter(([, t]) => t.parede !== undefined).map(([k]) => k), ['fabrica']);
  const t = TEMAS.automacao;
  assert.equal(ehRosado(t.piso.cor), false);
  assert.equal(ehRosado(t.tapete), false);
  assert.deepEqual(ESTACOES, ['alva', 'atlas', 'nova', 'maia', 'leo']);
  assert.equal(estacaoDoAgente(0, 'quetzalcoatl'), 'alva');   // o gerente na cabeceira
  assert.equal(estacaoDoAgente(4, 'tlazolteotl'), 'leo');
  assert.equal(estacaoDoAgente(5, 'nisaba'), 'nisaba');       // da 6ª pessoa em diante, mesa extra identificada pelo próprio id
  const html = ler('public/andar7.html');
  for (const id of ['cena', 'vistas', 'chips', 'btn-torre', 'torre-hud', 'ficha', 'ficha-conteudo', 'fechar-ficha', 'btn-textos', 'andar-fps']) assert.ok(html.includes(`id="${id}"`), `andar7.html sem #${id}`);
  assert.ok(html.includes('/andar7.js'));
  assert.doesNotMatch(html, /a9|Andar 9 em 3D/);
});
