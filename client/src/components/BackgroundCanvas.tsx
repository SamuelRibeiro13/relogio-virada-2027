import { useEffect, useRef, type MutableRefObject } from 'react';

export type Phase = 1 | 2 | 3 | 4;

interface Props {
  phase: Phase;
  remainingRef: MutableRefObject<number>;
}

interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  vx: number;
  vy: number;
  tw: number;
}

/**
 * Campo estrelado contínuo de fundo (0.2ms/frame).
 * Acelera em deriva radial suave nos últimos 10s (Fase 3).
 */
export default function BackgroundCanvas({ phase, remainingRef }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let raf = 0;
    let lastT = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round((w * h) / 11500);
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.4 + 0.35,
        a: Math.random() * 0.5 + 0.2,
        vx: (Math.random() - 0.5) * 0.08,
        vy: -Math.random() * 0.1 - 0.02,
        tw: Math.random() * Math.PI * 2,
      }));
    };

    const draw = (t: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000));
      lastT = t;

      const curPhase = phaseRef.current;
      const rem = remainingRef.current;
      const warp = curPhase === 3 ? Math.max(0, Math.min(1, 1 - rem / 10_000)) : 0;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#F8FAFC';

      const cx = w / 2;
      const cy = h / 2;

      for (const s of stars) {
        if (curPhase === 3) {
          const dx = s.x - cx;
          const dy = s.y - cy;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = (18 + 90 * warp * warp) * (0.4 + 0.6 * (s.r / 1.75));
          s.x += (dx / dist) * speed * dt;
          s.y += (dy / dist) * speed * dt;
          if (s.x < -10 || s.x > w + 10 || s.y < -10 || s.y > h + 10) {
            const a = Math.random() * Math.PI * 2;
            const d = 40 + Math.random() * Math.min(w, h) * 0.32;
            s.x = cx + Math.cos(a) * d;
            s.y = cy + Math.sin(a) * d;
          }
        } else {
          s.x += s.vx * dt * 60;
          s.y += s.vy * dt * 60;
          if (s.y < -2) s.y = h + 2;
          if (s.x < -2) s.x = w + 2;
          if (s.x > w + 2) s.x = -2;
        }

        const sz = s.r * (1.6 + warp * 0.35);
        ctx.globalAlpha = s.a * (0.6 + 0.4 * Math.sin(t / 1200 + s.tw));
        ctx.fillRect(s.x, s.y, sz, sz);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };

    resize();
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [remainingRef]);

  return (
    <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at center, #0B123D 0%, #040717 100%)' }}>
      <canvas ref={ref} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
