// Regra do Victor (14/10/2026): em TODAS as salas e andares, mesa, cadeira, computador, teclados e os agentes com as
// cores deles NUNCA mudam. Melhorar o ambiente = trocar o resto. Este teste trava os arquivos pela impressão digital:
// se algum mudar, alguém mudou o intocável — reverter, ou pedir ao Victor e atualizar o hash com o motivo.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const NUCLEO = {
  'mesa-moderna': '5a9de82134b874be',
  'cadeira-gamer': 'e51bf2be584909b6',
  'monitor-iiyama-nc': 'f3173df4ec1b270f',
  'teclado-mecanico-azul': '425dd771fa1f89ba',
  'teclado-vortex': '2a551f144e41c0d0',
};
const pasta = fileURLToPath(new URL('../public/assets/modelos/', import.meta.url));

test('núcleo intocável: mesa, cadeira, computador e teclados são os mesmos arquivos de sempre', { skip: !fs.existsSync(pasta) && 'modelos fora deste PC' }, () => {
  for (const [slug, hash] of Object.entries(NUCLEO)) {
    const h = crypto.createHash('sha256').update(fs.readFileSync(`${pasta}${slug}.glb`)).digest('hex').slice(0, 16);
    assert.equal(h, hash, `${slug}.glb mudou`);
  }
});

test('núcleo intocável: agentes seguem pintados com a cor de cada um (vestir) sobre o Xbot', () => {
  const p = fs.readFileSync(fileURLToPath(new URL('../public/sala/personagens.js', import.meta.url)), 'utf8');
  assert.match(p, /URL_XBOT = 'https:\/\/cdn\.jsdelivr\.net\/gh\/mrdoob\/three\.js@r170\/examples\/models\/gltf\/Xbot\.glb'/);
  assert.match(p, /function vestir\(raiz, cor\)/);
  assert.match(p, /o\.material\.color\.copy\(c\)/);
});
