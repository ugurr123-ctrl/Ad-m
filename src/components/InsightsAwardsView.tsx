import React, { useState } from 'react';
import { Award, Footprints, Flame, TrendingUp, RefreshCw, Target, Lock, Heart } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { dayKeys } from '../native/deviceSteps';
import { healthDay, measuredSteps } from '../native/healthPresentation';
import { LanguageSwitcher } from './LanguageSwitcher';

interface InsightsAwardsViewProps {
  initialSubTab?: 'insights' | 'awards';
  onOpenSettings: () => void;
}

export const InsightsAwardsView: React.FC<InsightsAwardsViewProps> = ({
  initialSubTab = 'insights', onOpenSettings,
}) => {
  const {state, premium, lang, locale, t, formatNum, health, healthStatus, healthOptIn, connectHealth, refreshHealth, deviceSteps} = useApp();
  const [tab,setTab] = useState(initialSubTab);
  const [range,setRange] = useState<7|30>(7);
  const [metric,setMetric] = useState<'steps'|'distanceM'|'activeCalories'>('steps');
  const tr = lang==='tr';
  const noData = tr?'Veri yok':'No data';
  const motionRows = deviceSteps.enabled && deviceSteps.status==='authorized' && !deviceSteps.refreshing ? deviceSteps.readings : [];
  const selectedDays = dayKeys(range);
  const samples = selectedDays.map(day=>({day, value:metric==='steps'?measuredSteps(health,motionRows,day)?.steps??null:healthDay(health,day)?.[metric]??null}));
  const measured = samples.filter(v=>v.value!==null);
  const sum = measured.length ? measured.reduce((a,b)=>a+b.value!,0):null;
  const average = sum===null ? null : sum/measured.length;
  const best = measured.length ? measured.reduce((a,b)=>b.value!>a.value!?b:a):null;
  const max = Math.max(1,...measured.map(v=>v.value!));
  const unit = metric==='distanceM' ? (state.settings.unitSystem==='imperial'?'mi':'km') : metric==='activeCalories' ? 'kcal' : t('nav.stepUnit');
  const value = (n:number|null) => n===null?noData:formatNum(metric==='distanceM'?n/(unit==='mi'?1609.344:1000):n,metric==='distanceM'?1:0);
  const all = dayKeys(30).map(day=>measuredSteps(health,motionRows,day)?.steps??null);
  const maximum = all.some(x=>x!==null)?Math.max(...all.filter(x=>x!==null)):null;
  let streak=0;
  for (const n of [...all].reverse()) { if(n===null||n<state.profile.dailyStepGoal) break; streak++; }
  return <div className="space-y-5 pb-6">
    <header className="sticky top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2 bg-[var(--bg-surface)]/90 backdrop-blur-xl border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
      <button aria-label={t('nav.settings')} onClick={onOpenSettings} className="rounded-full surface-card w-11 h-11 font-bold shrink-0">{state.profile.initials}</button>
      <div className="surface-subtle rounded-xl p-1 flex gap-1 min-w-0">
        {(['insights','awards'] as const).map(x=><button key={x} className={'rounded-lg px-3 py-2 font-semibold text-xs '+(tab===x?'surface-card':'')} onClick={()=>setTab(x)}>{t(x==='insights'?'ins.insights':'ins.awards')}</button>)}
      </div>
      <LanguageSwitcher/>
    </header>
    <div><h1 className="font-display text-3xl font-bold">{t(tab==='insights'?'ins.insights':'ins.awards')}</h1><p className="text-sm text-[var(--text-muted)] mt-1">{tr?'Gerçek ölçümlerin, gerçek ilerlemen.':'Real measurements, real progress.'}</p></div>
    <button onClick={()=>void(healthOptIn&&healthStatus!=='notDetermined'?refreshHealth():connectHealth())} disabled={healthStatus==='loading'} className="w-full surface-card rounded-2xl p-4 text-start flex items-center gap-3 min-h-[56px]">
      <Heart className="w-6 h-6 text-rose-500 shrink-0"/><div className="flex-1"><strong>{healthOptIn&&healthStatus!=='notDetermined'?(tr?'Sağlık verilerini yenile':'Refresh Health data'):(tr?'Apple Sağlık’a bağlan':'Connect Apple Health')}</strong><p className="text-xs text-[var(--text-muted)]">{healthStatus==='loading'?(tr?'Okunuyor…':'Reading…'):(tr?'Yalnızca izinli veriler':'Only permitted data')}</p></div><RefreshCw className="w-4 h-4"/>
    </button>
    {tab==='insights'?<>
      <section className="surface-card rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3"><h2 className="font-display font-bold text-lg">{t('ins.trends')}</h2><div className="flex surface-subtle rounded-xl p-1">{([7,30] as const).map(n=><button key={n} onClick={()=>setRange(n)} className={'px-3 py-2 text-xs font-semibold rounded-lg '+(range===n?'surface-card':'')}>{n} {t('nav.days')}</button>)}</div></div>
        <div className="grid grid-cols-3 gap-1.5">{([['steps','ins.metricSteps'],['distanceM','ins.metricDistance'],['activeCalories','ins.metricCalories']] as const).map(([m,label])=><button key={m} className={'min-h-[42px] rounded-xl text-xs font-bold '+(metric===m?'bg-[var(--accent)] text-[var(--accent-contrast)]':'surface-subtle')} onClick={()=>setMetric(m)}>{t(label)}</button>)}</div>
        <div className="grid grid-cols-2 gap-2"><div className="surface-subtle rounded-2xl p-3"><p className="text-xs text-[var(--text-muted)]">{t('ins.totals')}</p><strong className="text-2xl font-bold">{value(sum)}</strong>{sum!==null&&<p className="text-xs">{unit}</p>}</div><div className="surface-subtle rounded-2xl p-3"><p className="text-xs text-[var(--text-muted)]">{t('ins.average')}</p><strong className="text-2xl font-bold">{value(average)}</strong>{average!==null&&<p className="text-xs">{unit}</p>}</div></div>
        <div aria-label={tr?'Ölçülen günlerin grafiği':'Measured days chart'} className="flex items-end gap-1 h-32 border-b border-[var(--border-hairline)] pb-1">
          {samples.map(s=><div key={s.day} title={s.day+' · '+value(s.value)} className="flex-1 min-w-0 h-full flex items-end" aria-label={s.day+' · '+value(s.value)}>{s.value===null?<div className="h-2 w-full rounded-sm border border-dashed border-[var(--border-strong)]"/>:<div className="w-full rounded-t bg-[var(--accent)]" style={{height:Math.max(2,s.value/max*100)+'%'}}/>}</div>)}
        </div>
        <div className="flex justify-between text-xs text-[var(--text-muted)]"><span>{selectedDays[0]}</span><span>{selectedDays.at(-1)}</span></div>
        <p className="text-xs text-[var(--text-muted)]">{measured.length}/{range} {tr?'gün ölçümü var. Boş çizgiler veri olmayan günler.':'days measured. Outlined marks mean no data.'}</p>
      </section>
      <div className="grid grid-cols-2 gap-3"><section className="surface-card rounded-2xl p-4"><TrendingUp className="w-5 h-5 text-[var(--accent)] mb-2"/><p className="text-xs text-[var(--text-muted)]">{t('ins.bestDay')}</p><strong className="text-xl">{value(best?.value??null)}</strong><p className="text-xs">{best?new Date(best.day+'T12:00:00').toLocaleDateString(locale):''}</p></section><section className="surface-card rounded-2xl p-4"><Flame className="w-5 h-5 text-amber-500 mb-2"/><p className="text-xs text-[var(--text-muted)]">{t('ins.currentStreak')}</p><strong className="text-xl">{maximum===null?noData:streak+' '+t('nav.days')}</strong></section></div>
      {premium.entitled && <section className="surface-card rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2"><TrendingUp className="text-[var(--accent)]"/><h2 className="font-display font-bold">{tr?'Premium aktivite analizi':'Premium activity analysis'}</h2></div>
        <div className="grid grid-cols-2 gap-3">
          <div className="surface-subtle p-3 rounded-xl"><p className="text-xs">{tr?'30 günde hedefe ulaşma':'Goal achievement in 30 days'}</p><strong className="text-xl">{all.some(v=>v!==null)?formatNum(all.filter(v=>v!==null&&v>=state.profile.dailyStepGoal).length/all.filter(v=>v!==null).length*100)+'%':noData}</strong></div>
          <div className="surface-subtle p-3 rounded-xl"><p className="text-xs">{tr?'Ölçülen günler':'Measured days'}</p><strong className="text-xl">{all.filter(v=>v!==null).length}/30</strong></div>
        </div>
        <p className="text-xs text-[var(--text-muted)]">{tr?'Haftanın günlerine göre ölçülen adım ortalaması':'Measured step average by weekday'}</p>
        {Array.from({length:7},(_,i)=>{const rows=dayKeys(30).map((d,index)=>({date:new Date(d+'T12:00:00'),count:all[index]})).filter(r=>r.date.getDay()===i&&r.count!==null);return <div key={i} className="flex justify-between text-sm border-b border-[var(--border-hairline)] pb-2"><span>{new Intl.DateTimeFormat(locale,{weekday:'long'}).format(new Date(2024,0,7+i))}</span><strong>{rows.length?formatNum(rows.reduce((a,r)=>a+r.count!,0)/rows.length):noData}</strong></div>})}
      </section>}
      <section className="surface-card rounded-3xl p-4"><h2 className="font-display font-bold mb-3">{tr?'Günlük veriler':'Daily readings'}</h2>{[...samples].reverse().map(s=><div key={s.day} className="flex justify-between py-2.5 border-b border-[var(--border-hairline)] text-sm"><span>{new Date(s.day+'T12:00:00').toLocaleDateString(locale,{day:'numeric',month:'short'})}</span><strong>{value(s.value)} {s.value!==null?unit:''}</strong></div>)}</section>
    </>:<section className="surface-card rounded-3xl p-5 space-y-4"><div className="flex gap-3 items-center"><Award className="w-8 h-8 text-[var(--accent)]"/><div><h2 className="font-display font-bold text-lg">{tr?'Son 30 günün başarıları':'Last 30 days’ milestones'}</h2><p className="text-xs text-[var(--text-muted)]">{tr?'Rozetler sadece ölçülmüş adımlarla açılır.':'Badges unlock only from measured steps.'}</p></div></div>
      {[1000,3000,5000,10000,20000].map(goal=><div key={goal} className="surface-subtle rounded-2xl p-3 flex gap-3 items-center"><div className="w-12 h-12 rounded-xl grid place-items-center" style={{backgroundColor:(maximum??0)>=goal?'var(--accent-soft)':'var(--bg-surface-solid)'}}>{maximum!==null&&maximum>=goal?<Award className="w-6 h-6 text-[var(--accent)]"/>:<Lock className="w-5 h-5 text-[var(--text-muted)]"/>}</div><div className="flex-1"><strong>{formatNum(goal)} {t('nav.stepUnit')}</strong><p className="text-xs text-[var(--text-muted)]">{maximum===null?noData:formatNum(Math.min(maximum,goal))+' / '+formatNum(goal)}</p><div className="mt-2 h-1.5 rounded-full bg-[var(--border-hairline)]"><div className="h-full bg-[var(--accent)] rounded-full" style={{width:Math.min(100,(maximum??0)/goal*100)+'%'}}/></div></div></div>)}
    </section>}
  </div>;
};
