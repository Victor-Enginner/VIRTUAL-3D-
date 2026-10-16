// Prédio 24/7 (missão 2): mata o servidor DE VERDADE debaixo do supervisor (scripts/religar.mjs) e mede a volta.
// Pronto quando: a equipe volta ao estado anterior em menos de 10 s. Par de contraste: pausada volta pausada.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { ESPERA_MAX_MS, ESPERA_MIN_MS, VIDA_ESTAVEL_MS, proximaEspera } from '../scripts/religar.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const LIMITE_MS = 10_000;
let sup, base, tmp, ultimoPid;

const portaLivre = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function saude() { try { const r = await fetch(base + '/api/saude', { signal: AbortSignal.timeout(1000) }); return r.ok ? await r.json() : null; } catch { return null; } }
const post = (rota) => fetch(base + rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });

// espera um servidor de pid diferente de `antigo` responder; devolve a saúde e quanto demorou
async function voltaDepoisDe(antigo) {
  const t0 = Date.now();
  while (Date.now() - t0 < 20_000) {
    const s = await saude();
    if (s && s.pid !== antigo) { ultimoPid = s.pid; return { s, ms: Date.now() - t0 }; }
    await esperar(100);
  }
  throw new Error('o servidor não voltou em 20 s');
}

before(async () => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prospector-religar-'));
  const porta = await portaLivre();
  base = `http://127.0.0.1:${porta}`;
  sup = spawn(process.execPath, ['scripts/religar.mjs'], { cwd: RAIZ, stdio: 'ignore', env: { ...process.env, PORT: String(porta), DATA_DIR: tmp, ACESSO_SENHA: '', ESPECTADOR_SENHA: '', ATLAS_DESLIGADO: '1', OPENWA_URL: 'http://127.0.0.1:1', OLLAMA_URL: 'http://127.0.0.1:1', RELIGANDO: '' } });
  await voltaDepoisDe(undefined);
});

after(() => {
  sup?.kill();
  if (ultimoPid) try { process.kill(ultimoPid); } catch { /* já saiu */ }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* Windows segura o banco por um instante */ }
});

test('espera: queda isolada religa rápido; laço de erro dobra até o teto e volta ao mínimo quando estabiliza', () => {
  assert.equal(proximaEspera(0, 100), ESPERA_MIN_MS);
  assert.equal(proximaEspera(ESPERA_MIN_MS, 100), 2 * ESPERA_MIN_MS);
  assert.equal(proximaEspera(ESPERA_MAX_MS, 100), ESPERA_MAX_MS);
  assert.equal(proximaEspera(ESPERA_MAX_MS, VIDA_ESTAVEL_MS), ESPERA_MIN_MS);
});

test('ligado pelo supervisor pela 1ª vez: a equipe começa em espera (regra de quem liga)', async () => {
  assert.equal((await saude()).pausado, true);
});

test('servidor morto com a equipe trabalhando: volta trabalhando em menos de 10 s', async () => {
  await post('/api/agentes/retomar');
  const antes = await saude();
  assert.equal(antes.pausado, false);
  process.kill(antes.pid, 'SIGKILL');
  const { s, ms } = await voltaDepoisDe(antes.pid);
  assert.equal(s.pausado, false, 'a queda não pode deixar a equipe parada');
  assert.ok(ms < LIMITE_MS, `voltou em ${ms} ms (limite ${LIMITE_MS})`);
});

test('contraste: servidor morto com a equipe pausada volta pausado em menos de 10 s', async () => {
  await post('/api/agentes/pausar');
  const antes = await saude();
  assert.equal(antes.pausado, true);
  process.kill(antes.pid, 'SIGKILL');
  const { s, ms } = await voltaDepoisDe(antes.pid);
  assert.equal(s.pausado, true, 'religar não pode retomar quem você pausou');
  assert.ok(ms < LIMITE_MS, `voltou em ${ms} ms (limite ${LIMITE_MS})`);
});
