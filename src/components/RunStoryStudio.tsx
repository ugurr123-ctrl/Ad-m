import React,{useEffect,useState} from 'react';
import { Camera, Footprints, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { translateWorkoutType } from '../i18n';
import { RunStoryCard } from './RunStoryCard';
import type { WorkoutEntry } from '../types';

export function RunStoryStudio({onClose,onStart}:{onClose:()=>void;onStart:()=>void}) {
  const {state,lang,locale}=useApp(), tr=lang==='tr';
  // Only the local StepStamp workout journal; HealthKit samples are deliberately excluded.
  const entries=state.workouts.filter(w=>Number.isFinite(w.durationSec??w.durationMin*60)&&(w.durationSec??w.durationMin*60)>0).slice(0,40);
  const [id,setId]=useState(entries[0]?.id??'');
  useEffect(()=>{
    const body=document.body, root=document.documentElement;
    const y=window.scrollY;
    const old={position:body.style.position,top:body.style.top,width:body.style.width,overflow:body.style.overflow,rootOverflow:root.style.overflow};
    body.style.position='fixed';body.style.top=-y+'px';body.style.width='100%';body.style.overflow='hidden';root.style.overflow='hidden';
    return ()=>{body.style.position=old.position;body.style.top=old.top;body.style.width=old.width;body.style.overflow=old.overflow;root.style.overflow=old.rootOverflow;window.scrollTo(0,y);};
  },[]);

  const entry:WorkoutEntry|undefined=entries.find(w=>w.id===id);
  return <div data-step-modal className="fixed inset-0 z-[90] bg-black/55 flex items-end sm:items-center justify-center" role="presentation" onClick={onClose}>
      <section data-step-modal-scroll role="dialog" aria-modal="true" aria-label={tr?'Koşu hikâyesi':'Workout story'} className="w-full max-w-md max-h-[94dvh] overflow-y-auto overscroll-contain rounded-t-3xl sm:rounded-3xl surface-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3" onClick={e=>e.stopPropagation()}>
        <header className="flex items-center justify-between gap-2"><div><h2 className="font-display font-bold text-xl">{tr?'Koşu hikâyesi':'Workout story'}</h2><p className="text-xs text-[var(--text-secondary)]">Instagram • 1080 × 1920</p></div><button type="button" className="min-w-11 min-h-11 surface-subtle rounded-xl flex items-center justify-center" aria-label={tr?'Kapat':'Close'} onClick={onClose}><X size={20}/></button></header>
        {!entry?<div className="text-center space-y-4 rounded-2xl surface-subtle p-5"><Camera className="mx-auto text-[var(--accent)]" size={42}/><p className="font-semibold">{tr?'İlk koşunu kaydet':'Record your first run'}</p><p className="text-sm text-[var(--text-secondary)]">{tr?'StepStamp ile kaydettiğin antrenmanın gerçek mesafe, süre ve tempo bilgilerini fotoğrafına ekle. Apple Sağlık kayıtları bu paylaşım alanına aktarılmaz.':'Add real distance, time and pace from your StepStamp workout to a photo. Apple Health records are not exported here.'}</p><button type="button" className="w-full min-h-11 rounded-xl font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]" onClick={()=>{onClose();onStart();}}><Footprints size={17} className="inline mr-2"/>{tr?'GPS antrenmanı başlat':'Start a GPS workout'}</button></div>:
        <>
          <label className="text-sm font-semibold block">{tr?'StepStamp antrenmanı':'StepStamp workout'}
          <select className="w-full min-h-11 surface-subtle rounded-xl mt-1 px-3" value={id} onChange={e=>setId(e.target.value)}>
            {entries.map(w=><option key={w.id} value={w.id}>{translateWorkoutType(lang,w.type)} • {w.dateISO??w.dateDay} • {w.distanceM>0?(w.distanceM/1000).toLocaleString(locale,{maximumFractionDigits:2})+' km':(tr?'Mesafe yok':'No distance')}</option>)}
          </select></label>
          <RunStoryCard key={entry.id} distanceM={entry.distanceM} durationSec={entry.durationSec??entry.durationMin*60} activity={translateWorkoutType(lang,entry.type)} unitSystem={state.settings.unitSystem} locale={locale}/>
        </>}
      </section>
    </div>;
}
