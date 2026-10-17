// Vida dos agentes nos andares (9, 10 e os que vierem): o MESMO comportamento do Paraíso (sala.js), usando os mesmos módulos puros
// (comportamento.js, rotina.js, vagas.js, multidao.js, caminhos.js), mas sem depender do estado do Paraíso. Antes, nos outros
// andares os agentes eram bonecos sentados, parados para sempre; aqui eles reagem ao estado REAL do runtime do andar:
//   trabalhando → digita na mesa · ocioso há > 2 min com a equipe parada → café na copa (raro, 1–2 min) e volta para a mesa
//   9h → reunião diária: quem gerencia (estação "alva") apresenta na TV, os outros sentam à mesa de reunião (rotina.js)
// Conforto (docs/ACESSIBILIDADE.md): com movimento reduzido ou modo calmo ninguém sai da mesa. Nada aqui fala nem toca som.
// O Paraíso segue com a lógica própria de sala.js (que também faz conversa em roda e olhar); a migração dele para este módulo é opcional.
import * as THREE from 'three';
import { buscarCaminho } from './caminhos.js';
import { criarMultidao, entrar, fixar, passo, seguir, velocidade } from './multidao.js';
import { criarVagas, liberarVaga, livresEm, reservar, roda } from './vagas.js';
import { CAFE_DURACAO_MS, CAFE_INTERVALO_MS, CAFE_PRIMEIRO_MS, PERSONALIDADE, TEMPO_NO_PONTO_MS, escolherArea, proximoEstado, sortearPonto } from './comportamento.js';
import { blocoAgora, diaDe, planoDoDia } from './rotina.js';
import { textoDoEstado } from './vida-texto.js';

export { textoDoEstado };

const sortear = ([a, b]) => a + Math.random() * (b - a);
const eixoY = new THREE.Vector3(0, 1, 0), giroAlvo = new THREE.Quaternion();

// agentes: [{ id, posto (id da estação na planta), p (personagem de personagens.js), info:{nome,papel,cor} }]
// estadoDe(id) → { status: 'trabalhando'|'ocioso'|..., tarefa? }  ·  offsetSentado: altura do quadril sentado (a cena mede)
// emEspera(): a equipe do andar ainda não foi ativada pelo Victor → todos ficam sentados nas mesas, sem café nem reunião.
// equipeAtiva(): o Victor ativou a equipe ("estamos trabalhando") → todos sentados nas cadeiras e DIGITANDO, ninguém sai da mesa para café ou reunião.
// Nos dois casos quem o runtime marca como trabalhando segue trabalhando. Sem esses controles (andares sem botão de equipe) vale a rotina normal.
export function criarVida({ escritorio, agentes, estadoDe, offsetSentado, calmo = false, emEspera = () => false, equipeAtiva = () => false }) {
  const multidao = criarMultidao(escritorio.grade);
  const P = escritorio.pontos, G = escritorio.grade;
  // mesmos lugares do Paraíso: café na copa (balcão + roda) e reunião (cadeiras primeiro; quem sobra fica em pé)
  const vagas = criarVagas({
    copa: [...P.copa, ...roda(G, 9.6, -0.4, 4)],
    tv: P.tv,
    reuniao: [...P.reuniao, ...roda(G, -10, -6, 6, 1.45).map(({ roda: _r, ...l }) => l)],
  });
  const vivos = new Map();
  const agoraMs = () => Date.now();

  function sentar(a, digitando) {
    a.sentado = true;
    fixar(multidao, a.id, true, a.ponto?.x, a.ponto?.z);
    if (a.ponto) { a.p.grupo.position.x = a.ponto.x; a.p.grupo.position.z = a.ponto.z; if (a.ponto.rot != null) a.p.grupo.rotation.y = a.ponto.rot; }
    a.alturaY = offsetSentado;
    a.p.tocar(digitando ? 'digitando' : 'sentado');
  }
  function levantar(a) { a.sentado = false; a.alturaY = 0; fixar(multidao, a.id, false); a.p.tocar('idle'); }

  const assentoDe = (a) => ({ ...escritorio.postos[a.posto].assento, senta: true });
  const ocupacaoPara = (a) => ({
    livres: (area) => livresEm(vagas, area).length,
    presentes: (area) => [...vagas.lugares.values()].filter((l) => l.area === area && l.dono && l.dono !== a.id).length,
    ultima: a.ultimaArea || null,
  });
  function pontoDoDestino(a) {
    if (a.destino === 'mesa') { liberarVaga(vagas, a.id); return assentoDe(a); }
    const lugar = reservar(vagas, a.id, a.destino);
    if (lugar) return lugar;
    const outra = escolherArea(a.id, ocupacaoPara(a), Math.random);
    const l2 = outra && reservar(vagas, a.id, outra);
    if (l2) { a.destino = outra; a.pontoDePausa = outra; return l2; }
    a.destino = 'mesa';
    return assentoDe(a);
  }
  function irPara(a, ponto) {
    a.ponto = ponto;
    if (a.sentado) levantar(a);
    const m = multidao.agentes.get(a.id);
    const caminho = buscarCaminho(escritorio.grade, [m.x, m.z], [ponto.x, ponto.z]) || [[ponto.x, ponto.z]];
    seguir(multidao, a.id, caminho);
    a.emCaminho = true;
    a.p.tocar('walk');
  }
  function chegar(a) {
    a.emCaminho = false;
    if (a.ponto.senta) sentar(a, a.estado === 'trabalhando'); else a.p.tocar('idle');
    a.p.grupo.rotation.y = a.ponto.rot ?? a.p.grupo.rotation.y;
  }

  function adicionar(ag) {
    const assento = escritorio.postos[ag.posto].assento;
    const a = { ...ag, estado: 'na_mesa', destino: 'mesa', ponto: { ...assento, senta: true }, sentado: false, alturaY: offsetSentado, emCaminho: false,
      ultimaAtividade: agoraMs(), pontoDePausa: sortearPonto(ag.posto), trocaPontoEm: 0, cafeBloqueadoAte: agoraMs() + sortear(CAFE_PRIMEIRO_MS), cafeFimEm: null, ritmo: PERSONALIDADE[ag.posto]?.ritmo || 1 };
    entrar(multidao, a.id, assento.x, assento.z, { ritmo: 0.9 + 0.2 * Math.min(1, Math.max(0, (a.ritmo - 0.9) / 0.3)) });
    sentar(a, false);
    vivos.set(a.id, a);
    return a;
  }

  let ultimaAtividadeEquipe = -Infinity;
  function atualizarAgente(a, dt, t) {
    const info = estadoDe(a.id) || {};
    const trabalhando = info.status === 'trabalhando';
    if (trabalhando) a.ultimaAtividade = t;
    if ([...vivos.keys()].some((id) => estadoDe(id)?.status === 'trabalhando')) ultimaAtividadeEquipe = t;
    const hoje = new Date(t), dia = diaDe(hoje);
    if (a.planoDia !== dia) { a.plano = planoDoDia(a.posto, dia); a.planoDia = dia; }
    a.bloco = blocoAgora(a.plano, hoje);
    // calmo: ninguém sai da mesa (o plano do dia e o café ficam de fora); o resto da lógica é a mesma
    const dec = calmo ? { estado: trabalhando ? 'trabalhando' : 'na_mesa', destino: 'mesa' }
      : equipeAtiva() ? { estado: trabalhando ? 'trabalhando' : 'ativa', destino: 'mesa' }
      : emEspera() && !trabalhando ? { estado: 'espera', destino: 'mesa' }
      : proximoEstado({ trabalhando, pausadoGlobal: false, ultimaAtividade: a.ultimaAtividade, ultimaAtividadeEquipe, pontoDePausa: a.pontoDePausa, bloco: a.bloco, cafeBloqueadoAte: a.cafeBloqueadoAte }, t);
    if (dec.estado === 'pausa') { // café curto e raro
      if (!a.cafeFimEm) a.cafeFimEm = t + sortear(CAFE_DURACAO_MS);
      else if (t > a.cafeFimEm) { a.cafeFimEm = null; a.cafeBloqueadoAte = t + sortear(CAFE_INTERVALO_MS); dec.estado = 'na_mesa'; dec.destino = 'mesa'; }
    } else if (a.cafeFimEm) { a.cafeFimEm = null; a.cafeBloqueadoAte = t + sortear(CAFE_INTERVALO_MS); }
    if (dec.estado === 'pausa' && t > a.trocaPontoEm && !a.emCaminho) {
      a.ultimaArea = a.destino !== 'mesa' ? a.destino : a.ultimaArea;
      a.pontoDePausa = escolherArea(a.id, ocupacaoPara(a)) || 'copa';
      a.trocaPontoEm = t + (TEMPO_NO_PONTO_MS[0] + Math.random() * (TEMPO_NO_PONTO_MS[1] - TEMPO_NO_PONTO_MS[0])) / a.ritmo;
      dec.destino = a.pontoDePausa;
    }
    const mudou = dec.destino !== a.destino;
    a.estado = dec.estado;
    if (mudou) { a.destino = dec.destino; irPara(a, pontoDoDestino(a)); }

    const g = a.p.grupo, m = multidao.agentes.get(a.id);
    if (m && !a.sentado) { g.position.x = m.x; g.position.z = m.z; }
    const v = m ? velocidade(m) : 0;
    if (a.emCaminho && m?.chegou) chegar(a);
    if (a.emCaminho || v > 0.12) {
      if (v > 0.05) { giroAlvo.setFromAxisAngle(eixoY, Math.atan2(m.vx, m.vz)); g.quaternion.slerp(giroAlvo, Math.min(1, dt * 7)); }
      a.p.tocar(v > 0.08 ? 'walk' : 'idle');
      a.p.ritmoPasso(v);
    } else if (a.ponto) {
      giroAlvo.setFromAxisAngle(eixoY, a.ponto.rot ?? 0);
      g.quaternion.slerp(giroAlvo, Math.min(1, dt * 5));
      if (a.sentado && a.destino === 'mesa') a.p.tocar(trabalhando || a.estado === 'ativa' ? 'digitando' : 'sentado');
    }
    g.position.y += (a.alturaY - g.position.y) * Math.min(1, dt * 6);
    a.p.mixer?.update(dt * (trabalhando ? 1.15 : 1));
  }

  return {
    adicionar, multidao, vagas, vivos,
    // um quadro: todos se movem juntos (desvio e contato resolvidos de uma vez) e depois cada agente decide
    atualizar(dt, t = agoraMs()) { passo(multidao, dt); for (const a of vivos.values()) atualizarAgente(a, dt, t); },
  };
}
