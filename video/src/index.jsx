import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Elevador } from './Elevador.jsx';

// 1280×720 a 30 fps: leve para tocar por cima do carregamento do 3D na RX 580
function Raiz() {
  return (
    <>
      <Composition id="ElevadorDescendo" component={Elevador} durationInFrames={60} fps={30} width={1280} height={720}
        defaultProps={{ de: 11, para: 10, fase: 'descendo', nome: 'Fábrica de Produtos' }} />
      <Composition id="ElevadorChegada" component={Elevador} durationInFrames={45} fps={30} width={1280} height={720}
        defaultProps={{ de: 11, para: 10, fase: 'chegada', nome: 'Fábrica de Produtos' }} />
    </>
  );
}
registerRoot(Raiz);
