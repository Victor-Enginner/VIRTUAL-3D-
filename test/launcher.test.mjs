// O launcher do ícone da Alethe (tools/atalhos/iniciar-alethe.bat) sobe em 2 etapas (decisão do Victor, 21/10/2026: o PC engasgava com tudo junto):
//   1ª etapa = gateways + Alethe, sozinhas. 2ª etapa (:predio) = 90 s depois, em prioridade baixa: o servidor e os laços dos andares. O Jev saiu do ícone.
// Este teste guarda essa decisão: laço novo na etapa errada, Jev de volta no ícone, prioridade normal ou espera menor que 90 s reprovam aqui.
// O launcher mora FORA deste repositório (O:\DEV\A JORNADA\tools): sem ele a verificação do arquivo real é pulada; os casos com texto inventado rodam em qualquer máquina.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const LAUNCHER = path.resolve(RAIZ, '..', '..', 'tools', 'atalhos', 'iniciar-alethe.bat');

// lista de defeitos do launcher (vazia = respeita a decisão). Só olha comandos: linhas `rem` (comentário) não contam.
function defeitos(txt) {
  const erros = [];
  if (/[^\x00-\x7f]/.test(txt)) erros.push('tem caractere fora do ASCII (o console do Windows nem sempre está em UTF-8)');
  if (/[^\r]\n/.test(txt)) erros.push('tem linha sem CRLF (goto e rótulo do .bat podem quebrar)');
  const linhas = txt.split(/\r?\n/);
  const iRotulo = linhas.findIndex((l) => /^:predio\s*$/i.test(l));
  if (iRotulo < 0) return [...erros, 'não tem o rótulo :predio (2ª etapa)'];
  if (!linhas.some((l) => /^if \/i "%~1"=="predio" goto :predio\s*$/i.test(l))) erros.push('não desvia para :predio quando recebe o argumento "predio"');
  const comandos = (ls) => ls.filter((l) => l.trim() && !/^\s*rem\b/i.test(l));
  const etapa1 = comandos(linhas.slice(0, iRotulo)), etapa2 = comandos(linhas.slice(iRotulo + 1));

  // 1ª etapa: nada do prédio e nada do Jev
  for (const pesado of ['servidor-com-religar', 'hefesto-24h', 'nabu-24h', 'jev-tudo', 'jev-showcase', ':4300', ':4100']) {
    if (etapa1.some((l) => l.toLowerCase().includes(pesado))) erros.push(`a 1ª etapa mexe com "${pesado}": isso é da 2ª etapa (ou nem sobe mais com a Alethe)`);
  }
  if (!etapa1.some((l) => /^start\b.*\/min\b.*\/belownormal\b.*\bcmd \/c ""%~f0" predio"\s*$/i.test(l))) erros.push('a 1ª etapa não agenda a 2ª (start /min /belownormal cmd /c ""%~f0" predio")');
  if (!etapa1.some((l) => /status-alethe\.mjs" --so-base\b/i.test(l))) erros.push('o quadro da 1ª etapa precisa do --so-base (o prédio ainda não subiu: sem isso o quadro espera 30 s e acusa "fora do ar")');
  if (etapa1.at(-1)?.trim().toLowerCase() !== 'exit /b') erros.push('a 1ª etapa não termina em exit /b: cairia dentro da 2ª');

  // 2ª etapa: espera ≥ 90 s antes de subir qualquer coisa, e tudo em prioridade baixa
  const iEspera = etapa2.findIndex((l) => /^ping -n \d+ 127\.0\.0\.1/i.test(l));
  const espera = iEspera >= 0 ? Number(etapa2[iEspera].match(/-n (\d+)/)[1]) - 1 : 0;
  if (espera < 90) erros.push(`a 2ª etapa espera ${espera} s antes de subir (o combinado é 90 s)`);
  const iPrimeiro = etapa2.findIndex((l) => /^\s*(start|wscript)\b/i.test(l));
  if (iPrimeiro >= 0 && iPrimeiro < iEspera) erros.push('a 2ª etapa sobe algo antes de esperar');
  const servidor = etapa2.find((l) => /servidor-com-religar/i.test(l));
  if (!servidor) erros.push('a 2ª etapa não sobe o servidor (servidor-com-religar.cmd)');
  else if (!/\/(belownormal|low)\b/i.test(servidor)) erros.push('o servidor sobe sem prioridade baixa');
  for (const laco of ['hefesto-24h.cmd', 'nabu-24h.cmd']) {
    const l = etapa2.find((x) => x.toLowerCase().includes(laco));
    if (!l) erros.push(`a 2ª etapa não sobe o laço ${laco}`);
    else if (!/\bstart\b.*\/(low|belownormal)\b/i.test(l)) erros.push(`o laço ${laco} sobe sem prioridade baixa`);
  }
  if (etapa2.at(-1)?.trim().toLowerCase() !== 'exit /b') erros.push('a 2ª etapa não termina em exit /b');
  return erros;
}

// launcher inventado, curto, que respeita tudo (caminhos com "/" só para o teste não depender de barra invertida)
const ETAPA1 = [
  '@echo off', 'rem Abre o ALETHE', 'if /i "%~1"=="predio" goto :predio', 'title ALETHE', 'netstat -ano | findstr /r /c:":41010 .*LISTENING" >nul',
  'start "Predio - sobe em 90 s (pode deixar)" /min /belownormal cmd /c ""%~f0" predio"', 'node "%~dp0status-alethe.mjs" --so-base --esperar 30', 'call npm run app', 'pause', 'exit /b',
];
const ETAPA2 = [
  ':predio', 'rem 2a etapa', 'ping -n 91 127.0.0.1 >nul', 'netstat -ano | findstr /r /c:":4300 .*LISTENING" >nul', 'if errorlevel 1 (',
  '    start "Prospector - servidor" /min /belownormal cmd /c "X:/VIRTUAL-3D/scripts/servidor-com-religar.cmd"', ')', 'ping -n 11 127.0.0.1 >nul',
  'start "" /low wscript.exe "X:/subir-oculto.vbs" "X:/andar-fabrica/hefesto-24h.cmd"', 'ping -n 11 127.0.0.1 >nul',
  'start "" /low wscript.exe "X:/subir-oculto.vbs" "X:/andar-canais/nabu-24h.cmd"', 'exit /b',
];
const montar = (e1 = ETAPA1, e2 = ETAPA2) => [...e1, ...e2, ''].join('\r\n');
const sem = (linhas, trecho) => linhas.filter((l) => !l.includes(trecho));
const troca = (linhas, de, para) => linhas.map((l) => l.replace(de, para));

test('o launcher de referência respeita a decisão (e os casos abaixo provam que o teste enxerga cada defeito)', () => {
  assert.deepEqual(defeitos(montar()), []);
});

test('defeitos: laço ou servidor na 1ª etapa, Jev de volta no ícone', () => {
  const nabuNaEtapa1 = montar([...ETAPA1.slice(0, -1), 'wscript.exe "X:/subir-oculto.vbs" "X:/andar-canais/nabu-24h.cmd"', 'exit /b'], ETAPA2);
  assert.match(defeitos(nabuNaEtapa1).join('|'), /1ª etapa mexe com "nabu-24h"/);
  const jev = montar([...ETAPA1.slice(0, -1), 'wscript.exe "X:/subir-oculto.vbs" "X:/jev-showcase/scripts/jev-tudo.cmd"', 'exit /b'], ETAPA2);
  assert.match(defeitos(jev).join('|'), /1ª etapa mexe com "jev-tudo"/);
  const servidorNaEtapa1 = montar([...ETAPA1.slice(0, -1), 'start "S" /min cmd /c "X:/scripts/servidor-com-religar.cmd"', 'exit /b'], ETAPA2);
  assert.match(defeitos(servidorNaEtapa1).join('|'), /1ª etapa mexe com "servidor-com-religar"/);
});

test('defeitos: prioridade normal, espera curta, subir antes de esperar', () => {
  assert.match(defeitos(montar(ETAPA1, troca(ETAPA2, ' /low ', ' '))).join('|'), /laço hefesto-24h\.cmd sobe sem prioridade baixa/);
  assert.match(defeitos(montar(ETAPA1, troca(ETAPA2, '/min /belownormal cmd /c "X:/VIRTUAL', '/min cmd /c "X:/VIRTUAL'))).join('|'), /servidor sobe sem prioridade baixa/);
  assert.match(defeitos(montar(ETAPA1, troca(ETAPA2, 'ping -n 91', 'ping -n 31'))).join('|'), /espera 30 s antes de subir/);
  const subindoAntes = [ETAPA2[0], ETAPA2[8], ...ETAPA2.slice(1, 8), ...ETAPA2.slice(9)];
  assert.match(defeitos(montar(ETAPA1, subindoAntes)).join('|'), /sobe algo antes de esperar/);
  assert.match(defeitos(montar(troca(ETAPA1, ' /belownormal', ''), ETAPA2)).join('|'), /não agenda a 2ª/);
});

test('defeitos: sem o desvio para :predio, sem exit /b antes dele, quadro sem --so-base, sem laço da 2ª etapa', () => {
  assert.match(defeitos(montar(sem(ETAPA1, 'goto :predio'), ETAPA2)).join('|'), /não desvia para :predio/);
  assert.match(defeitos(montar(sem(ETAPA1, 'exit /b'), ETAPA2)).join('|'), /1ª etapa não termina em exit \/b/);
  assert.match(defeitos(montar(troca(ETAPA1, ' --so-base', ''), ETAPA2)).join('|'), /precisa do --so-base/);
  assert.match(defeitos(montar(ETAPA1, sem(ETAPA2, 'nabu-24h'))).join('|'), /não sobe o laço nabu-24h\.cmd/);
  assert.match(defeitos(montar(ETAPA1, sem(ETAPA2, 'servidor-com-religar'))).join('|'), /não sobe o servidor/);
  assert.match(defeitos(montar(ETAPA1, sem(ETAPA2, 'exit /b').concat([''])).replace(/\r\n$/, '')).join('|'), /2ª etapa não termina em exit \/b/);
});

test('defeitos: arquivo com LF solto ou acento (o .bat quebra em silêncio)', () => {
  assert.match(defeitos(montar().replace(/\r\n/g, '\n')).join('|'), /sem CRLF/);
  assert.match(defeitos(montar().replace('Abre o ALETHE', 'Abre o ALETHÉ')).join('|'), /fora do ASCII/);
});

test('o launcher REAL desta máquina respeita a decisão (pulado se a pasta tools não existe aqui)', { skip: !fs.existsSync(LAUNCHER) && 'launcher fora desta máquina' }, () => {
  assert.deepEqual(defeitos(fs.readFileSync(LAUNCHER, 'latin1')), []);
});
