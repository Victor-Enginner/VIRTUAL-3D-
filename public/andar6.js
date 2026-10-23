// Andar 6 · Trabalhos Freelance (Itzamná, Ek Chuah, Ixchel, Hunahpu, Xbalanqué).
// A sala inteira vem de sala/montar-andar.js; aqui só o id no andar.json, o número no elevador e o tema (andar-tema.js).
import { montarAndar } from './sala/montar-andar.js';
import { TEMAS } from './andar-tema.js';

window.__andar = await montarAndar({ id: 'freelance', numero: 6, tema: TEMAS.freelance });
