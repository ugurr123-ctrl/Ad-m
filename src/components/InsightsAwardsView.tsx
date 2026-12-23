import React, { useEffect, useRef, useState } from 'react';
import { FileUp, Footprints, Trophy, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { awardProgress, DAILY_AWARD_THRESHOLDS, recordedInsights } from '../store/insightsHistory';
import { localDate } from '../workout/metrics';

interface InsightsAwardsViewProps {
  initialSubTab?: 'insights' | 'awards';
  onOpenSettings: () => void;
}

export const InsightsAwardsView: React.FC<InsightsAwardsViewProps> = ({
  initialSubTab = 'insights',
  onOpenSettings,
}) => {
  const { state, deviceSteps, locale, t, formatNum, importHealthExportFile } = useApp();
  const healthInput = useRef<HTMLInputElement>(null);
  const [subTab,setSubTab] = useState(initialSubTab);
  const [range,setRange] = useState<7|30>(7);
  const [selected,setSelected] = useState<(typeof DAILY_AWARD_THRESHOLDS)[number] | null>(null);
  const motion = deviceSteps.enabled && deviceSteps.status === 'authorized' ? deviceSteps.readings : [];
  const [now,setNow] = useState(()=>new Date());
  useEffect(()=>{
    const refresh=()=>setNow(new Date());
    const timer=window.setInterval(refresh,30_000);
    window.addEventListener('focus',refresh);
    return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[]);
  const data = recordedInsights(now,range,motion,state.stepImports,state.workouts);
  const awards = range === 30 ? data : recordedInsights(now,30,motion,state.stepImports,[]);
  const bestSteps = awards.best?.reading?.steps ?? null;
  const step = (n: number|null) => n === null ? t('ins.noRecords') : formatNum(n) + ' ' + t('nav.stepUnit');
  const dayLabel = (day: string) => new Intl.DateTimeFormat(locale,{month:'short',day:'numeric'}).format(new Date(day+'T12:00:00'));
  const readingLabel = (source: 'file'|'motion') => t(source==='file'?'ins.recordFile':'ins.recordPhone');
  const awardTitle = (target: number) => t(target===5000?'ins.aw5k':target===10000?'ins.aw10k':'ins.aw20k');
  const awardDetails = (target: number) => t(target===5000?'ins.aw5kDesc':target===10000?'ins.aw10kDesc':'ins.aw20kDesc');
  const progress = selected === null ? null : awardProgress(bestSteps,selected);
  const summary = [
    {title:t('ins.recordedTotal'), value:step(data.total)},
    {title:t('ins.recordedAverage'), value:step(data.average)},
    {title:t('ins.bestDay'),value:step(data.best?.reading?.steps ?? null), sub:data.best ? dayLabel(data.best.day) : null},
    {title:t('ins.loggedWorkouts'),value:data.workoutCount ? formatNum(data.workoutCount)+' · '+formatNum(Math.round(data.workoutMinutes))+' '+t('ins.recordMinutes') : t('ins.noRecords')},
  ];
  const pill = (active:boolean) => 'min-h-[40px] px-4 rounded-lg text-xs font-bold transition-all '+(active
    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]');

  return (
    <div className="space-y-6 pb-8">
      <header className="sticky top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-[var(--bg-surface)]/70 backdrop-blur-xl border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <button type="button" onClick={onOpenSettings} aria-label={t('nav.settings')}
            className="w-10 h-10 rounded-full surface-card font-display font-bold text-sm">
            {state.profile.initials}
          </button>
          <div className="flex items-center p-1 rounded-xl surface-subtle border border-[var(--border-hairline)]" role="tablist">
            {(['insights','awards'] as const).map(tab=>(
              <button type="button" key={tab} role="tab" aria-selected={subTab===tab}
                className={pill(subTab===tab)} onClick={()=>setSubTab(tab)}>
                {t(tab==='insights'?'ins.insights':'ins.awards')}
              </button>
            ))}
          </div>
          <div className="w-10" />
        </div>
      </header>
      {subTab==='insights' ? (
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-3xl font-bold">{t('ins.insights')}</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">{t('ins.recordedOnly')}</p>
          </div>
          <button type="button" onClick={()=>healthInput.current?.click()}
            className="w-full surface-card rounded-2xl p-4 flex items-center gap-3 text-start hover:border-[var(--accent)]">
            <span className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center surface-subtle" style={{color:'var(--accent)'}}>
              <FileUp className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{t('ins.importBanner')}</span>
              <span className="block text-xs text-[var(--text-muted)]">{t('ins.importFileFormat')}</span>
            </span>
          </button>
          <input ref={healthInput} type="file" accept=".xml,.json,application/xml,application/json" className="hidden" onChange={async(event)=>{
            const file=event.currentTarget.files?.[0];
            event.currentTarget.value='';
            if(!file)return; setNow(new Date());
            try { importHealthExportFile(file.size<=30_000_000 ? await file.text() : '',file.name); }
            catch { importHealthExportFile('',file.name); }
          }}/>
          <section className="surface-card rounded-3xl p-5 flex items-start justify-between gap-3" aria-label={t('ins.myDay')}>
            <div>
              <h2 className="font-display text-base font-bold">{t('nav.today')}</h2>
              <p className="font-mono-num text-xl font-semibold mt-2">{step(data.today?.steps ?? null)}</p>
              {data.today && <p className="text-xs text-[var(--text-muted)] mt-1">{readingLabel(data.today.source)}</p>}
            </div>
            <Footprints className="w-6 h-6 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
          </section>
          <section className="surface-card rounded-3xl p-5 space-y-4" aria-label={t('ins.trends')}>
            <div className="flex flex-wrap gap-3 items-center justify-between">
              <h2 className="font-display text-base font-bold">{t('ins.trends')}</h2>
              <div className="surface-subtle p-1 rounded-xl flex gap-1">
                <button type="button" className={pill(range===7)} aria-pressed={range===7} onClick={()=>setRange(7)}>{t('ins.r7d')}</button>
                <button type="button" className={pill(range===30)} aria-pressed={range===30} onClick={()=>setRange(30)}>{t('ins.recordRange30')}</button>
              </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {summary.map(card=>(
                <div className="surface-subtle rounded-xl p-3" key={card.title}>
                  <p className="text-xs text-[var(--text-muted)]">{card.title}</p>
                  <p className="font-mono-num text-sm font-semibold mt-1">{card.value}</p>
                  {card.sub && <p className="text-xs text-[var(--text-muted)] mt-1">{card.sub}</p>}
                </div>
              ))}
            </div>
            <p className="text-xs text-[var(--text-muted)]">{t('ins.recordCount',{n:formatNum(data.knownDays),total:formatNum(range)})}</p>
            {data.knownDays>0 && (
              <ul className="max-h-64 overflow-auto divide-y divide-[var(--border-hairline)]">
                {data.totals.map(({day,reading})=> reading && <li key={day} className="py-2.5 grid grid-cols-2 gap-2 text-sm">
                  <div className="min-w-0">
                    <time dateTime={day}>{day===localDate(now)?t('nav.today'):dayLabel(day)}</time>
                    <p className="text-xs text-[var(--text-muted)]">{readingLabel(reading.source)}</p>
                  </div>
                  <span className="font-mono-num font-semibold text-end self-center">{step(reading.steps)}</span>
                </li>).reverse()}
              </ul>
            )}
          </section>
        </div>
      ):(
        <div className="space-y-5">
          <div>
            <h1 className="font-display text-3xl font-bold">{t('ins.awards')}</h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">{t('ins.recordAwards')}</p>
          </div>
          {bestSteps===null && <p className="surface-card rounded-2xl p-4 text-sm">{t('ins.noRecords')}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {DAILY_AWARD_THRESHOLDS.map(target=>{
              const pct=awardProgress(bestSteps,target);
              return <button type="button" onClick={()=>setSelected(target)} key={target}
                className="surface-card p-4 rounded-2xl text-start space-y-2 hover:border-[var(--accent)]">
                <Trophy className="w-5 h-5" aria-hidden="true" style={{color:pct===1?'var(--accent)':'var(--text-muted)'}} />
                <div className="font-semibold text-sm">{awardTitle(target)}</div>
                <div className="text-xs text-[var(--text-muted)]">{pct===null?t('ins.noRecords'):pct===1?t('ins.earned'):t('ins.completedPct',{pct:Math.floor(pct*100)})}</div>
                {pct!==null && <progress className="w-full h-2 accent-[var(--accent)]" aria-label={awardTitle(target)} max={1} value={pct}/>}
              </button>;
            })}
          </div>
        </div>
      )}
      {selected!==null && (
        <div className="fixed z-50 inset-0 bg-black/45 p-4 grid place-items-center" onClick={()=>setSelected(null)}>
          <section role="dialog" aria-modal="true" aria-label={awardTitle(selected)}
            className="surface-card p-5 rounded-3xl max-w-sm w-full space-y-4" onClick={e=>e.stopPropagation()}>
            <div className="flex gap-3 justify-between items-center">
              <h2 className="font-display text-lg font-bold">{awardTitle(selected)}</h2>
              <button type="button" className="min-h-11 min-w-11 grid place-items-center rounded-xl surface-subtle" aria-label={t('ins.closeRecord')} onClick={()=>setSelected(null)} autoFocus>
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <p className="text-sm text-[var(--text-muted)]">{awardDetails(selected)}</p>
            <p className="text-sm font-semibold">{progress===null?t('ins.noRecords'):progress===1?t('ins.earned'):t('ins.completedPct',{pct:Math.floor(progress*100)})}</p>
          </section>
        </div>
      )}
    </div>
  );
};
