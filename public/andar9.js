// Andar 9 · Fábrica de Canais (Nabu, Shamash, Enheduanna, Inanna, Enki, Nisaba).
// A sala inteira vem de sala/montar-andar.js (mesma planta e paredes do Paraíso, ficha, clique na Torre, vida dos agentes, fila de produtos);
// aqui só o que é deste andar: o id no andar.json, o número no elevador e o tema (andar-tema.js: pedra clara e tapetes azul-lápis).
import { montarAndar } from './sala/montar-andar.js';
import { TEMAS } from './andar-tema.js';

window.__andar = await montarAndar({ id: 'canais', numero: 9, tema: TEMAS.canais });
