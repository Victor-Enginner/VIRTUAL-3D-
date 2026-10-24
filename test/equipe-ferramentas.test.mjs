// Equipe do andar (em espera por padrão) e menu de ferramentas reais do andar 9.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { controlavel, definirEquipe, lerEquipe } from '../src/equipe-andar.mjs';
import { lerFerramentas, sondar } from '../src/ferramentas-andar.mjs';
import { textoDoEstado } from '../public/sala/vida-texto.js';

const ler = (rel) => fs.readFileSync(fileURLToPath(new URL(`../${rel}`, import.meta.url)), 'utf8');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'equipe-'));

test('a equipe sobe em espera, só vira ativa quando o Victor pede e o estado fica no runtime do andar', () => {
  const dir = tmp();
  assert.deepEqual(lerEquipe(dir), { ativa: false, desde: null }); // sem arquivo: nunca foi ativada
  const e = definirEquipe(dir, true, new Date('2026-10-17T12:00:00Z'));
  assert.deepEqual(lerEquipe(dir), { ativa: true, desde: '2026-10-17T12:00:00.000Z' });
  assert.equal(e.ativa, true);
  definirEquipe(dir, false);
  assert.equal(lerEquipe(dir).ativa, false);
  assert.throws(() => definirEquipe(dir, 'sim'), /true ou false/);
  fs.writeFileSync(path.join(dir, 'equipe.json'), '{quebrado');
  assert.equal(lerEquipe(dir).ativa, false); // arquivo corrompido nunca liga a equipe
});

test('só os andares 7, 9 e 10 declaram o controle de equipe (os outros não fingem ter botão)', () => {
  const andar = (id) => JSON.parse(ler(`andares/${id}/andar.json`));
  assert.equal(controlavel(andar('canais')), true);
  assert.equal(controlavel(andar('fabrica')), true);
  assert.equal(controlavel(andar('automacao')), true);
  assert.equal(controlavel(andar('freelance')), false);
  assert.match(fs.readFileSync(fileURLToPath(new URL('../../andar-automacao/src/laco.mjs', import.meta.url)), 'utf8'), /lerEquipe\(dir\)/, 'o laço do andar 7 lê a equipe a cada rodada');
  const nabu = fs.readFileSync(fileURLToPath(new URL('../../andar-canais/scripts/nabu-rodar.mjs', import.meta.url)), 'utf8');
  assert.match(nabu, /lerEquipe\(path\.join\(raiz, 'data'\)\)\.ativa/, 'o ciclo do Nabu precisa respeitar a espera');
  assert.match(nabu, /--forcar/);
  const hefesto = fs.readFileSync(fileURLToPath(new URL('../../andar-fabrica/scripts/hefesto-rodar.mjs', import.meta.url)), 'utf8');
  assert.match(hefesto, /lerEquipe\(path\.join\(raiz, 'data'\)\)\.ativa/, 'o ciclo avulso do Hefesto também respeita a espera');
  assert.match(hefesto, /--forcar/);
  assert.match(fs.readFileSync(fileURLToPath(new URL('../../andar-fabrica/src/laco.mjs', import.meta.url)), 'utf8'), /lerEquipe\(dir\)/, 'e o laço do andar 10 lê a equipe a cada rodada');
});

test('ferramentas: só endereço local, só o que está no JSON, e "no ar" vem da sonda (nunca escrito à mão)', async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'ferramentas.json'), JSON.stringify({ ferramentas: [
    { id: 'a', nome: 'A', url: 'http://127.0.0.1:41400/', icone: 'voz' },
    { id: 'b', nome: 'B', url: 'https://exemplo.com/' }, // fora da máquina: descartada
    { id: 'c', nome: 'C', url: 'http://127.0.0.1.exemplo.com/' }, // truque de domínio: descartada
    { id: 'p', nome: 'P', planejada: true }, // planejada sem dizer o que falta: descartada
    { nome: 'sem id', url: 'http://127.0.0.1:1/' }] }));
  const lista = lerFerramentas(dir);
  assert.deepEqual(lista.map((f) => f.id), ['a']);
  const buscar = async (url) => { if (url.includes('41400')) throw new Error('recusou'); return {}; };
  assert.equal((await sondar(lista, { buscar }))[0].no_ar, false);
  assert.equal((await sondar(lista, { buscar: async () => ({}) }))[0].no_ar, true);
  assert.deepEqual(lerFerramentas(tmp()), []);
  const real = lerFerramentas(fileURLToPath(new URL('../andares/canais', import.meta.url)));
  assert.ok(real.length >= 5);
  const reais = real.filter((f) => !f.planejada), planejadas = real.filter((f) => f.planejada);
  assert.ok(reais.every((f) => /^http:\/\/127\.0\.0\.1:\d+\/$/.test(f.url)), 'o que abre é só endereço local');
  // as ferramentas do plano do Victor estão no menu: DarkFlix (ainda sem endereço) e AutoSocial (contêiner local)
  assert.deepEqual(planejadas.map((f) => f.id), ['darkflix']);
  assert.ok(planejadas.every((f) => f.url === null && f.falta.length > 20), 'planejada diz o que falta e não tem como abrir');
  assert.equal(reais.find((f) => f.id === 'autosocial').url, 'http://127.0.0.1:41410/');
  const sond = await sondar(real, { buscar: async () => ({}) });
  assert.ok(sond.filter((f) => f.planejada).every((f) => f.no_ar === null), 'planejada nunca aparece como no ar');
  assert.ok(sond.filter((f) => !f.planejada).every((f) => f.no_ar === true));
  const direto = lerFerramentas(dir); // a lista de teste (sem planejadas) segue igual
  assert.ok(direto.every((f) => f.planejada === false));
});

test('sala: o montador liga o botão de equipe, o menu de ferramentas e a espera da vida; em espera ninguém sai da mesa', () => {
  const m = ler('public/sala/montar-andar.js'), v = ler('public/sala/vida.js');
  assert.match(m, /ligarEquipe\(\{ btn: \$\('#btn-pausa'\)/);
  assert.match(m, /montarFerramentas\(\{ palco/);
  assert.match(m, /emEspera: \(\) => equipe\.espera/);
  assert.match(v, /emEspera\(\) && !trabalhando \? \{ estado: 'espera', destino: 'mesa' \}/);
  assert.equal(textoDoEstado({ estado: 'espera' }), 'Em espera: aguardando você ativar a equipe');
  // equipe ativa ("estamos trabalhando"): todos sentados e digitando, ninguém sai da mesa; o texto continua honesto com o runtime
  assert.match(v, /equipeAtiva\(\) \? \{ estado: trabalhando \? 'trabalhando' : 'ativa', destino: 'mesa' \}/);
  assert.match(v, /a\.p\.tocar\(trabalhando \|\| a\.estado === 'ativa' \? 'digitando' : 'sentado'\)/);
  assert.match(m, /equipeAtiva: \(\) => equipe\.ativa/);
  assert.equal(textoDoEstado({ estado: 'ativa' }, 'aguardando a próxima tarefa'), 'Equipe ativa, na mesa');
  assert.equal(textoDoEstado({ estado: 'ativa' }, 'falhou'), 'falhou');
  const p = ler('public/sala/painel-andar.js');
  assert.doesNotMatch(p, /speechSynthesis|AudioContext|autoplay|setInterval/i);
});
