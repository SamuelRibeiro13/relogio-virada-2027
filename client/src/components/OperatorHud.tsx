import type { SyncStatus } from '../hooks/useSyncedCountdown';

interface Props {
  syncStatus: SyncStatus;
  bestRttMs: number | null;
  clockDriftMs: number | null;
  lastSyncAt: number | null;
  testMode: boolean;
}

const STATUS_LABEL: Record<SyncStatus, string> = {
  synced: '● Sincronizado',
  syncing: '◐ Sincronizando…',
  fallback: '○ Fallback (relógio local)',
};

export default function OperatorHud({ syncStatus, bestRttMs, clockDriftMs, lastSyncAt, testMode }: Props) {
  const fmt = (v: number | null, suffix: string) => (v === null ? '—' : `${v.toFixed(1)} ${suffix}`);
  return (
    <div className="absolute bottom-4 left-4 z-50 rounded-xl border border-gold/25 bg-[#040717]/85 px-4 py-3 font-mono text-xs leading-relaxed text-ice/90 shadow-2xl backdrop-blur">
      <div className={syncStatus === 'synced' ? 'text-green-400' : syncStatus === 'syncing' ? 'text-gold' : 'text-flame'}>
        NTP: {STATUS_LABEL[syncStatus]}
      </div>
      <div>RTT: {fmt(bestRttMs, 'ms')}</div>
      <div>Δ relógio PC: {clockDriftMs === null ? '—' : `${clockDriftMs > 0 ? '+' : ''}${clockDriftMs.toFixed(0)} ms`}</div>
      <div>Última sync: {lastSyncAt ? new Date(lastSyncAt).toLocaleTimeString('pt-BR') : '—'}</div>
      <div>
        Modo: <b className={testMode ? 'text-gold' : 'text-green-400'}>{testMode ? 'TESTE' : 'REAL'}</b>
      </div>
      <div className="mt-1 border-t border-white/10 pt-1 text-ice/60">T teste · R real · F tela cheia · H HUD</div>
    </div>
  );
}
