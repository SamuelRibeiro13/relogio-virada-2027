import { useEffect, useRef, type MutableRefObject } from 'react';
import { createStageSprites } from '../utils/stageSprites';

interface Props {
  seconds: number;
  remainingRef: MutableRefObject<number>;
}

interface Mote {
  x: number;
  y: number;
  size: number;
  vy: number;
  drift: number;
  phase: number;
  warmBias: number;
  alpha: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  size: number;
  gold: boolean;
}

interface Shockwave {
  age: number;
  maxAge: number;
  intensity: number;
}

const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t);

/**
 * Contagem final 10..1: cronógrafo orbital em Canvas 60fps com tensão crescente,
 * cometa varrendo cada segundo até as 12h, feixes suaves e partículas douradas.
 */
export default function FinalCountdown({ seconds, remainingRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const t = Math.max(0, Math.min(1, (10 - seconds) / 9));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = createStageSprites();
    let w = 0;
    let h = 0;
    let motes: Mote[] = [];
    const sparks: Spark[] = [];
    const shocks: Shockwave[] = [];
    let raf = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;
    let lastCeilSec = -1;
    let strikeFlash = 0;
    let cometEmitAcc = 0;

    const initMotes = (width: number, height: number): Mote[] =>
      Array.from({ length: 56 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 8 + Math.random() * 18,
        vy: 16 + Math.random() * 30,
        drift: 8 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        warmBias: Math.random(),
        alpha: 0.32 + Math.random() * 0.5,
      }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (motes.length === 0) motes = initMotes(w, h);
    };

    const spawnPerimeterSparks = (cx: number, cy: number, radius: number, count: number, warm: boolean) => {
      for (let i = 0; i < count; i++) {
        if (sparks.length >= 110) sparks.shift();
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 150;
        sparks.push({
          x: cx + Math.cos(angle) * radius,
          y: cy + Math.sin(angle) * radius,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 18,
          age: 0,
          maxAge: 0.6 + Math.random() * 0.5,
          size: 11 + Math.random() * 14,
          gold: warm || Math.random() > 0.4,
        });
      }
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedTotal += dt;

      const rem = Math.max(0, Math.min(10_000, remainingRef.current));
      const tension = 1 - rem / 10_000;
      const ceilSec = rem <= 0 ? 0 : Math.min(10, Math.ceil(rem / 1000));
      const secFrac = rem <= 0 ? 0 : rem / 1000 - (ceilSec - 1);
      const sweep = Math.max(0, Math.min(1, 1 - secFrac));

      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w * 0.28, h * 0.36);
      const rComet = R * 0.85;
      const rSegments = R * 0.96;

      if (ceilSec > 0 && ceilSec !== lastCeilSec) {
        lastCeilSec = ceilSec;
        strikeFlash = 1;
        shocks.push({ age: 0, maxAge: 0.92, intensity: 0.35 + 0.65 * tension });
        const sparkCount = ceilSec <= 3 ? 28 : 12;
        spawnPerimeterSparks(cx, cy, rSegments, sparkCount, ceilSec <= 4);
      }

      strikeFlash = Math.max(0, strikeFlash - dt * 2.2);
      ctx.clearRect(0, 0, w, h);

      // 1. Halo atmosférico central + antecipação final (< 280 ms)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const blueSize = R * 3.6;
      ctx.globalAlpha = 0.26 * (1 - tension * 0.55);
      ctx.drawImage(sprites.blueOrb, cx - blueSize / 2, cy - blueSize / 2, blueSize, blueSize);

      const goldScale = R * (2.6 + 1.25 * tension);
      ctx.globalAlpha = 0.08 + 0.34 * tension * tension + strikeFlash * 0.14;
      ctx.drawImage(sprites.goldOrb, cx - goldScale / 2, cy - goldScale / 2, goldScale, goldScale);

      if (rem > 0 && rem < 280) {
        const bloom = 1 - rem / 280;
        const bloomSize = R * (2.8 + bloom * 2.2);
        ctx.globalAlpha = bloom * 0.55;
        ctx.drawImage(sprites.whiteOrb, cx - bloomSize / 2, cy - bloomSize / 2, bloomSize, bloomSize);
      }

      // 2. Feixes volumétricos suaves em contra-rotação
      const beamSpan = Math.max(w, h) * 0.98;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsedTotal * 0.045);
      ctx.globalAlpha = 0.12 + 0.32 * tension;
      ctx.drawImage(sprites.beams, -beamSpan / 2, -beamSpan / 2, beamSpan, beamSpan);
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-elapsedTotal * 0.03 + 0.45);
      ctx.globalAlpha = 0.08 + 0.24 * tension;
      ctx.drawImage(sprites.beams, -beamSpan / 2, -beamSpan / 2, beamSpan, beamSpan);
      ctx.restore();

      // 3. Flare anamórfico horizontal
      const flareW = w * 0.94;
      const flareH = R * (0.2 + 0.14 * tension);
      ctx.globalAlpha = 0.14 + 0.36 * tension + strikeFlash * 0.16;
      ctx.drawImage(sprites.anamorphic, cx - flareW / 2, cy - flareH / 2, flareW, flareH);

      // 4. Partículas bokeh ascendentes
      const moteSpeedBoost = 1 + 1.15 * tension;
      for (const m of motes) {
        m.y -= m.vy * moteSpeedBoost * dt;
        m.x += Math.sin(elapsedTotal * 1.1 + m.phase) * m.drift * dt;
        if (m.y < -30) {
          m.y = h + 30;
          m.x = Math.random() * w;
        }
        const twinkle = 0.65 + 0.35 * Math.sin(elapsedTotal * 2.4 + m.phase);
        ctx.globalAlpha = m.alpha * twinkle * (0.35 + 0.65 * tension);
        const sprite = m.warmBias < 0.2 + 0.75 * tension ? sprites.goldOrb : sprites.blueOrb;
        const s = m.size * (0.85 + 0.35 * tension);
        ctx.drawImage(sprite, m.x - s / 2, m.y - s / 2, s, s);
      }
      ctx.restore();

      // 5. Cronógrafo orbital
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsedTotal * 0.08);
      ctx.setLineDash([3, 13]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = `rgba(${lerp(130, 245, tension)},${lerp(175, 185, tension)},${lerp(255, 66, tension)},${(0.18 + 0.2 * tension).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.09, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-elapsedTotal * 0.05);
      const rInner = R * 0.75;
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = `rgba(248,250,252,${(0.12 + 0.14 * tension).toFixed(2)})`;
      ctx.beginPath();
      for (let i = 0; i < 40; i++) {
        const a = (i * Math.PI * 2) / 40;
        const len = i % 4 === 0 ? 9 : 4;
        ctx.moveTo(Math.cos(a) * (rInner - len), Math.sin(a) * (rInner - len));
        ctx.lineTo(Math.cos(a) * rInner, Math.sin(a) * rInner);
      }
      ctx.stroke();
      ctx.restore();

      const segColorR = lerp(120, 245, tension);
      const segColorG = lerp(168, 185, tension);
      const segColorB = lerp(255, 66, tension);
      const segWidth = Math.max(5, R * 0.022);
      const gap = 0.048;
      const stepAngle = (Math.PI * 2) / 10;

      ctx.lineCap = 'round';
      for (let i = 0; i < 10; i++) {
        const a0 = -Math.PI / 2 + i * stepAngle + gap;
        const a1 = -Math.PI / 2 + (i + 1) * stepAngle - gap;
        const isLit = i < ceilSec;
        const isCurrent = i === ceilSec - 1;

        ctx.beginPath();
        ctx.arc(cx, cy, rSegments, a0, a1);
        if (isCurrent) {
          ctx.strokeStyle = '#FFFDF5';
          ctx.lineWidth = segWidth * 1.25;
        } else if (isLit) {
          ctx.strokeStyle = `rgb(${segColorR},${segColorG},${segColorB})`;
          ctx.lineWidth = segWidth;
        } else {
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = segWidth * 0.7;
        }
        ctx.stroke();

        if (isCurrent) {
          const mid = (a0 + a1) / 2;
          const mx = cx + Math.cos(mid) * rSegments;
          const my = cy + Math.sin(mid) * rSegments;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.55;
          const halo = segWidth * 7;
          ctx.drawImage(sprites.goldOrb, mx - halo / 2, my - halo / 2, halo, halo);
          ctx.restore();
        }
      }

      ctx.beginPath();
      ctx.arc(cx, cy, rComet, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const headAngle = -Math.PI / 2 + sweep * Math.PI * 2;
      const tailSpan = 2.05;
      const slices = 16;
      const cr = lerp(175, 255, tension);
      const cg = lerp(210, 220, tension);
      const cb = lerp(255, 110, tension);

      for (let k = 0; k < slices; k++) {
        const f0 = k / slices;
        const f1 = (k + 1) / slices;
        const sa = headAngle - tailSpan * (1 - f0);
        const ea = headAngle - tailSpan * (1 - f1);
        ctx.beginPath();
        ctx.arc(cx, cy, rComet, sa, ea);
        ctx.strokeStyle = `rgba(${cr},${cg},${cb},${(f1 * f1 * 0.92).toFixed(2)})`;
        ctx.lineWidth = 2 + f1 * Math.max(3.5, R * 0.012);
        ctx.stroke();
      }

      const tx = cx + Math.cos(headAngle) * rComet;
      const ty = cy + Math.sin(headAngle) * rComet;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const tipOrbSize = R * 0.16;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(tension > 0.35 ? sprites.goldOrb : sprites.blueOrb, tx - tipOrbSize / 2, ty - tipOrbSize / 2, tipOrbSize, tipOrbSize);
      const tipStarSize = R * 0.2;
      ctx.globalAlpha = 0.95;
      ctx.drawImage(sprites.starFlare, tx - tipStarSize / 2, ty - tipStarSize / 2, tipStarSize, tipStarSize);
      ctx.restore();

      cometEmitAcc += dt;
      const emitInterval = tension > 0.65 ? 0.022 : 0.04;
      if (cometEmitAcc >= emitInterval && sparks.length < 110) {
        cometEmitAcc = 0;
        const tangent = headAngle + Math.PI / 2;
        const spd = 25 + Math.random() * 55;
        sparks.push({
          x: tx,
          y: ty,
          vx: -Math.cos(tangent) * spd + (Math.random() - 0.5) * 28,
          vy: -Math.sin(tangent) * spd + (Math.random() - 0.5) * 28,
          age: 0,
          maxAge: 0.35 + Math.random() * 0.25,
          size: 9 + Math.random() * 11,
          gold: tension > 0.25,
        });
      }

      for (let i = shocks.length - 1; i >= 0; i--) {
        const s = shocks[i];
        s.age += dt;
        const p = s.age / s.maxAge;
        if (p >= 1) {
          shocks.splice(i, 1);
          continue;
        }
        const ease = 1 - Math.pow(1 - p, 3);
        const sr = rComet + ease * R * (0.9 + 0.45 * s.intensity);
        const alpha = Math.pow(1 - p, 1.8) * (0.5 + 0.4 * s.intensity);
        ctx.beginPath();
        ctx.arc(cx, cy, sr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${lerp(150, 245, tension)},${lerp(190, 195, tension)},${lerp(255, 80, tension)},${alpha.toFixed(2)})`;
        ctx.lineWidth = (1 - p) * (3 + 4 * s.intensity);
        ctx.stroke();
      }

      if (strikeFlash > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const sx = cx;
        const sy = cy - rComet;
        const fSize = R * (0.28 + 0.25 * strikeFlash);
        ctx.globalAlpha = strikeFlash * 0.95;
        ctx.drawImage(sprites.starFlare, sx - fSize / 2, sy - fSize / 2, fSize, fSize);
        ctx.restore();
      }

      if (sparks.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.age += dt;
          if (sp.age >= sp.maxAge) {
            sparks.splice(i, 1);
            continue;
          }
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vx *= 0.97;
          sp.vy *= 0.97;
          const p = sp.age / sp.maxAge;
          ctx.globalAlpha = Math.pow(1 - p, 1.6) * 0.9;
          const sz = sp.size * (1 - 0.35 * p);
          ctx.drawImage(sp.gold ? sprites.goldOrb : sprites.whiteOrb, sp.x - sz / 2, sp.y - sz / 2, sz, sz);
        }
        ctx.restore();
      }

      raf = requestAnimationFrame(drawFrame);
    };

    resize();
    raf = requestAnimationFrame(drawFrame);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [remainingRef]);

  const numColor = seconds <= 3 ? '#FFFDF5' : '#F8FAFC';
  const numGlow =
    seconds <= 3
      ? '0 0 45px rgba(255,248,220,0.65), 0 0 110px rgba(245,185,66,0.5)'
      : `0 0 ${Math.round(35 + 45 * t)}px rgba(120,160,255,${(0.5 + 0.25 * t).toFixed(2)})`;

  return (
    <div className="fade-in relative z-10 flex h-full w-full flex-col items-center justify-between py-[4vh]">
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

      <div className="relative z-10 flex items-center gap-[1.5vw]" style={{ opacity: 0.72 + 0.28 * t }}>
        <div className="h-[1px] w-[7vw] bg-gradient-to-r from-transparent to-gold/80" />
        <span className="font-semibold tracking-[0.5em] text-gold" style={{ fontSize: 'clamp(13px, 1.7vw, 32px)' }}>
          2027 ESTÁ CHEGANDO
        </span>
        <div className="h-[1px] w-[7vw] bg-gradient-to-l from-transparent to-gold/80" />
      </div>

      <div className="relative z-10 flex items-center justify-center">
        <span
          key={seconds}
          className="pop-big digits font-extrabold"
          style={{
            fontSize: 'min(38vh, 27vw)',
            color: numColor,
            textShadow: numGlow,
          }}
        >
          {seconds}
        </span>
      </div>

      <div className="relative z-10 flex flex-col items-center gap-[0.8vh] opacity-75">
        <div className="h-[1px] w-[16vw] bg-gradient-to-r from-transparent via-gold/50 to-transparent" />
        <span className="font-semibold tracking-[0.32em] text-ice/75" style={{ fontSize: 'clamp(11px, 1.3vw, 24px)' }}>
          IGREJA BATISTA INDEPENDENTE
        </span>
      </div>
    </div>
  );
}
