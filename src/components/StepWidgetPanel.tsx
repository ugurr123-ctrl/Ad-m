import {useApp} from '../store/AppContext';
import React, { useEffect, useState } from 'react';
import { Footprints } from 'lucide-react';
import { readWidgetStatus, setWidgetEnabled, widgetSupported } from '../native/stepWidget';

export function StepWidgetPanel() {
  const {lang,deviceSteps}=useApp();const tr=lang==='tr';
  const [enabled, setEnabled] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const supported = widgetSupported();
  useEffect(() => {
    if (!supported) return;
    let active = true;
    const refresh = () => { void readWidgetStatus().then(s => {
      if (active) { setEnabled(s.enabled); setAuthorized(s.motionAuthorized); }
    }).catch(() => { if (active) setMessage(tr?'Widget ayarı okunamadı.':'Unable to read widget settings.'); }); };
    refresh();
    window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); };
  }, [supported,tr]);
  async function toggle() {
    setBusy(true); setMessage('');
    try { const s = await setWidgetEnabled(!enabled); setEnabled(s.enabled); setAuthorized(s.motionAuthorized); }
    catch { setMessage(tr?'Ayar kaydedilemedi. Tekrar deneyin.':'Could not save. Try again.'); }
    finally { setBusy(false); }
  }
  return <section className="rounded-2xl surface-card p-4 space-y-3" aria-label="iPhone widget">
    <div className="flex items-center gap-3"><div className="rounded-xl bg-blue-100 p-2 text-blue-700"><Footprints size={22}/></div>
      <div className="min-w-0 flex-1"><h3 className="font-bold text-[var(--text-primary)]">{tr?'Ana ekran widget’ı':'Home Screen widget'}</h3>
      <p className="text-xs text-[var(--text-secondary)]">{tr?'Adımlarını ve günlük hedefini gör.':'See your steps and daily goal.'}</p></div>
      {supported && <button type="button" role="switch" aria-checked={enabled} aria-label={tr?"Widget verilerini göster":"Show widget data"} disabled={busy}
        onClick={toggle} className={'rounded-full w-12 h-7 p-1 transition-colors shrink-0 '+(enabled?'bg-blue-600':'bg-slate-300')}>
        <span className={'block h-5 w-5 rounded-full bg-white transition-transform '+(enabled?'translate-x-5':'')}/>
      </button>}
    </div>
    <p className="text-sm text-[var(--text-secondary)]">{tr?'Yalnızca izin verdiğin iPhone hareket sensöründen günlük adım toplamı ve hedef, cihazında widget ile paylaşılır. Apple Sağlık verileri veya konum aktarılmaz.':'Only the authorized iPhone motion sensor daily total and goal are shared locally with the widget. No Apple Health or location data is transferred.'}</p>
    {supported ? <div className="text-xs text-[var(--text-secondary)] space-y-1.5">
      {enabled && (!authorized||!deviceSteps.enabled) && <><p className="font-medium text-amber-700">{tr?'Önce iPhone adım sensörünü etkinleştir.':'Enable the iPhone motion sensor first.'}</p><button type="button" onClick={()=>void deviceSteps.enable().then(()=>readWidgetStatus()).then(s=>setAuthorized(s.motionAuthorized)).catch(()=>{})} className="surface-subtle rounded-xl w-full min-h-11 font-semibold">{tr?'iPhone adım sensörünü etkinleştir':'Enable iPhone step sensor'}</button></>}
      <p>{tr?'Ana ekranda boş bir yere basılı tut → Düzenle / + → StepStamp → Widget Ekle.':'Touch and hold an empty Home Screen area → Edit / + → StepStamp → Add Widget.'}</p>
      <p>{tr?'Uygulamayı açtıkça yenilenir; iOS widget yenileme zamanını belirler. Eski günün adımı gösterilmez.':'Updates when the app refreshes; iOS controls widget timing. Yesterday’s steps are never shown as today’s.'}</p>
    </div> : <p className="text-xs text-[var(--text-muted)]">{tr?'Widget yalnızca yerel iPhone uygulamasında kullanılabilir.':'Widget is available only in the native iPhone app.'}</p>}
    {message && <p className="text-xs text-red-700" role="status">{message}</p>}
  </section>;
}
