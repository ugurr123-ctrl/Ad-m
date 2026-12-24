import React from 'react';
import { Activity, Heart, ShieldCheck, ChevronRight } from 'lucide-react';
import { useApp } from '../store/AppContext';

interface HealthAccessPanelProps {
  onConfirm?: () => void;
  onDeny?: () => void;
  compact?: boolean;
}

export const HealthAccessPanel: React.FC<HealthAccessPanelProps> = ({
  onConfirm, onDeny,
}) => {
  const { lang, healthStatus, healthOptIn, connectHealth, refreshHealth, disconnectHealth } = useApp();
  const l = (tr: string, en: string) => lang === 'tr' ? tr : en;
  const busy = healthStatus === 'loading';
  const ready = healthStatus === 'ready';
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-center gap-3">
        <div className="w-14 h-14 rounded-2xl surface-card grid place-items-center shadow-sm"><Heart className="w-7 h-7 fill-rose-500 text-rose-500"/></div>
        <ChevronRight className="text-[var(--text-muted)] w-5 h-5"/>
        <div className="w-14 h-14 rounded-2xl bg-[var(--accent)] text-[var(--accent-contrast)] grid place-items-center"><Activity className="w-7 h-7"/></div>
      </div>
      <div className="text-center space-y-2">
        <h2 className="font-display text-2xl font-bold">{l('Apple Sağlık ile bağlan','Connect Apple Health')}</h2>
        <p className="text-sm text-[var(--text-secondary)]">{l('İzin verdiğin ölçümleri Apple Sağlık uygulamasından doğrudan oku.','Read the measurements you allow directly from Apple Health.')}</p>
      </div>
      <div className="rounded-2xl surface-subtle p-4 space-y-2">
        <p className="font-semibold text-sm">{l('İstediğin verileri seç','Choose what to share')}</p>
        <p className="text-sm text-[var(--text-secondary)]">{l('Adım, mesafe, enerji, egzersiz, uyku, nabız, kilo ve boy. İzinleri iPhone’un Sağlık ekranında sen yönetirsin.','Steps, distance, energy, exercise, sleep, heart rate, weight and height. You manage permissions in the iPhone Health permission screen.')}</p>
        <p className="flex items-start gap-2 text-xs text-[var(--text-muted)]"><ShieldCheck size={16} className="shrink-0"/>{l('Yalnızca okuma. Bu ölçümler cihazında kalır; Sağlık’a veri yazılmaz.','Read only. These measurements stay on your device; no data is written to Health.')}</p>
      </div>
      <div role="status" className="text-sm text-[var(--text-secondary)] text-center">
        {busy ? l('Ölçümler okunuyor…','Reading measurements…') : ready
          ? l('Okuma tamamlandı. Veri görünmüyorsa kayıt veya okuma izni olmayabilir.','Read complete. Missing measurements may mean no records or no read permission.')
          : healthStatus === 'unavailable' ? l('Apple Sağlık yalnızca desteklenen iPhone uygulamasında kullanılabilir.','Apple Health is available only in the supported iPhone app.')
          : healthStatus === 'error' ? l('Ölçümler okunamadı. Tekrar dene.','Could not read measurements. Try again.')
          : l('Bağlanmak isteğe bağlıdır.','Connecting is optional.')}
      </div>
      <button type="button" disabled={busy} onClick={async () => { await (ready ? refreshHealth() : connectHealth()); if (onConfirm) onConfirm(); }}
        className="w-full min-h-[48px] rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold disabled:opacity-50">
        {busy ? l('Bekle…','Please wait…') : ready ? l('Ölçümleri yenile','Refresh measurements') : l('Apple Sağlık’a bağlan','Connect Apple Health')}
      </button>
      {ready && <button type="button" onClick={async () => {await connectHealth();}} disabled={busy} className="min-h-[44px] rounded-xl surface-card font-semibold text-sm">{l('İzinleri yönet / tekrar iste','Manage / request permissions again')}</button>}
      {healthOptIn && !onDeny && <button type="button" onClick={disconnectHealth} className="min-h-[44px] rounded-xl surface-subtle text-sm font-semibold">{l('StepStamp’te bağlantıyı kapat','Disconnect in StepStamp')}</button>}
      {onDeny && <button type="button" disabled={busy} onClick={onDeny} className="min-h-[44px] rounded-xl surface-subtle text-sm font-semibold">{l('Şimdilik geç','Skip for now')}</button>}
    </div>
  );
};
