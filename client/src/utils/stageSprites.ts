export interface StageSprites {
  blueOrb: HTMLCanvasElement;
  goldOrb: HTMLCanvasElement;
  redOrb: HTMLCanvasElement;
  whiteOrb: HTMLCanvasElement;
  starFlare: HTMLCanvasElement;
  beams: HTMLCanvasElement;
  anamorphic: HTMLCanvasElement;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function makeRadial(size: number, stops: Array<[number, string]>): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  const r = size / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeStarFlare(size = 128): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  const half = size / 2;

  const core = ctx.createRadialGradient(half, half, 0, half, half, half * 0.45);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.25, 'rgba(255,245,215,0.65)');
  core.addColorStop(1, 'rgba(255,245,215,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const drawSpike = (angle: number, len: number, thick: number, alpha: number) => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `rgba(255,250,235,${alpha})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawSpike(0, half * 0.96, 2.2, 0.9);
  drawSpike(Math.PI / 2, half * 0.96, 2.2, 0.9);
  drawSpike(Math.PI / 4, half * 0.45, 1.2, 0.45);
  drawSpike(-Math.PI / 4, half * 0.45, 1.2, 0.45);
  return c;
}

function makeBeams(size = 512): HTMLCanvasElement {
  const [raw, rctx] = makeCanvas(size, size);
  const half = size / 2;
  const count = 10;

  for (let i = 0; i < count; i++) {
    const baseAngle = (i * Math.PI * 2) / count + (i % 2 === 0 ? 0.05 : -0.05);
    const spread = i % 2 === 0 ? 0.12 : 0.075;
    rctx.save();
    rctx.translate(half, half);
    rctx.rotate(baseAngle);
    const g = rctx.createRadialGradient(0, 0, half * 0.12, 0, 0, half * 0.96);
    g.addColorStop(0, 'rgba(255,235,180,0)');
    g.addColorStop(0.28, i % 2 === 0 ? 'rgba(245,185,66,0.28)' : 'rgba(130,175,255,0.22)');
    g.addColorStop(0.7, 'rgba(245,185,66,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.moveTo(0, 0);
    rctx.arc(0, 0, half * 0.96, -spread, spread);
    rctx.closePath();
    rctx.fill();
    rctx.restore();
  }

  // Suavização única na criação para feixes volumétricos sem bordas duras
  const [c, ctx] = makeCanvas(size, size);
  ctx.filter = 'blur(12px)';
  ctx.drawImage(raw, 0, 0);
  ctx.filter = 'none';

  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(half, half, half * 0.1, half, half, half * 0.98);
  mask.addColorStop(0, 'rgba(0,0,0,0)');
  mask.addColorStop(0.22, 'rgba(0,0,0,1)');
  mask.addColorStop(0.7, 'rgba(0,0,0,0.72)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

function makeAnamorphic(w = 512, h = 96): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, h);
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(245,185,66,0)');
  g.addColorStop(0.2, 'rgba(130,175,255,0.24)');
  g.addColorStop(0.5, 'rgba(255,248,225,0.82)');
  g.addColorStop(0.8, 'rgba(130,175,255,0.24)');
  g.addColorStop(1, 'rgba(245,185,66,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'destination-in';
  const vg = ctx.createLinearGradient(0, 0, 0, h);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.32, 'rgba(0,0,0,0.35)');
  vg.addColorStop(0.5, 'rgba(0,0,0,1)');
  vg.addColorStop(0.68, 'rgba(0,0,0,0.35)');
  vg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** Gera texturas offscreen leves reutilizadas por drawImage em 60fps. */
export function createStageSprites(): StageSprites {
  return {
    blueOrb: makeRadial(128, [
      [0, 'rgba(210,230,255,1)'],
      [0.25, 'rgba(95,145,255,0.62)'],
      [0.62, 'rgba(40,80,220,0.14)'],
      [1, 'rgba(0,0,0,0)'],
    ]),
    goldOrb: makeRadial(128, [
      [0, 'rgba(255,250,230,1)'],
      [0.22, 'rgba(245,185,66,0.78)'],
      [0.58, 'rgba(220,145,28,0.18)'],
      [1, 'rgba(0,0,0,0)'],
    ]),
    redOrb: makeRadial(128, [
      [0, 'rgba(255,235,235,1)'],
      [0.24, 'rgba(235,60,72,0.7)'],
      [0.6, 'rgba(180,24,36,0.16)'],
      [1, 'rgba(0,0,0,0)'],
    ]),
    whiteOrb: makeRadial(64, [
      [0, 'rgba(255,255,255,1)'],
      [0.25, 'rgba(255,248,230,0.65)'],
      [0.65, 'rgba(180,210,255,0.12)'],
      [1, 'rgba(0,0,0,0)'],
    ]),
    starFlare: makeStarFlare(128),
    beams: makeBeams(512),
    anamorphic: makeAnamorphic(512, 96),
  };
}
