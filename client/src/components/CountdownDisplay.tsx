import type { MutableRefObject } from 'react';
import type { Phase } from './BackgroundCanvas';
import FinalCountdown from './FinalCountdown';
import MinuteCountdown from './MinuteCountdown';

const pad = (n: number) => String(n).padStart(2, '0');
const unitLabel = (n: number, singular: string, plural: string) => (n === 1 ? singular : plural);

export function LogoMedallion({ size = 'clamp(110px, 17vh, 210px)', big = false }: { size?: string; big?: boolean }) {
  return (
    <div
      className="flex items-center justify-center rounded-full"
      style={{
        background: '#ffffff',
        width: `calc(${size} * 1.35)`,
        height: size,
        borderRadius: '50%',
        border: '3px solid rgba(255,255,255,0.9)',
        boxShadow: big
          ? '0 0 0 6px rgba(245,185,66,0.35), 0 0 80px 18px rgba(245,185,66,0.45), 0 0 160px 40px rgba(18,26,94,0.6)'
          : '0 0 0 4px rgba(255,255,255,0.12), 0 0 50px 8px rgba(120,150,255,0.35)',
      }}
    >
      <img
        src="/logo.png"
        alt="Igreja Batista Independente"
        className="object-contain"
        style={{ height: '88%', width: '88%' }}
        draggable={false}
      />
    </div>
  );
}

type Cols = 2 | 3 | 4;

const CARD_STYLE: Record<Cols, { pad: string; minW: string; digit: string; label: string; sep: string }> = {
  4: {
    pad: '2.4vh 2.4vw',
    minW: '16.5vw',
    digit: 'clamp(52px, 10vw, 185px)',
    label: 'clamp(11px, 1.15vw, 22px)',
    sep: 'clamp(36px, 7.2vw, 130px)',
  },
  3: {
    pad: '2.8vh 3vw',
    minW: '20.5vw',
    digit: 'clamp(68px, 12.8vw, 235px)',
    label: 'clamp(12px, 1.35vw, 26px)',
    sep: 'clamp(48px, 9.2vw, 168px)',
  },
  2: {
    pad: '3.2vh 3.8vw',
    minW: '24vw',
    digit: 'clamp(88px, 15.5vw, 280px)',
    label: 'clamp(13px, 1.45vw, 28px)',
    sep: 'clamp(60px, 11vw, 200px)',
  },
};

function UnitCard({
  value,
  label,
  cols,
}: {
  value: string;
  label: string;
  cols: Cols;
}) {
  const cfg = CARD_STYLE[cols];
  return (
    <div
      className="relative flex flex-col items-center justify-center overflow-hidden rounded-3xl"
      style={{
        padding: cfg.pad,
        minWidth: cfg.minW,
        background: 'linear-gradient(180deg, rgba(16, 26, 82, 0.56) 0%, rgba(7, 12, 42, 0.66) 100%)',
        border: '1px solid rgba(143, 168, 255, 0.2)',
        boxShadow: '0 24px 60px rgba(2,4,16,0.6), inset 0 1px 0 rgba(255,255,255,0.12)',
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px]"
        style={{
          background: 'linear-gradient(90deg, transparent, rgba(143,168,255,0.5), transparent)',
        }}
      />
      <span
        className="digits font-bold text-ice"
        style={{
          fontSize: cfg.digit,
          textShadow: '0 0 38px rgba(120,150,255,0.4)',
        }}
      >
        {value}
      </span>
      <span
        className="mt-[1.4vh] font-semibold tracking-[0.35em]"
        style={{
          fontSize: cfg.label,
          color: 'rgba(248, 250, 252, 0.58)',
        }}
      >
        {label}
      </span>
    </div>
  );
}

function Sep({ cols }: { cols: Cols }) {
  return (
    <span
      className="sep-pulse digits font-light text-gold/65"
      style={{
        fontSize: CARD_STYLE[cols].sep,
        marginTop: '-2.5vh',
      }}
    >
      :
    </span>
  );
}

interface Props {
  phase: Phase;
  seconds: number;
  remainingRef: MutableRefObject<number>;
}

export default function CountdownDisplay({ phase, seconds, remainingRef }: Props) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  if (phase === 3) {
    return <FinalCountdown seconds={seconds} remainingRef={remainingRef} />;
  }

  if (phase === 2) {
    return <MinuteCountdown seconds={seconds} remainingRef={remainingRef} />;
  }

  const showDays = d > 0;
  const showHours = showDays || h > 0;
  const cols: Cols = showDays ? 4 : showHours ? 3 : 2;

  return (
    <div className="fade-in relative z-10 flex h-full w-full flex-col items-center justify-between py-[4vh]">
      {/* Aura central discreta atrás dos cards */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(ellipse 68% 42% at 50% 52%, rgba(65, 100, 240, 0.16) 0%, rgba(0,0,0,0) 70%)' }}
      />

      <div className="relative z-10 flex flex-col items-center gap-[2vh]">
        <LogoMedallion size="clamp(96px, 15.5vh, 185px)" />
        <div className="flex items-center gap-[1.5vw]">
          <div className="h-[1px] w-[7vw] bg-gradient-to-r from-transparent to-gold/75" />
          <span className="font-semibold tracking-[0.4em] text-gold" style={{ fontSize: 'clamp(13px, 1.65vw, 32px)' }}>
            CONTAGEM REGRESSIVA PARA 2027
          </span>
          <div className="h-[1px] w-[7vw] bg-gradient-to-l from-transparent to-gold/75" />
        </div>
      </div>

      <div className="relative z-10 flex items-center justify-center gap-[1.5vw]">
        {showDays && (
          <>
            <UnitCard value={pad(d)} label={unitLabel(d, 'DIA', 'DIAS')} cols={cols} />
            <Sep cols={cols} />
          </>
        )}
        {showHours && (
          <>
            <UnitCard value={pad(h)} label={unitLabel(h, 'HORA', 'HORAS')} cols={cols} />
            <Sep cols={cols} />
          </>
        )}
        <UnitCard value={pad(m)} label={unitLabel(m, 'MINUTO', 'MINUTOS')} cols={cols} />
        <Sep cols={cols} />
        <UnitCard value={pad(s)} label={unitLabel(s, 'SEGUNDO', 'SEGUNDOS')} cols={cols} />
      </div>

      <div className="relative z-10 flex flex-col items-center gap-[1vh]">
        <div className="h-[1px] w-[20vw] bg-gradient-to-r from-transparent via-gold/65 to-transparent" />
        <span className="font-bold tracking-[0.3em] text-ice/90" style={{ fontSize: 'clamp(12px, 1.45vw, 28px)' }}>
          IGREJA BATISTA INDEPENDENTE
        </span>
      </div>
    </div>
  );
}
