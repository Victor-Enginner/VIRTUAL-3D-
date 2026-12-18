// O launcher atual inicia os gateways e a Alethe. O servidor do prédio e os laços saíram do ícone em 09/11/2026.
// O launcher mora FORA deste repositório (O:\DEV\A JORNADA\tools); sem ele a verificação do arquivo real é pulada.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const LAUNCHER = path.resolve(RAIZ, '..', '..', 'tools', 'atalhos', 'iniciar-alethe.bat');

// Só comandos contam; linhas `rem` são comentários.
function defeitos(txt) {
  const erros = [];
  if (/[^\x00-\x7f]/.test(txt)) erros.push('tem caractere fora do ASCII (o console do Windows nem sempre está em UTF-8)');
  const comandos = txt.split(/\r?\n/).filter((l) => l.trim() && !/^\s*rem\b/i.test(l));
  if (!comandos.some((l) => /\\9router\.cmd\b/i.test(l))) erros.push('não inicia o gateway 9router');
  if (!comandos.some((l) => /\\omniroute\.cmd\b/i.test(l))) erros.push('não inicia o gateway OmniRoute');
  if (!comandos.some((l) => /\bcall\s+npm\s+run\s+app\b/i.test(l))) erros.push('não inicia a Alethe');
  for (const laco of ['servidor-com-religar.cmd', 'hefesto-24h.cmd', 'nabu-24h.cmd', 'quetzalcoatl-24h.cmd', 'jev-tudo.cmd']) {
    if (comandos.some((l) => l.toLowerCase().includes(laco))) erros.push(`não deve iniciar o prédio pelo ícone: ${laco}`);
  }
  return erros;
}

const comandosBase = [
  '@echo off',
  'wscript.exe "O:\\DEV\\A JORNADA\\tools\\gateways\\9router.cmd"',
  'wscript.exe "O:\\DEV\\A JORNADA\\tools\\gateways\\omniroute.cmd"',
  'call npm run app',
];
const montar = (comandos) => [...comandos, ''].join('\r\n');

test('a decisão atual inicia os gateways e a Alethe, sem iniciar o prédio', () => {
  assert.deepEqual(defeitos(montar(comandosBase)), []);
});

test('o verificador detecta gateway ausente, prédio reintroduzido e caractere não ASCII', () => {
  assert.match(defeitos(montar(comandosBase.filter((l) => !l.includes('9router.cmd')))).join('|'), /não inicia o gateway 9router/);
  assert.match(defeitos(montar([...comandosBase, 'start "Nabu" nabu-24h.cmd'])).join('|'), /não deve iniciar o prédio/);
  assert.match(defeitos(montar([...comandosBase, 'rem ALETHÉ'])).join('|'), /fora do ASCII/);
});

test('o launcher real desta máquina respeita a decisão atual (pulado se tools não existe)', { skip: !fs.existsSync(LAUNCHER) && 'launcher fora desta máquina' }, () => {
  assert.deepEqual(defeitos(fs.readFileSync(LAUNCHER, 'latin1')), []);
});
