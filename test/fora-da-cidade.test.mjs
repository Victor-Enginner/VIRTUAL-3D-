// O Maps devolve negócios de cidades vizinhas: a Nova descarta quem fica fora da cidade buscada antes da Maia escrever.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cidadeDoEndereco, foraDaCidade } from '../src/localidades.mjs';

test('lê cidade e UF do fim do endereço do Maps', () => {
  assert.deepEqual(cidadeDoEndereco('R. João Urias Gomes, 1024 - Vila Toninho, São José do Rio Preto - SP, 15077-060'), { cidade: 'São José do Rio Preto', uf: 'SP' });
  assert.deepEqual(cidadeDoEndereco('Av. Brasil, 10 - Centro, Franca - SP'), { cidade: 'Franca', uf: 'SP' });
  assert.equal(cidadeDoEndereco('Rua sem cidade, 12'), null);
  assert.equal(cidadeDoEndereco(null), null);
});

test('fora da cidade só quando o endereço nomeia outra cidade', () => {
  const rp = 'R. João Urias Gomes, 1024 - Vila Toninho, São José do Rio Preto - SP, 15077-060';
  assert.deepEqual(foraDaCidade({ cidade: 'Sales', uf: 'SP', endereco: rp }), { cidade: 'São José do Rio Preto', uf: 'SP' });
  assert.equal(foraDaCidade({ cidade: 'São José do Rio Preto', uf: 'SP', endereco: rp }), null);
  assert.equal(foraDaCidade({ cidade: 'sao jose do rio preto', uf: 'SP', endereco: rp }), null, 'acento e caixa não contam');
  assert.equal(foraDaCidade({ cidade: 'Franca', uf: 'SP', endereco: 'Rua X, 1' }), null, 'sem formato não descarta');
  assert.equal(foraDaCidade({ cidade: 'San Pablo', pais: 'PY', endereco: 'Sociedad 1074, Asunción 001210, Paraguay' }), null, 'fora do Brasil não afirma');
});
