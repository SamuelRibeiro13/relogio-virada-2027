import { useEffect, useRef, type MutableRefObject } from 'react';
import { createStageSprites } from '../utils/stageSprites';
import { LogoMedallion } from './CountdownDisplay';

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
  alpha: number;
}

interface Ripple {
  age: number;
  maxAge: number;
}

/**
 * Fase 2 (Último Minuto 60..11): cronógrafo de 60 marcas em Canvas 60fps,
 * arco contínuo com ponta luminosa, pulso suave por segundo e atmosfera widescreen.
 */
export default function MinuteCountdown({ seconds, remainingRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = createStageSprites();
    let w = 0;
    let h = 0;
    let motes: Mote[] = [];
    const ripples: Ripple[] = [];
    let raf = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;
    let lastCeilSec = -1;

    const initMotes = (width: number, height: number): Mote[] =>
      Array.from({ length: 28 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 7 + Math.random() * 13,
        vy: 10 + Math.random() * 16,
        drift: 6 + Math.random() * 12,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.18 + Math.random() * 0.3,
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

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedTotal += dt;

      const rem = Math.max(0, Math.min(60_000, remainingRef.current));
      const ceilSec = rem <= 0 ? 0 : Math.ceil(rem / 1000);
      const progress = rem / 60_000;

      if (ceilSec > 0 && ceilSec !== lastCeilSec) {
        lastCeilSec = ceilSec;
        ripples.push({ age: 0, maxAge: 0.9 });
      }

      const cx = w / 2;
      const cy = h * 0.54;
      const R = Math.min(w * 0.24, h * 0.295);
      const rArc = R * 0.84;

      ctx.clearRect(0, 0, w, h);

      // 1. Atmosfera azul royal suave + flare horizontal sutil + bokeh calmo
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const glowSize = R * 3.5;
      ctx.globalAlpha = 0.26;
      ctx.drawImage(sprites.blueOrb, cx - glowSize / 2, cy - glowSize / 2, glowSize, glowSize);

      const flareW = w * 0.86;
      const flareH = R * 0.14;
      ctx.globalAlpha = 0.13;
      ctx.drawImage(sprites.anamorphic, cx - flareW / 2, cy - flareH / 2, flareW, flareH);

      for (const m of motes) {
        m.y -= m.vy * dt;
        m.x += Math.sin(elapsedTotal * 0.8 + m.phase) * m.drift * dt;
        if (m.y < -25) {
          m.y = h + 25;
          m.x = Math.random() * w;
        }
        const tw = 0.65 + 0.35 * Math.sin(elapsedTotal * 1.8 + m.phase);
        ctx.globalAlpha = m.alpha * tw;
        ctx.drawImage(m.phase > Math.PI ? sprites.goldOrb : sprites.blueOrb, m.x - m.size / 2, m.y - m.size / 2, m.size, m.size);
      }
      ctx.restore();

      // 2. Anel guia externo girando bem devagar
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsedTotal * 0.04);
      ctx.setLineDash([2, 12]);
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = 'rgba(143, 168, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.07, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 3. Pulso discreto a cada segundo
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.age += dt;
        const p = rp.age / rp.maxAge;
        if (p >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        const ease = 1 - Math.pow(1 - p, 3);
        const rr = rArc + ease * R * 0.55;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(143, 168, 255, ${((1 - p) * 0.28).toFixed(2)})`;
        ctx.lineWidth = (1 - p) * 2.5;
        ctx.stroke();
      }

      // 4. 60 marcas douradas (1 por segundo)
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(3, R * 0.015);
      const rTickIn = R * 0.91;
      const rTickOut = R * 1.0;

      for (let i = 0; i < 60; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 60;
        const c = Math.cos(a);
        const s = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(cx + c * rTickIn, cy + s * rTickIn);
        ctx.lineTo(cx + c * rTickOut, cy + s * rTickOut);
        if (i === ceilSec - 1) ctx.strokeStyle = '#FFFDF5';
        else if (i < ceilSec) ctx.strokeStyle = '#F5B942';
        else ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.stroke();
      }

      // 5. Trilha base + arco contínuo com ponta luminosa
      ctx.lineWidth = Math.max(4, R * 0.02);
      ctx.beginPath();
      ctx.arc(cx, cy, rArc, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.stroke();

      if (progress > 0.001) {
        const endAngle = -Math.PI / 2 + progress * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, rArc, -Math.PI / 2, endAngle);
        ctx.strokeStyle = '#8FA8FF';
        ctx.stroke();

        const tx = cx + Math.cos(endAngle) * rArc;
        const ty = cy + Math.sin(endAngle) * rArc;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const tipOrb = R * 0.14;
        ctx.globalAlpha = 0.85;
        ctx.drawImage(sprites.blueOrb, tx - tipOrb / 2, ty - tipOrb / 2, tipOrb, tipOrb);
        const tipStar = R * 0.16;
        ctx.globalAlpha = 0.85;
        ctx.drawImage(sprites.starFlare, tx - tipStar / 2, ty - tipStar / 2, tipStar, tipStar);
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

  return (
    <div className="fade-in relative z-10 flex h-full w-full flex-col items-center justify-between py-[3.5vh]">
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

      <div className="relative z-10 flex flex-col items-center gap-[1.3vh]">
        <LogoMedallion size="clamp(60px, 9vh, 108px)" />
        <div className="flex items-center gap-[1.4vw]">
          <div className="h-[1px] w-[6vw] bg-gradient-to-r from-transparent to-gold/80" />
          <span className="font-semibold tracking-[0.42em] text-gold" style={{ fontSize: 'clamp(13px, 1.75vw, 34px)' }}>
            É O ÚLTIMO MINUTO DE 2026
          </span>
          <div className="h-[1px] w-[6vw] bg-gradient-to-l from-transparent to-gold/80" />
        </div>
      </div>

      <div
        className="pointer-events-none absolute inset-x-0 z-10 flex flex-col items-center justify-center"
        style={{ top: '54%', transform: 'translateY(-50%)' }}
      >
        <span className="font-semibold tracking-[0.42em] text-ice/60" style={{ fontSize: 'clamp(11px, 1.25vw, 24px)' }}>
          FALTAM
        </span>
        <span
          key={seconds}
          className="pop digits my-[0.4vh] font-extrabold text-ice"
          style={{ fontSize: 'min(26vh, 19vw)', textShadow: '0 0 42px rgba(120,160,255,0.55)' }}
        >
          {seconds}
        </span>
        <span className="font-semibold tracking-[0.42em] text-ice/60" style={{ fontSize: 'clamp(11px, 1.25vw, 24px)' }}>
          SEGUNDOS
        </span>
      </div>

      <div className="relative z-10 flex flex-col items-center gap-[0.8vh] opacity-80">
        <div className="h-[1px] w-[16vw] bg-gradient-to-r from-transparent via-gold/55 to-transparent" />
        <span className="font-semibold tracking-[0.3em] text-ice/85" style={{ fontSize: 'clamp(11px, 1.35vw, 25px)' }}>
          IGREJA BATISTA INDEPENDENTE
        </span>
      </div>
    </div>
  );
}
