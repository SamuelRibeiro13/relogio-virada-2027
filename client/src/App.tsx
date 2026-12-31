import { useCallback, useEffect, useState } from 'react';
import { useSyncedCountdown } from './hooks/useSyncedCountdown';
import BackgroundCanvas, { type Phase } from './components/BackgroundCanvas';
import CountdownDisplay from './components/CountdownDisplay';
import CelebrationView from './components/CelebrationView';
import OperatorHud from './components/OperatorHud';

function initialTestEnd(): number | null {
  const raw = new URLSearchParams(window.location.search).get('test');
  if (raw === null) return null;
  const n = raw === '' ? 15 : Number(raw);
  return Number.isFinite(n) && n > 0 ? performance.now() + n * 1000 : null;
}

function getPhase(ms: number): Phase {
  if (ms <= 0) return 4;
  if (ms <= 10_000) return 3;
  if (ms <= 60_000) return 2;
  return 1;
}

export default function App() {
  const [testEnd, setTestEnd] = useState<number | null>(initialTestEnd);
  const [hudVisible, setHudVisible] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);
  const { remainingMs, remainingRef, syncStatus, bestRttMs, lastSyncAt, clockDriftMs } = useSyncedCountdown(testEnd);

  const phase = getPhase(remainingMs);
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);

  // Atalhos
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.key.toLowerCase()) {
        case 't':
          setTestEnd(performance.now() + 15_000);
          break;
        case 'r':
          setTestEnd(null);
          if (new URLSearchParams(window.location.search).has('test')) {
            window.history.replaceState(null, '', window.location.pathname);
          }
          break;
        case 'f':
          toggleFullscreen();
          break;
        case 'h':
          setHudVisible((v) => !v);
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleFullscreen]);

  // Esconder cursor após 3s sem atividade
  useEffect(() => {
    let timer = 0;
    const arm = () => {
      setCursorHidden(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setCursorHidden(true), 3000);
    };
    arm();
    window.addEventListener('mousemove', arm);
    window.addEventListener('mousedown', arm);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousemove', arm);
      window.removeEventListener('mousedown', arm);
    };
  }, []);

  // Wake Lock (fallback silencioso)
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const request = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          lock = await navigator.wakeLock.request('screen');
        }
      } catch {
        /* sem suporte ou negado: ignora */
      }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      void lock?.release().catch(() => undefined);
    };
  }, []);

  return (
    <div className={`relative h-screen w-screen overflow-hidden ${cursorHidden ? 'hide-cursor' : ''}`}>
      <BackgroundCanvas phase={phase} remainingRef={remainingRef} />

      {/* Sem AnimatePresence entre fases: troca imediata (nenhum segundo é perdido). */}
      <div className={`${phase === 4 ? '' : 'fade-in '}absolute inset-0`} key={phase === 4 ? 'celebration' : `count-${phase}`}>
        {phase === 4 ? (
          <CelebrationView />
        ) : (
          <CountdownDisplay phase={phase} seconds={seconds} remainingRef={remainingRef} />
        )}
      </div>

      {hudVisible && (
        <OperatorHud
          syncStatus={syncStatus}
          bestRttMs={bestRttMs}
          clockDriftMs={clockDriftMs}
          lastSyncAt={lastSyncAt}
          testMode={testEnd !== null}
        />
      )}
    </div>
  );
}
