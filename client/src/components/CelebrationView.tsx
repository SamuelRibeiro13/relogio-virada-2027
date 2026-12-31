import { useEffect, useRef } from 'react';
import { LogoMedallion } from './CountdownDisplay';
import { createStageSprites, type StageSprites } from '../utils/stageSprites';

type Palette = 0 | 1 | 2 | 3; // 0: dourado, 1: azul royal, 2: vermelho chama, 3: branco diamante

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  palette: Palette;
  trail: Array<[number, number]>;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  drag: number;
  gravity: number;
  size: number;
  palette: Palette;
  twinkle: boolean;
  twPhase: number;
}

interface BurstFlash {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  size: number;
  palette: Palette;
}

interface Ember {
  x: number;
  y: number;
  size: number;
  vy: number;
  drift: number;
  phase: number;
  alpha: number;
}

const STROKE_COLORS: Record<Palette, string> = {
  0: 'rgba(255, 224, 130,',
  1: 'rgba(155, 195, 255,',
  2: 'rgba(255, 115, 125,',
  3: 'rgba(248, 250, 255,',
};

const MAX_PARTICLES = 620;

function pickOrb(sprites: StageSprites, p: Palette) {
  if (p === 0) return sprites.goldOrb;
  if (p === 1) return sprites.blueOrb;
  if (p === 2) return sprites.redOrb;
  return sprites.whiteOrb;
}

/**
 * Celebração 2027: fogos realistas em Canvas 60fps atrás da tipografia
 * (lançamentos + crisântemos + chorões dourados + anéis duplos), sem vazamento de memória.
 */
export default function CelebrationView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = createStageSprites();
    let w = 0;
    let h = 0;
    let raf = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let nextLaunch = 0.55;

    const rockets: Rocket[] = [];
    const particles: Particle[] = [];
    const flashes: BurstFlash[] = [];
    let embers: Ember[] = [];

    const initEmbers = (width: number, height: number): Ember[] =>
      Array.from({ length: 42 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: 8 + Math.random() * 16,
        vy: 14 + Math.random() * 24,
        drift: 10 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.22 + Math.random() * 0.42,
      }));

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (embers.length === 0) embers = initEmbers(w, h);
    };

    const detonate = (x: number, y: number, primary: Palette, style: 'chrys' | 'willow' | 'ring' | 'glitter') => {
      const scale = Math.max(0.75, Math.min(w, h) / 1080);
      flashes.push({ x, y, age: 0, maxAge: 0.48, size: (280 + Math.random() * 110) * scale, palette: primary });

      const count = style === 'ring' ? 68 : style === 'willow' ? 56 : 72;
      const baseSpeed = (style === 'willow' ? 420 : 480 + Math.random() * 160) * scale;

      for (let i = 0; i < count; i++) {
        if (particles.length >= MAX_PARTICLES) particles.shift();

        const isRingOuter = style === 'ring' && i >= 26;
        const angle = style === 'ring' ? ((i % (isRingOuter ? 42 : 26)) / (isRingOuter ? 42 : 26)) * Math.PI * 2 : Math.random() * Math.PI * 2;
        const speed =
          style === 'ring'
            ? (isRingOuter ? 1.0 : 0.56) * baseSpeed * (0.94 + Math.random() * 0.12)
            : baseSpeed * (0.38 + Math.random() * 0.68);

        const pal: Palette =
          style === 'ring'
            ? isRingOuter
              ? primary
              : 3
            : Math.random() < 0.72
              ? primary
              : ((primary + 3) % 4) as Palette;

        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          age: 0,
          maxAge: style === 'willow' ? 2.1 + Math.random() * 0.55 : 1.35 + Math.random() * 0.5,
          drag: style === 'willow' ? 0.962 : 0.972,
          gravity: style === 'willow' ? 95 : 135,
          size: style === 'willow' ? 20 : 15 + Math.random() * 10,
          palette: pal,
          twinkle: style === 'glitter' || style === 'willow',
          twPhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const launchRocket = (targetXRatio?: number, targetYRatio?: number, pal?: Palette) => {
      if (rockets.length >= 9) return;
      // Mantém os lançamentos fora da caixa de texto central (laterais externas ou topo)
      const leftWing = 0.06 + Math.random() * 0.14;
      const rightWing = 0.8 + Math.random() * 0.14;
      const topCenter = 0.3 + Math.random() * 0.4;
      const roll = Math.random();
      const autoX = roll < 0.42 ? leftWing : roll < 0.84 ? rightWing : topCenter;
      const isTopBand = (targetXRatio ?? autoX) > 0.24 && (targetXRatio ?? autoX) < 0.76;
      const defaultY = isTopBand ? 0.08 + Math.random() * 0.09 : 0.14 + Math.random() * 0.26;
      const tx = (targetXRatio ?? autoX) * w;
      const ty = (targetYRatio ?? defaultY) * h;
      const sx = isTopBand ? (tx < w / 2 ? 0.09 * w : 0.91 * w) : tx + (Math.random() - 0.5) * w * 0.05;
      const sy = h + 16;
      const flightTime = 0.44 + Math.random() * 0.16;
      const gravity = 320;
      const vx = (tx - sx) / flightTime;
      const vy = (ty - sy - 0.5 * gravity * flightTime * flightTime) / flightTime;

      const palettes: Palette[] = [0, 0, 1, 2, 3];
      rockets.push({
        x: sx,
        y: sy,
        vx,
        vy,
        targetY: ty,
        palette: pal ?? palettes[Math.floor(Math.random() * palettes.length)],
        trail: [],
      });
    };

    resize();

    // Salva inicial triunfal nos primeiros instantes da virada
    detonate(w * 0.17, h * 0.26, 0, 'willow');
    detonate(w * 0.83, h * 0.26, 0, 'willow');
    detonate(w * 0.26, h * 0.15, 1, 'ring');
    detonate(w * 0.74, h * 0.15, 2, 'ring');
    const initTimers = [
      window.setTimeout(() => {
        launchRocket(0.12, 0.22, 0);
        launchRocket(0.88, 0.22, 0);
      }, 280),
      window.setTimeout(() => {
        launchRocket(0.16, 0.34, 1);
        launchRocket(0.84, 0.34, 2);
      }, 680),
      window.setTimeout(() => {
        launchRocket(0.32, 0.12, 0);
        launchRocket(0.68, 0.12, 3);
      }, 1150),
    ];

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (elapsed >= nextLaunch) {
        if (Math.random() < 0.42) {
          // Salva simétrica nas duas laterais do telão
          const rx = 0.1 + Math.random() * 0.16;
          const ry = 0.15 + Math.random() * 0.24;
          const pal = ([0, 1, 2, 3] as Palette[])[Math.floor(Math.random() * 4)];
          launchRocket(rx, ry, pal);
          launchRocket(1 - rx, ry, pal === 0 ? 0 : 0);
        } else {
          launchRocket();
        }
        nextLaunch = elapsed + 0.65 + Math.random() * 0.55;
      }

      ctx.clearRect(0, 0, w, h);

      // 1. Iluminação festiva de fundo (feixes dourados lentos + halo atrás de FELIZ 2027!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const cx = w / 2;
      const cy = h * 0.45;
      const haloW = Math.min(w * 0.85, h * 1.15);
      ctx.globalAlpha = 0.18 + 0.04 * Math.sin(elapsed * 1.4);
      ctx.drawImage(sprites.goldOrb, cx - haloW / 2, cy - haloW / 2, haloW, haloW);

      const beamSpan = Math.max(w, h) * 1.05;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsed * 0.032);
      ctx.globalAlpha = 0.14;
      ctx.drawImage(sprites.beams, -beamSpan / 2, -beamSpan / 2, beamSpan, beamSpan);
      ctx.restore();

      const flareW = w * 0.92;
      const flareH = h * 0.11;
      ctx.globalAlpha = 0.11;
      ctx.drawImage(sprites.anamorphic, cx - flareW / 2, cy - flareH / 2, flareW, flareH);

      // 2. Brasas douradas subindo suavemente
      for (const e of embers) {
        e.y -= e.vy * dt;
        e.x += Math.sin(elapsed * 0.9 + e.phase) * e.drift * dt;
        if (e.y < -20) {
          e.y = h + 20;
          e.x = Math.random() * w;
        }
        const tw = 0.6 + 0.4 * Math.sin(elapsed * 2 + e.phase);
        ctx.globalAlpha = e.alpha * tw;
        ctx.drawImage(sprites.goldOrb, e.x - e.size / 2, e.y - e.size / 2, e.size, e.size);
      }

      // 3. Foguetes subindo
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push([r.x, r.y]);
        if (r.trail.length > 5) r.trail.shift();
        r.vy += 320 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;

        for (let j = 1; j < r.trail.length; j++) {
          const frac = j / r.trail.length;
          ctx.beginPath();
          ctx.moveTo(r.trail[j - 1][0], r.trail[j - 1][1]);
          ctx.lineTo(r.trail[j][0], r.trail[j][1]);
          ctx.strokeStyle = `rgba(255, 232, 165, ${(frac * 0.5).toFixed(2)})`;
          ctx.lineWidth = 1 + frac * 1.5;
          ctx.stroke();
        }
        ctx.globalAlpha = 0.9;
        ctx.drawImage(sprites.goldOrb, r.x - 13, r.y - 13, 26, 26);

        if (r.vy >= -25 || r.y <= r.targetY) {
          const styles: Array<'chrys' | 'willow' | 'ring' | 'glitter'> = ['chrys', 'willow', 'ring', 'glitter'];
          detonate(r.x, r.y, r.palette, styles[Math.floor(Math.random() * styles.length)]);
          rockets.splice(i, 1);
        }
      }

      // 4. Clarões na detonação
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.age += dt;
        const p = f.age / f.maxAge;
        if (p >= 1) {
          flashes.splice(i, 1);
          continue;
        }
        const alpha = Math.pow(1 - p, 2) * 0.72;
        const sz = f.size * (0.65 + 0.55 * p);
        ctx.globalAlpha = alpha;
        ctx.drawImage(pickOrb(sprites, f.palette), f.x - sz / 2, f.y - sz / 2, sz, sz);
        if (p < 0.45) {
          const sf = sz * 0.75;
          ctx.globalAlpha = (1 - p / 0.45) * 0.8;
          ctx.drawImage(sprites.starFlare, f.x - sf / 2, f.y - sf / 2, sf, sf);
        }
      }

      // 5. Partículas e rastros dos fogos
      ctx.lineCap = 'round';
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.age += dt;
        const p = pt.age / pt.maxAge;
        if (p >= 1) {
          particles.splice(i, 1);
          continue;
        }
        const damp = Math.pow(pt.drag, dt * 60);
        pt.vx *= damp;
        pt.vy = pt.vy * damp + pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;

        let alpha = Math.pow(1 - p, 1.35);
        if (pt.twinkle && p > 0.3) {
          alpha *= 0.45 + 0.55 * Math.sin(elapsed * 22 + pt.twPhase);
        }

        // Cauda luminosa proporcional à velocidade real (efeito chorão / crisântemo longo)
        const tailX = pt.x - pt.vx * 0.055;
        const tailY = pt.y - pt.vy * 0.055;
        ctx.strokeStyle = `${STROKE_COLORS[pt.palette]}${(alpha * 0.88).toFixed(2)})`;
        ctx.lineWidth = Math.max(1.5, 3.2 * (1 - 0.45 * p));
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.95;
        const sz = pt.size * (1 - 0.3 * p);
        ctx.drawImage(pickOrb(sprites, pt.palette), pt.x - sz / 2, pt.y - sz / 2, sz, sz);
      }

      ctx.restore();
      raf = requestAnimationFrame(drawFrame);
    };

    raf = requestAnimationFrame(drawFrame);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      initTimers.forEach(clearTimeout);
    };
  }, []);

  return (
    <div className="relative z-10 flex h-full w-full flex-col items-center justify-between px-[5vw] py-[4.5vh] text-center">
      {/* Canvas de fogos 60fps atrás da tipografia */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 z-0 h-full w-full" />

      {/* Flash de luz na entrada exata da virada */}
      <div className="flash pointer-events-none absolute inset-0 z-50 bg-white" />

      {/* Bloco superior: Logo em medalhão */}
      <div className="celeb-logo relative z-10 pt-[0.5vh]">
        <LogoMedallion size="clamp(96px, 15.5vh, 185px)" big />
      </div>

      {/* Bloco central: Kicker + Título + Bênção + Versículo */}
      <div className="relative z-10 flex max-w-[88vw] flex-col items-center">
        <div className="celeb-kicker mb-[1.2vh] flex items-center gap-[1.5vw]">
          <div className="h-[1px] w-[6vw] bg-gradient-to-r from-transparent to-gold/80" />
          <span className="font-semibold tracking-[0.45em] text-gold" style={{ fontSize: 'clamp(12px, 1.55vw, 30px)' }}>
            UM NOVO TEMPO COMEÇA AGORA
          </span>
          <div className="h-[1px] w-[6vw] bg-gradient-to-l from-transparent to-gold/80" />
        </div>

        <h1
          className="celeb-title digits gold-metallic font-extrabold"
          style={{ fontSize: 'clamp(56px, 11.8vw, 225px)' }}
        >
          FELIZ 2027!
        </h1>

        <p
          className="celeb-msg mt-[2vh] font-medium leading-snug text-ice"
          style={{
            fontSize: 'clamp(17px, 2.25vw, 42px)',
            textShadow: '0 2px 24px rgba(4,7,23,0.9)',
          }}
        >
          Que Deus renove a sua fé, fortaleça sua família
          <br />e guie cada passo deste novo ano em Sua presença.
        </p>

        <div
          className="celeb-verse mt-[2.6vh] inline-flex items-center gap-[0.9vw] rounded-full border border-gold/35 bg-[#070C28]/65 px-[2.2vw] py-[0.9vh] backdrop-blur-sm"
          style={{ boxShadow: '0 0 32px rgba(245,185,66,0.12)' }}
        >
          <span className="italic text-ice/95" style={{ fontSize: 'clamp(13px, 1.45vw, 26px)' }}>
            “Eis que faço novas todas as coisas.”
          </span>
          <span className="text-gold/70">•</span>
          <span className="font-semibold tracking-[0.14em] text-gold" style={{ fontSize: 'clamp(11px, 1.15vw, 21px)' }}>
            APOCALIPSE 21:5
          </span>
        </div>
      </div>

      {/* Rodapé nobre da igreja */}
      <div className="celeb-footer relative z-10 flex flex-col items-center gap-[0.9vh]">
        <div className="h-[1px] w-[20vw] bg-gradient-to-r from-transparent via-gold/65 to-transparent" />
        <span
          className="font-bold tracking-[0.32em] text-gold"
          style={{ fontSize: 'clamp(12px, 1.55vw, 30px)', textShadow: '0 2px 16px rgba(4,7,23,0.85)' }}
        >
          IGREJA BATISTA INDEPENDENTE
        </span>
      </div>
    </div>
  );
}
