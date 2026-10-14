// Elevador entre andares da Torre. Mascote original do Paraíso (não é o robô do Claude Code, que é da Anthropic):
// robozinho cor lima com viseira e olhos de LED. Duas fases para a tela de carregamento:
//   descendo: 2 s em laço PERFEITO (o quadro 60 = quadro 0) enquanto o mundo 3D monta
//   chegada : 1,5 s quando a cena fica pronta (painel vira o andar novo, robô acena, nome do andar)
import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig, Easing } from 'remotion';

const NEON = { ciano: '#22d3ee', magenta: '#e879f9', lima: '#a3e635', fundo: '#05060a' };

function Robo({ quadro, acena }) {
  const balanco = Math.sin((quadro / 60) * Math.PI * 2) * 6; // 1 ciclo por laço: emenda sem pulo
  const piscar = quadro % 60 > 54; // pisca uma vez por laço
  const braco = acena ? -40 + Math.sin(quadro / 3) * 25 : 0;
  return (
    <svg width="300" height="380" viewBox="0 0 300 380" style={{ transform: `translateY(${balanco}px)` }}>
      <line x1="150" y1="40" x2="150" y2="78" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
      <circle cx="150" cy="34" r="11" fill={NEON.magenta} />
      <rect x="70" y="78" width="160" height="120" rx="34" fill={NEON.lima} />
      <rect x="88" y="100" width="124" height="70" rx="22" fill="#0b0d14" />
      {piscar
        ? <><rect x="112" y="134" width="26" height="5" rx="2" fill={NEON.ciano} /><rect x="162" y="134" width="26" height="5" rx="2" fill={NEON.ciano} /></>
        : <><rect x="114" y="118" width="22" height="30" rx="10" fill={NEON.ciano} /><rect x="164" y="118" width="22" height="30" rx="10" fill={NEON.ciano} /></>}
      <rect x="96" y="206" width="108" height="96" rx="24" fill={NEON.lima} />
      <rect x="128" y="226" width="44" height="30" rx="8" fill="#0b0d14" />
      <circle cx="150" cy="241" r="7" fill={NEON.magenta} />
      <rect x="62" y="214" width="26" height="68" rx="13" fill="#bef264" />
      <g transform={`rotate(${braco} 226 220)`}><rect x="212" y="214" width="26" height="68" rx="13" fill="#bef264" /></g>
      <rect x="108" y="302" width="30" height="46" rx="12" fill="#84cc16" />
      <rect x="162" y="302" width="30" height="46" rx="12" fill="#84cc16" />
    </svg>
  );
}

function Poco({ deslocamento }) {
  // faixas de luz do poço subindo = elevador descendo. Espaço 120 px e deslocamento de 0 a 120 por laço → emenda perfeita
  const faixas = Array.from({ length: 12 }, (_, i) => i * 120 - deslocamento);
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      {[110, 1110].map((x) => (
        <div key={x} style={{ position: 'absolute', left: x, top: 0, width: 60, height: '100%', background: '#0b0d14', borderLeft: `2px solid ${NEON.ciano}55`, borderRight: `2px solid ${NEON.ciano}55` }}>
          {faixas.map((y, i) => <div key={i} style={{ position: 'absolute', top: ((y % 1440) + 1440) % 1440 - 120, left: 8, width: 44, height: 6, borderRadius: 3, background: i % 2 ? NEON.magenta : NEON.ciano, boxShadow: `0 0 12px ${i % 2 ? NEON.magenta : NEON.ciano}` }} />)}
        </div>
      ))}
    </AbsoluteFill>
  );
}

function Painel({ texto, seta }) {
  return (
    <div style={{ position: 'absolute', top: 40, left: '50%', transform: 'translateX(-50%)', padding: '10px 34px', borderRadius: 14, background: '#0b0d14', border: `3px solid ${NEON.ciano}`, boxShadow: `0 0 24px ${NEON.ciano}66`, color: NEON.ciano, fontFamily: 'Consolas, monospace', fontSize: 64, fontWeight: 700, letterSpacing: 4 }}>
      {seta}{texto}
    </div>
  );
}

export function Elevador({ de = 11, para = 10, fase = 'descendo', nome = 'Fábrica de Produtos', sentido = null }) {
  const quadro = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  // sentido explícito (o Deck é um mezanino: não tem número); sem ele, compara os números
  const descendo = sentido ? sentido === 'descendo' : Number(para) < Number(de);
  const seta = descendo ? '▼ ' : '▲ ';
  if (fase === 'descendo') {
    const desl = (quadro / durationInFrames) * 120 * (descendo ? 1 : -1);
    return (
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 55%, #141826, ${NEON.fundo})` }}>
        <Poco deslocamento={desl} />
        <AbsoluteFill style={{ border: `6px solid ${NEON.magenta}`, boxShadow: `inset 0 0 60px ${NEON.magenta}44` }} />
        <Painel texto={de} seta={seta} />
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingTop: 120 }}><Robo quadro={quadro} acena={false} /></AbsoluteFill>
        <div style={{ position: 'absolute', bottom: 34, width: '100%', textAlign: 'center', color: '#94a3b8', fontFamily: 'system-ui', fontSize: 30 }}>{descendo ? 'Descendo' : 'Subindo'} para {nome}…</div>
      </AbsoluteFill>
    );
  }
  // chegada: o poço desacelera até parar, o painel troca, o robô acena e o nome do andar aparece
  const t = quadro / durationInFrames;
  const desl = interpolate(t, [0, 0.5], [0, 60], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) }) * (descendo ? 1 : -1);
  const chegou = t > 0.35;
  const nomeOp = interpolate(t, [0.45, 0.7], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 55%, #141826, ${NEON.fundo})` }}>
      <Poco deslocamento={desl} />
      <AbsoluteFill style={{ border: `6px solid ${chegou ? NEON.lima : NEON.magenta}`, boxShadow: `inset 0 0 60px ${chegou ? NEON.lima : NEON.magenta}44` }} />
      <Painel texto={chegou ? para : de} seta={chegou ? '' : seta} />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', paddingTop: 120 }}><Robo quadro={quadro} acena={chegou} /></AbsoluteFill>
      <div style={{ position: 'absolute', bottom: 30, width: '100%', textAlign: 'center', opacity: nomeOp, fontFamily: 'system-ui' }}>
        <div style={{ color: NEON.lima, fontSize: 30, letterSpacing: 6 }}>{/^\d+$/.test(String(para)) ? `ANDAR ${para}` : 'MEZANINO'}</div>
        <div style={{ color: '#f8fafc', fontSize: 46, fontWeight: 700 }}>{nome}</div>
      </div>
    </AbsoluteFill>
  );
}
