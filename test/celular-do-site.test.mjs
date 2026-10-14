import test from 'node:test';
import assert from 'node:assert/strict';
import { analisarHtml, telefonesDoHtml } from '../src/auditoria.mjs';
import { celularDoSite } from '../src/agentes.mjs';

test('pega números só de links: wa.me, api.whatsapp.com e tel:, nunca de texto solto', () => {
  const html = `<a href="https://wa.me/595981234567">WhatsApp</a>
    <a href="https://api.whatsapp.com/send?text=oi&amp;phone=5516992382945">zap</a>
    <a href='tel:+351 912 345 678'>ligar</a>
    <p>CNPJ 12.345.678/0001-90 · fone (16) 3704-2432</p>`;
  assert.deepEqual(telefonesDoHtml(html), ['595981234567', '5516992382945', '351912345678']);
  assert.deepEqual(analisarHtml('<p>sem links</p>').telefones_site, []);
});

test('troca o fixo pelo celular do site conforme o país do lead; nada se o site não tem celular', () => {
  assert.equal(celularDoSite({ pais: 'PY', telefone_tipo: 'fixo' }, ['59521607057', '595981234567']), '595981234567');
  assert.equal(celularDoSite({ pais: 'BR', telefone_tipo: null }, ['5516992382945']), '5516992382945');
  assert.equal(celularDoSite({ pais: 'PT', telefone_tipo: 'fixo' }, ['351213471738']), null);
  assert.equal(celularDoSite({ pais: 'BR', telefone_tipo: 'celular' }, ['5516992382945']), null);
});
