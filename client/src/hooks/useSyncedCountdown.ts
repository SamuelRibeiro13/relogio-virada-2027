import { useCallback, useEffect, useRef, useState } from 'react';

export const TARGET_TIMESTAMP = Date.parse('2027-01-01T00:00:00-03:00');

export type SyncStatus = 'synced' | 'syncing' | 'fallback';

const SAMPLES = 5;
const RESYNC_INTERVAL_MS = 5 * 60 * 1000;
const FREEZE_BEFORE_TARGET_MS = 60_000;

interface Sample {
  rtt: number;
  anchorOffset: number;
  driftMs: number;
}

async function takeSample(): Promise<Sample | null> {
  try {
    const t0 = performance.now();
    const res = await fetch(`/api/time?t=${Date.now()}_${Math.random().toString(36).slice(2)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { serverTime: number };
    const t1 = performance.now();
    const localWall = Date.now();
    if (typeof data.serverTime !== 'number') return null;
    const rtt = t1 - t0;
    const estimatedServerNow = data.serverTime + rtt / 2;
    return {
      rtt,
      anchorOffset: estimatedServerNow - t1,
      driftMs: localWall - estimatedServerNow,
    };
  } catch {
    return null;
  }
}

/**
 * Contagem regressiva sincronizada (Algoritmo de Cristian) ancorada em
 * performance.now() (relógio monotônico). `testEnd` (em performance.now())
 * ativa o modo teste; null = horário oficial de Brasília.
 */
export function useSyncedCountdown(testEnd: number | null) {
  // Âncora inicial provisória: relógio local, até a primeira sincronização.
  const anchorRef = useRef<number>(Date.now() - performance.now());
  const testEndRef = useRef<number | null>(testEnd);
  const syncingRef = useRef(false);
  const initialRemaining = testEnd !== null ? testEnd - performance.now() : TARGET_TIMESTAMP - Date.now();
  const remainingRef = useRef<number>(initialRemaining);
  const lastKeyRef = useRef<number>(initialRemaining <= 0 ? 0 : Math.ceil(initialRemaining / 1000));

  const [remainingMs, setRemainingMs] = useState<number>(initialRemaining);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('fallback');
  const [bestRttMs, setBestRttMs] = useState<number | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [clockDriftMs, setClockDriftMs] = useState<number | null>(null);

  testEndRef.current = testEnd;

  // Atualiza imediatamente ao alternar entre modo teste e horário real (T / R)
  useEffect(() => {
    const perfNow = performance.now();
    const remaining = testEnd !== null ? testEnd - perfNow : TARGET_TIMESTAMP - (perfNow + anchorRef.current);
    remainingRef.current = remaining;
    lastKeyRef.current = remaining <= 0 ? 0 : Math.ceil(remaining / 1000);
    setRemainingMs(remaining);
  }, [testEnd]);

  const sync = useCallback(async () => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncStatus((s) => (s === 'synced' ? 'syncing' : s));
    const samples: Sample[] = [];
    for (let i = 0; i < SAMPLES; i++) {
      const s = await takeSample();
      if (s) samples.push(s);
    }
    if (samples.length > 0) {
      const best = samples.reduce((a, b) => (b.rtt < a.rtt ? b : a));
      anchorRef.current = best.anchorOffset;
      setBestRttMs(best.rtt);
      setClockDriftMs(best.driftMs);
      setLastSyncAt(Date.now());
      setSyncStatus('synced');
    } else {
      // Mantém a última âncora válida, silenciosamente.
      setSyncStatus((s) => (s === 'syncing' ? 'synced' : s));
    }
    syncingRef.current = false;
  }, []);

  // Sincronização inicial + ressincronização a cada 5 min (com trava final).
  useEffect(() => {
    void sync();
    const id = window.setInterval(() => {
      const left = TARGET_TIMESTAMP - (performance.now() + anchorRef.current);
      if (testEndRef.current === null && left <= FREEZE_BEFORE_TARGET_MS) return;
      void sync();
    }, RESYNC_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [sync]);

  // Loop sem drift via requestAnimationFrame.
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const perfNow = performance.now();
      const end = testEndRef.current;
      const remaining = end !== null ? end - perfNow : TARGET_TIMESTAMP - (perfNow + anchorRef.current);
      remainingRef.current = remaining;
      // Só re-renderiza o React quando o segundo exibido muda (não a 60 fps).
      const key = remaining <= 0 ? 0 : Math.ceil(remaining / 1000);
      if (key !== lastKeyRef.current) {
        lastKeyRef.current = key;
        setRemainingMs(remaining);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return { remainingMs, remainingRef, syncStatus, bestRttMs, lastSyncAt, clockDriftMs };
}
