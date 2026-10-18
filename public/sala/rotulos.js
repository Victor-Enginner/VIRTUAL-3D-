// Rótulos de agentes lado a lado se sobrepõem na tela quando a câmera está baixa ou perto (andar 10 e Paraíso, 18/10): o mais perto da câmera
// fica onde está e os outros sobem, só o bastante para não cobrir o texto de ninguém.
// É margem do próprio elemento porque o CSS2DRenderer só mexe no transform. Chamar a cada atualização dos rótulos (0,5 s basta).
export function separarRotulos(elementos) {
  const visiveis = elementos.filter((el) => {
    if (!el?.isConnected) return false;
    const css = getComputedStyle(el);
    return css.display !== 'none' && css.visibility !== 'hidden';
  });
  for (const el of visiveis) el.style.marginTop = '0px';
  const caixas = visiveis.map((el) => ({ el, r: el.getBoundingClientRect() })).sort((x, y) => y.r.bottom - x.r.bottom); // de baixo (perto) para cima (longe)
  const postas = [];
  for (const c of caixas) {
    let dy = 0;
    for (let volta = 0; volta < 8; volta++) {
      const o = postas.find((p) => c.r.left < p.right && c.r.right > p.left && c.r.top - dy < p.bottom && c.r.bottom - dy > p.top);
      if (!o) break;
      dy = c.r.bottom - o.top + 4;
    }
    c.el.style.marginTop = `${-dy}px`;
    postas.push({ left: c.r.left, right: c.r.right, top: c.r.top - dy, bottom: c.r.bottom - dy });
  }
}
