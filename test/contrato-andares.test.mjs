// Contrato dos andares: nível medido no disco (papel → identidade → vivo → administrável). Flag sem evidência reprova; nível não pode cair sem ninguém ver.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarAndares } from '../src/torre.mjs';
import { NIVEIS, conformidade, conformidadeDoPredio, idsDoAndar, mentiras } from '../src/contrato-andar.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const LAUNCHER = path.resolve(RAIZ, '..', '..', 'tools', 'atalhos', 'iniciar-alethe.bat');
const real = () => conformidadeDoPredio({ raiz: RAIZ, andares: carregarAndares(), launcher: LAUNCHER });
const porId = (lista) => Object.fromEntries(lista.map((r) => [r.id, r]));

// Estado medido em 18/12/2026. O launcher deixou de iniciar o prédio em 09/11; os três laços ficam fora do nível administrável.
// Quando mudar, atualize também docs/CONTRATO-DOS-ANDARES.md.
const ESPERADO = { paraiso: 3, canais: 2, fabrica: 2, automacao: 2, comercio: 0, freelance: 2 };
const faltasDoNivel3 = (andar) => andar.itens.filter((i) => i.nivel === 3 && !i.ok).map((i) => i.id);

test('o prédio hoje: cada andar no nível medido, e o que falta para subir é exatamente a lista combinada', () => {
  const r = porId(real());
  assert.deepEqual(Object.fromEntries(Object.entries(r).map(([id, x]) => [id, x.nivel])), ESPERADO);
  assert.deepEqual(faltasDoNivel3(r.fabrica), ['laco-24h'], 'o launcher atual não inicia o laço da Fábrica');
  assert.deepEqual(faltasDoNivel3(r.automacao), ['laco-24h'], 'o launcher atual não inicia o laço da Automação');
  assert.deepEqual(faltasDoNivel3(r.canais), ['laco-24h'], 'o launcher atual não inicia o laço de Canais');
  for (const id of ['fabrica', 'automacao', 'canais']) assert.match(r[id].falta[0], /launcher não o sobe/);
  assert.deepEqual(r.paraiso.falta, []);
  assert.deepEqual(r.comercio.itens.map((i) => i.id), ['andar-json'], 'andar em construção: só o papel é cobrado');
});

test('andar ativo nunca fica abaixo de "vivo" e nenhum andar declara flag sem evidência', () => {
  const lista = real();
  for (const a of lista.filter((x) => x.status === 'ativo')) assert.ok(a.nivel >= 2, `${a.nome} caiu para o nível ${a.nivel}: ${a.falta.join(' | ')}`);
  assert.deepEqual(lista.flatMap(mentiras), []);
  assert.deepEqual(NIVEIS, ['papel', 'identidade', 'vivo', 'administravel']);
});

test('ids de agente não se repetem entre andares (a caixa chama o agente pelo id)', () => {
  const todos = carregarAndares().flatMap(idsDoAndar);
  assert.equal(new Set(todos).size, todos.length, `repetidos: ${todos.filter((id, i) => todos.indexOf(id) !== i).join(', ')}`);
});

// ---- o medidor em si, com um andar inventado numa pasta temporária (nada do prédio real)
function andarFalso({ comandos = false, equipe = false, laco = false, codigo = '', launcherComLaco = false } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'contrato-'));
  const raiz = path.join(base, 'VIRTUAL-3D'), repo = path.join(base, 'andar-zeta');
  fs.mkdirSync(path.join(raiz, 'public'), { recursive: true }); fs.writeFileSync(path.join(raiz, 'public', 'andar-zeta.html'), '<html></html>');
  fs.mkdirSync(path.join(repo, 'data'), { recursive: true }); fs.mkdirSync(path.join(repo, 'src'), { recursive: true }); fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'data', 'estado.json'), JSON.stringify({ agentes: { zeta: {}, z1: {} } }));
  fs.writeFileSync(path.join(repo, 'src', 'laco.mjs'), codigo);
  if (laco) fs.writeFileSync(path.join(repo, 'scripts', 'zeta-24h.cmd'), '@echo off');
  const launcher = path.join(base, 'iniciar.bat'); fs.writeFileSync(launcher, launcherComLaco ? 'wscript subir-oculto.vbs "x\\zeta-24h.cmd"' : '@echo off');
  const andar = { id: 'zeta', numero: 5, nome: 'Zeta', status: 'ativo', missao: 'm', cena: '/andar-zeta.html', gerente: { id: 'zeta' }, agentes: [{ id: 'z1' }],
    runtime: { estado: '../andar-zeta/data', ...(laco ? { laco: '../andar-zeta/scripts/zeta-24h.cmd' } : {}), ...(comandos ? { comandos: true } : {}), ...(equipe ? { equipe_controle: true } : {}) } };
  return conformidade(andar, { raiz, andaresDir: path.join(base, 'sem-andares'), launcher, todos: [andar] });
}
const item = (r, id) => r.itens.find((i) => i.id === id);

test('medidor: flag sem código atrás MENTE e reprova (comandos, equipe); com o código atrás passa', () => {
  const mente = andarFalso({ comandos: true, equipe: true, laco: true, launcherComLaco: true, codigo: '// nada aqui lê a caixa nem a equipe' });
  assert.equal(item(mente, 'caixa-comandos').ok, false);
  assert.match(item(mente, 'caixa-comandos').detalhe, /a flag mente/);
  assert.match(item(mente, 'equipe').detalhe, /a flag mente/);
  assert.equal(mentiras(mente).length, 2);
  const honesto = andarFalso({ comandos: true, equipe: true, laco: true, launcherComLaco: true, codigo: "import { comandosPendentes, registrarPergunta } from 'caixa.mjs'; comandosPendentes(d); registrarPergunta(d, {}); lerEquipe(d);" });
  assert.deepEqual(honesto.itens.filter((i) => i.nivel === 3 && !i.ok), [], 'tudo do nível 3 passa quando o código existe');
  assert.equal(honesto.nivel, 0, 'sem os contratos .md o andar nem passa do nível 0: o nível é o degrau mais alto SEM buraco embaixo');
});

test('medidor: laço só conta se o script existe E o launcher o sobe; sem runtime.laco o andar "só roda quando alguém aciona"', () => {
  assert.match(item(andarFalso({}), 'laco-24h').detalhe, /sem runtime\.laco/);
  assert.match(item(andarFalso({ laco: true }), 'laco-24h').detalhe, /launcher não o sobe/);
  assert.equal(item(andarFalso({ laco: true, launcherComLaco: true }), 'laco-24h').ok, true);
  const sem = andarFalso({ codigo: 'x' });
  assert.equal(item(sem, 'caixa-perguntas').ok, false);
  assert.match(item(sem, 'caixa-perguntas').detalhe, /nenhum agente do andar pergunta/);
});

test('medidor: andar sem gerente, sem agentes ou com id repetido reprova no nível 0', () => {
  const base = { id: 'q', numero: 3, nome: 'Q', status: 'ativo', missao: 'm' };
  const r0 = (a, todos = []) => conformidade({ ...base, ...a }, { raiz: RAIZ, todos: [...todos, { ...base, ...a }] });
  assert.match(r0({ agentes: [] }).falta.join(' '), /agentes/);
  assert.match(r0({ agentes: [{ id: 'a' }] }).falta.join(' '), /gerente/);
  assert.equal(r0({ gerente: { id: 'g' }, agentes: [{ id: 'a' }] }).itens[0].ok, true);
  const outro = { id: 'outro', numero: 4, nome: 'O', status: 'ativo', missao: 'm', gerente: { id: 'g' }, agentes: [] };
  assert.match(r0({ gerente: { id: 'g' }, agentes: [{ id: 'a' }] }, [outro]).falta.join(' '), /já existem em outro andar \(g\)/);
  assert.equal(r0({ gerente: { id: 'g' }, agentes: [{ id: 'a' }], status: 'em_construcao' }).nota.includes('em_construcao'), true);
});
