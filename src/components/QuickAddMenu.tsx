import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  ClipboardCheck,
  Heart,
  MapPin,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Scale,
  Square,
  Target,
  Trash2,
  Trophy,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import {
  translateWorkoutType,
} from '../i18n';
import { QuickActionType, type WorkoutEntry } from '../types';
import { RunStoryCard } from './RunStoryCard';
import { RunRouteMap } from './RunRouteMap';
import { activeCalories, displayedPace, localDate, routeSample, type RoutePoint } from '../workout/metrics';

interface QuickAddMenuProps {
  open: boolean;
  onClose: () => void;
  onSelect: (action: QuickActionType) => void;
}

export const QuickAddMenu: React.FC<QuickAddMenuProps> = ({ open, onClose, onSelect }) => {
  const { t } = useApp();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const groups: {
    items: {
      id: Exclude<QuickActionType, null | 'editGoal'>;
      label: string;
      icon: React.ElementType;
      color: string;
    }[];
  }[] = [
    {
      items: [{ id: 'calories', label: t('qa.calories'), icon: Utensils, color: '#C98A4B' }],
    },
    {
      items: [
        { id: 'workout', label: t('qa.workout'), icon: Activity, color: '#14827B' },
        { id: 'sleep', label: t('qa.sleep'), icon: Moon, color: '#6A49BF' },
        { id: 'heartRate', label: t('qa.heartRate'), icon: Heart, color: '#D4726A' },
        { id: 'weight', label: t('qa.weight'), icon: Scale, color: '#1E6FA0' },
      ],
    },
    {
      items: [
        { id: 'weightPlan', label: t('qa.weightPlan'), icon: ClipboardCheck, color: '#14827B' },
      ],
    },
    {
      items: [
        {
          id: 'createChallenge',
          label: t('qa.createChallenge'),
          icon: Trophy,
          color: 'var(--text-primary)',
        },
        {
          id: 'inviteFriend',
          label: t('qa.inviteFriend'),
          icon: UserPlus,
          color: 'var(--text-primary)',
        },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-end sm:justify-center p-4 pb-24 sm:pb-4"
      onClick={onClose}
    >
      <div
        className="surface-card rounded-3xl w-full max-w-[290px] sm:max-w-sm shadow-2xl overflow-hidden divide-y divide-[var(--border-hairline)]"
        onClick={(e) => e.stopPropagation()}
      >
        {groups.map((grp, gi) => (
          <div key={gi} className="py-1.5">
            {grp.items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelect(item.id);
                  }}
                  className="w-full px-5 min-h-[48px] flex items-center gap-3.5 text-start hover:bg-[var(--bg-subtle)] transition-colors"
                >
                  <Icon className="w-4 h-4 shrink-0" style={{ color: item.color }} />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

interface ActionModalProps {
  action: QuickActionType;
  onClose: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ActionModal: React.FC<ActionModalProps> = ({ action, onClose }) => {
  const {
    state,
    lang,
    locale,
    t,
    formatNum,
    updateProfile,
    health, healthStatus, connectHealth, refreshHealth,
    addWorkout,
    removeWorkout,
    addCalorieEntry,
    removeCalorieEntry,
    activateWeightPlan,
    createChallenge,
    showToast,
  } = useApp();

  // Calories
  const [mealTitle, setMealTitle] = useState('');
  const [mealKcal, setMealKcal] = useState(0);

  // Workout
  const [workoutMode, setWorkoutMode] = useState<'live' | 'manual'>('live');
  const [workoutType, setWorkoutType] = useState<'Yürüyüş' | 'Koşu' | 'Doğa Yürüyüşü' | 'Bisiklet'>(
    'Yürüyüş'
  );
  const [workoutMin, setWorkoutMin] = useState(25);
  const [workoutDate, setWorkoutDate] = useState(() => localDate(new Date()));
  const [manualKm, setManualKm] = useState('');
  const [calorieKg, setCalorieKg] = useState('');
  const [liveRunning, setLiveRunning] = useState(false);
  const [liveSeconds, setLiveSeconds] = useState(0);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'active' | 'fallback' | 'searching'>('idle');
  const [route, setRoute] = useState<RoutePoint[]>([]);
  const [gpsDistanceM, setGpsDistanceM] = useState(0);
  const [selected, setSelected] = useState<WorkoutEntry | null>(null);
  const [story, setStory] = useState<WorkoutEntry | null>(null);
  const pointsRef = useRef<RoutePoint[]>([]);
  const metersRef = useRef(0);
  const segmentRef = useRef(0);
  const timeRef = useRef({ activeMs:0, startedAt:0, running:false });
  const finishLocked = useRef(false);
  const workoutOpen = useRef(false);
  workoutOpen.current = action === 'workout';
  const tr = lang === 'tr';
  const l = (turkish:string, english:string) => tr ? turkish : english;
  const todayHealth = health?.days.find(d => d.day === localDate(new Date()));
  const noData = l('Veri yok','No data');
  const metric = (value: number | null | undefined, unit: string, decimals = 0) =>
    value == null || !Number.isFinite(value) ? noData : formatNum(value, decimals) + ' ' + unit;
  const healthHeader = (
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 text-xs font-semibold"><Heart size={15} className="text-rose-500"/> Apple {l('Sağlık','Health')}</div>
      <button disabled={healthStatus==='loading'} type="button" onClick={() => void (healthStatus==='ready' ? refreshHealth() : connectHealth())} className="min-h-[44px] px-3 rounded-xl surface-card text-xs font-bold flex items-center gap-1 disabled:opacity-50"><RefreshCw size={14}/>{healthStatus==='loading' ? l('Okunuyor…','Reading…') : healthStatus==='ready' ? l('Yenile','Refresh') : l('Bağlan','Connect')}</button>
    </div>
  );
  const healthNote = <p role="status" className="text-xs text-[var(--text-muted)]">{healthStatus==='error' ? l('Okuma başarısız. Tekrar dene.','Read failed. Try again.') : healthStatus==='unavailable' ? l('Apple Sağlık bu cihazda kullanılamıyor.','Apple Health is unavailable on this device.') : l('Veri yoksa ölçüm kaydı veya okuma izni olmayabilir.','Missing measurements may mean no records or no read permission.')}</p>;
  const measurement = (label:string,value:string) => <div className="flex items-center justify-between gap-3 p-3 rounded-xl surface-card"><span className="text-sm text-[var(--text-secondary)]">{label}</span><strong className="font-mono-num text-sm text-end">{value}</strong></div>;


  // Weight Plan
  const [targetWeight, setTargetWeight] = useState(Math.max(55, state.profile.weightKg - 6));
  const [weeklyPace, setWeeklyPace] = useState(0.5);

  // Challenge / Friend / Goal
  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengeTarget, setChallengeTarget] = useState(10000);
  const [challengeType, setChallengeType] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [goalSteps, setGoalSteps] = useState(state.profile.dailyStepGoal);

  useEffect(() => {
    if (action !== 'workout' && timeRef.current.running) {
      const workout = timeRef.current;
      workout.activeMs += performance.now() - workout.startedAt;
      workout.running = false;
      segmentRef.current += 1;
      setLiveSeconds(Math.floor(workout.activeMs / 1000));
      setLiveRunning(false);
    }
    if (!action) return;
    setGoalSteps(state.profile.dailyStepGoal);
    setTargetWeight(
      state.weightPlan.active
        ? state.weightPlan.targetWeightKg
        : Math.max(45, state.profile.weightKg - 6)
    );
    setWeeklyPace(state.weightPlan.weeklyPaceKg);
    setChallengeTitle('');

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    action,
    onClose,
    state.profile.weightKg,
    state.profile.heightCm,
    state.profile.dailyStepGoal,
    state.weightPlan.active,
    state.weightPlan.targetWeightKg,
    state.weightPlan.weeklyPaceKg,
  ]);

  const elapsed = () => {
    const x=timeRef.current;
    return Math.floor((x.activeMs+(x.running?performance.now()-x.startedAt:0))/1000);
  };

  useEffect(() => {
    if (!liveRunning || action !== 'workout') return;
    const timer = window.setInterval(() => setLiveSeconds(elapsed()),250);
    let watchId: number | null = null;
    let cancelled=false;
    const startWall=Date.now();
    const onVisibility=()=>{if(document.hidden)segmentRef.current+=1;};
    document.addEventListener('visibilitychange',onVisibility);
    setGpsStatus('searching');
    if (window.isSecureContext && navigator.geolocation) {
      try {
        watchId=navigator.geolocation.watchPosition(pos=>{
          if(cancelled || document.hidden || !workoutOpen.current || !timeRef.current.running || pos.timestamp < startWall-1000) return;
          const previous=pointsRef.current.at(-1);
          const hit=routeSample(previous,{lat:pos.coords.latitude,lon:pos.coords.longitude,accuracy:pos.coords.accuracy,at:pos.timestamp,segment:segmentRef.current},workoutType);
          if(!hit || pointsRef.current.length>=6000)return;
          segmentRef.current=hit.point.segment;
          pointsRef.current=[...pointsRef.current,hit.point];
          metersRef.current+=hit.meters;
          setGpsStatus('active');
          setRoute(pointsRef.current);
          setGpsDistanceM(metersRef.current);
        },()=>{if(!cancelled){segmentRef.current+=1;setGpsStatus('fallback');}}, {enableHighAccuracy:true,maximumAge:0,timeout:15000});
      } catch { setGpsStatus('fallback'); }
    } else setGpsStatus('fallback');
    return ()=>{cancelled=true;window.clearInterval(timer);document.removeEventListener('visibilitychange',onVisibility);if(watchId!==null)navigator.geolocation.clearWatch(watchId);};
  },[liveRunning, action, workoutType]);

  const toggleRun = () => {
    const x=timeRef.current;
    if(x.running){x.activeMs+=performance.now()-x.startedAt;x.running=false;segmentRef.current+=1;setLiveSeconds(elapsed());}
    else {x.startedAt=performance.now(); x.running=true;setSelected(null);setStory(null);finishLocked.current=false;}
    setLiveRunning(x.running);
  };

  if (!action) return null;

  const titleMap: Record<Exclude<QuickActionType, null>, string> = {
    calories: t('qa.calories'),
    workout: t('qa.workout'),
    sleep: t('qa.sleep'),
    heartRate: t('qa.heartRate'),
    weight: t('qa.weight'),
    weightPlan: t('qa.weightPlan'),
    createChallenge: t('qa.createChallenge'),
    inviteFriend: t('qa.inviteFriend'),
    editGoal: t('qa.editGoal'),
  };

  const liveDistanceM = Math.round(gpsDistanceM);
  const liveKcal = activeCalories(workoutType,liveSeconds,liveDistanceM,Number(calorieKg));
  const unitM = state.settings.unitSystem === 'imperial' ? 1609.344 : 1000;
  const unit = unitM===1000?'km':tr?'mil':'mi';

  const handleFinishLiveWorkout = () => {
    const durationSec=elapsed();
    if(finishLocked.current || durationSec < 1)return;
    finishLocked.current=true;
    timeRef.current={activeMs:0,startedAt:0,running:false};
    setLiveRunning(false);
    const date=new Date();
    const distanceM=Math.round(metersRef.current);
    const energy=activeCalories(workoutType,durationSec,distanceM,Number(calorieKg));
    const workout:WorkoutEntry={id:'wk-'+(crypto.randomUUID?.()??Date.now().toString()),type:workoutType,dateDay:date.getDate(),dateISO:localDate(date),
      durationMin:Math.max(1,Math.round(durationSec/60)),durationSec,distanceM,
      distanceSource:pointsRef.current.length>=2?'gps':'none', route:pointsRef.current,
      calories:energy??0,caloriesEstimated:energy!==null,steps:0,timeLabel:date.toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})};
    addWorkout(workout);
    setSelected(workout);
    setStory(null);
    setLiveSeconds(0); setGpsStatus('idle'); setGpsDistanceM(0); setRoute([]);
    pointsRef.current=[]; metersRef.current=0; segmentRef.current=0;
    // Clear the gate only when a fresh run is explicitly started.
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog" aria-modal="true" aria-label={titleMap[action]}
        className="surface-card rounded-t-3xl sm:rounded-3xl max-w-md w-full p-4 sm:p-6 space-y-5 max-h-[calc(100dvh-env(safe-area-inset-top)-12px)] pb-[calc(1rem+env(safe-area-inset-bottom))] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xl font-bold">{titleMap[action]}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl surface-subtle flex items-center justify-center"
            aria-label={t('nav.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Calories from Apple Health; local food logs remain explicitly manual. */}
        {action === 'calories' && (
          <div className="space-y-4">
            <div className="rounded-2xl surface-subtle p-4 space-y-3">
              {healthHeader}
              {measurement(l('Bugünkü aktif enerji','Active energy today'),metric(todayHealth?.activeCalories,'kcal'))}
              {measurement(l('Bugünkü beslenme enerjisi','Dietary energy today'),metric(todayHealth?.dietaryCalories,'kcal'))}
              {healthNote}
            </div>
            <details className="rounded-2xl surface-subtle p-4">
              <summary className="cursor-pointer text-sm font-semibold">{l('Elle yemek kaydı ekle','Add a manual meal log')}</summary>
              <form className="space-y-3 mt-4" onSubmit={e=>{e.preventDefault();if(!mealTitle.trim() || !Number.isFinite(mealKcal) || mealKcal<=0)return;addCalorieEntry({title:mealTitle.trim(),kcal:mealKcal,time:new Date().toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})});setMealTitle('');setMealKcal(0);}}>
                <label className="block text-xs font-semibold">{t('qa.mealName')}<input required value={mealTitle} onChange={e=>setMealTitle(e.target.value)} className="mt-1 w-full p-3 rounded-xl surface-card text-base" /></label>
                <label className="block text-xs font-semibold">{t('qa.calorieAmount')} (kcal)<input required type="number" inputMode="decimal" min={1} max={10000} value={mealKcal || ''} onChange={e=>setMealKcal(Number(e.target.value))} className="mt-1 w-full p-3 rounded-xl surface-card text-base" /></label>
                <button type="submit" className="w-full min-h-[48px] rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold">{t('qa.addCalorieBtn')}</button>
              </form>
            </details>
            {state.calories.length > 0 && <div className="space-y-2"><h4 className="text-xs font-semibold">{l('Elle girilen kayıtlar (Sağlık verisi değil)','Manual records (not Apple Health data)')}</h4>{state.calories.map(entry=><div key={entry.id} className="flex gap-2 items-center rounded-xl surface-subtle p-3 text-sm"><span className="flex-1">{entry.title} · {entry.time}</span><b>{formatNum(entry.kcal)} kcal</b><button type="button" onClick={()=>removeCalorieEntry(entry.id)} aria-label={l('Sil','Delete')}><Trash2 size={16}/></button></div>)}</div>}
          </div>
        )}

        {/* 2. Workout */}
        {action === 'workout' && (
          <div className="space-y-4">
            <div className="rounded-2xl surface-subtle p-4 space-y-3">
              {healthHeader}
              <h4 className="text-sm font-bold">{l('Sağlık antrenman geçmişi','Health workout history')}</h4>
              {!health?.workouts.length ? <p className="text-sm text-[var(--text-muted)]">{noData}</p> : health.workouts.slice(0,10).map(w=>(
               <div key={w.id} className="rounded-xl surface-card p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2"><strong>{w.type === 'walking' ? l('Yürüyüş','Walking') : w.type === 'running' ? l('Koşu','Running') : w.type === 'cycling' ? l('Bisiklet','Cycling') : w.type === 'hiking' ? l('Doğa yürüyüşü','Hiking') : l('Diğer','Other')}</strong><span>{new Date(w.start).toLocaleDateString(locale)}</span></div>
                  <p>{metric(w.durationSec/60,l('dk','min'),1)} · {metric(w.distanceM==null ? null : w.distanceM/unitM,unit,2)} · {metric(w.calories,'kcal')}</p>
                </div>))}
              {healthNote}
            </div>
            <h4 className="text-sm font-bold">{l('StepStamp antrenmanı başlat','Start a StepStamp workout')}</h4>
            <div className="grid grid-cols-2 p-1 rounded-xl surface-subtle gap-1">
              <button
                type="button"
                onClick={() => setWorkoutMode('live')}
                className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                  workoutMode === 'live'
                    ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {t('qa.liveWorkout')}
              </button>
              <button
                type="button"
                disabled={liveRunning || timeRef.current.activeMs>0} onClick={() => setWorkoutMode('manual')}
                className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors ${
                  workoutMode === 'manual'
                    ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {t('qa.manualLog')}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['Yürüyüş', 'Koşu', 'Doğa Yürüyüşü', 'Bisiklet'] as const).map((wt) => (
                <button
                  key={wt}
                  type="button"
                  disabled={liveRunning || timeRef.current.activeMs>0} onClick={() => setWorkoutType(wt)}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold border transition-colors ${
                    workoutType === wt
                      ? 'border-transparent'
                      : 'surface-subtle border-[var(--border-hairline)]'
                  }`}
                  style={
                    workoutType === wt
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : undefined
                  }
                >
                  {translateWorkoutType(lang, wt)}
                </button>
              ))}
            </div>

            {workoutMode === 'live' ? (
              <div className="space-y-4">
                <div className="p-5 rounded-2xl surface-subtle text-center space-y-3">
                  <p className="text-xs text-[var(--text-muted)] flex items-center justify-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    <span>
                      {!liveRunning && timeRef.current.activeMs > 0 ? l('Antrenman duraklatıldı','Workout paused') : gpsStatus === 'active' ? l('GPS konumu alındı','GPS position acquired') : gpsStatus === 'fallback'
                        ? l('GPS yok; uydurma mesafe eklenmez','GPS unavailable; no invented distance')
                        : liveRunning ? l('GPS sinyali bekleniyor','Waiting for GPS') : t('qa.readyToStart')}
                    </span>
                  </p>
                  <p className="font-mono-num text-5xl font-bold tracking-tight">
                    {formatTimer(liveSeconds)}
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-hairline)]">
                    <div>
                      <p className="font-mono-num text-base font-bold">{displayedPace(liveDistanceM,liveSeconds,unitM)}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{l('Tempo','Pace')} /{unit}</p>
                    </div>
                    <div>
                      <p className="font-mono-num text-base font-bold">
                        {liveDistanceM ? (liveDistanceM/unitM).toLocaleString(locale,{maximumFractionDigits:2}) : '—'} {unit}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {t('ins.metricDistance')}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono-num text-base font-bold">{liveKcal===null?'—':liveKcal}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{l('Tahmini aktif kcal','Estimated active kcal')}</p>
                    </div>
                  </div>
                </div>

                {!!route.length && <RunRouteMap points={route} locale={locale} />}
                <p className="text-xs text-[var(--text-muted)]">{l('Web sürümünde rota için ekranı açık tut. Konum izin vermeden başkalarıyla paylaşılmaz.','Keep this screen open for route tracking in the web app. Your location is not shared automatically.')}</p>
                <label className="block text-xs font-semibold">{l('Kalori tahmini için kilo (kg, isteğe bağlı)','Weight for calorie estimate (kg, optional)')}
                  <input type="number" min={25} max={300} step="0.1" inputMode="decimal" value={calorieKg} onChange={e=>setCalorieKg(e.target.value)} className="mt-1 block w-full rounded-xl p-2 surface-subtle" />
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={toggleRun}
                    className="min-h-[48px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    {liveRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    <span>
                      {liveRunning
                        ? t('qa.pause')
                        : timeRef.current.activeMs > 0
                        ? t('qa.resume')
                        : t('qa.startBtn')}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={liveSeconds === 0}
                    onClick={handleFinishLiveWorkout}
                    className="min-h-[48px] rounded-xl surface-subtle border border-[var(--border-hairline)] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
                  >
                    <Square className="w-3.5 h-3.5" />
                    <span>{t('qa.finishSave')}</span>
                  </button>
                </div>
              </div>
            ) : (
              <form
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if(!workoutDate || workoutDate>localDate(new Date()))return;
                  const meters=Math.round(Number(manualKm)*unitM);
                  if(!Number.isFinite(meters)||meters<0||meters>300000)return;
                  const date=new Date(workoutDate+'T12:00:00');
                  const energy=activeCalories(workoutType,workoutMin*60,meters,Number(calorieKg));
                  const workout: WorkoutEntry = {id:'wk-'+(crypto.randomUUID?.()??Date.now().toString()),type:workoutType,dateDay:date.getDate(),dateISO:workoutDate,durationMin:workoutMin,
                    durationSec:workoutMin*60,distanceM:meters,distanceSource:meters?'manual':'none',
                    calories:energy??0,caloriesEstimated:energy!==null,steps:0,timeLabel:new Date().toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})};
                  addWorkout(workout);
                  setSelected(workout);
                  setStory(null);
                  setWorkoutMode('live');
                  setManualKm('');
                }}
              >
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-[var(--text-secondary)]">{t('qa.duration')}</span>
                    <span className="font-mono-num">
                      {workoutMin} {t('nav.minutes')}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={120}
                    step={5}
                    value={workoutMin}
                    onChange={(e) => setWorkoutMin(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </div>

                <label className="block text-xs font-semibold">{l('Antrenman tarihi','Workout date')}
                  <input required type="date" max={localDate(new Date())} value={workoutDate} onChange={e=>setWorkoutDate(e.target.value)} className="mt-1 block w-full rounded-xl p-2 surface-subtle" />
                </label>
                <label className="block text-xs font-semibold">{l('Mesafe (isteğe bağlı)','Distance (optional)')} ({unit})
                  <input type="number" min="0" max={300000/unitM} step="any" inputMode="decimal" value={manualKm} onChange={e=>setManualKm(e.target.value)} className="mt-1 block w-full rounded-xl p-2 surface-subtle" />
                </label>
                <label className="block text-xs font-semibold">{l('Kilo (kg, isteğe bağlı)','Weight (kg, optional)')}
                  <input type="number" min={25} max={300} step="0.1" inputMode="decimal" value={calorieKg} onChange={e=>setCalorieKg(e.target.value)} className="mt-1 block w-full rounded-xl p-2 surface-subtle" />
                </label>
                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {t('qa.saveWorkout')}
                </button>
              </form>
            )}

            {selected && <section className="rounded-2xl border p-3 space-y-2" aria-label={l('Antrenman özeti','Workout summary')}>
              <h4 className="font-bold">{l('Antrenman özeti','Workout summary')}</h4>
              <p className="text-sm">{formatTimer(selected.durationSec??selected.durationMin*60)} · {selected.distanceM?(selected.distanceM/unitM).toLocaleString(locale,{maximumFractionDigits:2})+' '+unit:l('Mesafe kaydedilmedi','No recorded distance')}{selected.caloriesEstimated?' · ≈'+selected.calories+' kcal':''}</p>
              {!!selected.route?.length && <RunRouteMap points={selected.route} locale={locale} />}
              <button type="button" onClick={()=>setStory(selected)} className="rounded-xl surface-subtle px-3 py-2 text-sm font-semibold"><Camera size={16} className="mr-2 inline"/>{l('Koşu fotoğrafı oluştur','Create workout photo')}</button>
            </section>}
            {story && <RunStoryCard distanceM={story.distanceM} durationSec={story.durationSec??story.durationMin*60} activity={translateWorkoutType(lang,story.type)} unitSystem={state.settings.unitSystem} locale={locale} onClose={()=>setStory(null)} />}
            {state.workouts.length > 0 && (
              <div className="border-t border-[var(--border-hairline)] pt-3 space-y-2">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  {t('qa.savedWorkouts')}
                </p>
                {state.workouts.slice(0, 4).map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 px-3 rounded-xl surface-subtle"
                  >
                    <span className="font-medium truncate">
                      {translateWorkoutType(lang, w.type)} · {w.dateISO ? new Date(w.dateISO+'T12:00:00').toLocaleDateString(locale) : w.dateDay+' '+t('home.decShort')} (
                      {w.durationMin} {t('nav.minShort')})
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button type="button" onClick={()=>{setSelected(w);setStory(null);}} className="p-1 font-bold" aria-label={l('Antrenmanı aç','Open workout')}><MapPin size={14}/></button>
                      <span className="font-mono-num font-bold">
                        {w.distanceM ? (w.distanceM/unitM).toLocaleString(locale,{maximumFractionDigits:2})+' '+unit : '—'}
                      </span>
                      <button
                        type="button"
                        aria-label={l('Antrenmanı sil','Delete workout')} onClick={() => {removeWorkout(w.id);if(selected?.id===w.id)setSelected(null);if(story?.id===w.id)setStory(null);}}
                        className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Sleep, heart rate and body measurements are read-only Health results. */}
        {action === 'sleep' && (
          <div className="rounded-2xl surface-subtle p-4 space-y-3">
            {healthHeader}
            {measurement(l('Bugünkü uyku','Sleep today'), metric(todayHealth?.sleepHours,l('saat','hours'),1))}
            {measurement(l('Uyku başlangıcı','Sleep start'),todayHealth?.sleepStart ? new Date(todayHealth.sleepStart).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'}) : noData)}
            {measurement(l('Uyanma','Wake time'),todayHealth?.sleepEnd ? new Date(todayHealth.sleepEnd).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'}) : noData)}
            {healthNote}
          </div>
        )}
        {action === 'heartRate' && (
          <div className="rounded-2xl surface-subtle p-4 space-y-3">
            {healthHeader}
            {measurement(l('Bugünkü ortalama','Average today'),metric(todayHealth?.avgBpm,'bpm'))}
            {measurement(l('Dinlenme nabzı','Resting heart rate'),metric(todayHealth?.restingBpm,'bpm'))}
            {measurement(l('En düşük','Minimum'),metric(todayHealth?.minBpm,'bpm'))}
            {measurement(l('En yüksek','Maximum'),metric(todayHealth?.maxBpm,'bpm'))}
            {healthNote}
          </div>
        )}
        {action === 'weight' && (
          <div className="space-y-4">
            <div className="rounded-2xl surface-subtle p-4 space-y-3">
              {healthHeader}
              {measurement(l('Son kilo ölçümü','Latest weight'),metric(health?.latestWeightKg,'kg',1))}
              {health?.latestWeightAt ? <p className="text-xs text-[var(--text-muted)]">{new Date(health.latestWeightAt).toLocaleString(locale)}</p> : null}
              {measurement(l('Son boy ölçümü','Latest height'),metric(health?.heightCm,'cm',1))}
              {healthNote}
            </div>
            <p className="text-xs text-[var(--text-muted)]">{l('Kendi hesaplamaların için profil ölçülerini ayarlardan değiştirebilirsin. Profil değerleri Sağlık ölçümü değildir.','You can edit your profile measurements in Settings for your own calculations. Profile values are not Health measurements.')}</p>
          </div>
        )}

        {/* 6. Weight Loss Plan */}
        {action === 'weightPlan' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              activateWeightPlan(targetWeight, weeklyPace);
              onClose();
            }}
          >
            <p className="text-sm text-[var(--text-secondary)]">{t('qa.weightPlanDesc')}</p>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>{t('qa.targetWeight')}</span>
                <span className="font-mono-num">{targetWeight} kg</span>
              </div>
              <input
                type="range"
                min={45}
                max={Math.max(50, state.profile.weightKg - 1)}
                value={targetWeight}
                onChange={(e) => setTargetWeight(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[0.25, 0.5, 0.75].map((pace) => (
                <button
                  key={pace}
                  type="button"
                  onClick={() => setWeeklyPace(pace)}
                  className={`min-h-[46px] rounded-xl text-xs font-mono-num font-semibold border ${
                    weeklyPace === pace
                      ? 'border-transparent'
                      : 'surface-subtle border-[var(--border-hairline)]'
                  }`}
                  style={
                    weeklyPace === pace
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : undefined
                  }
                >
                  -{formatNum(pace, 2)} kg/{t('nav.weekShort').toLowerCase()}
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              {t('qa.startPlan')}
            </button>
          </form>
        )}

        {/* 7. Create Challenge */}
        {action === 'createChallenge' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              createChallenge(
                challengeTitle || `${formatNum(challengeTarget)} ${t('nav.stepUnit')}`,
                challengeTarget,
                challengeType
              );
              onClose();
            }}
          >
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'daily', label: t('nav.daily') },
                  { id: 'weekly', label: t('nav.weekly') },
                  { id: 'monthly', label: t('nav.monthly') },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setChallengeType(item.id);
                    if (item.id !== 'monthly' && challengeTarget > 30000) {
                      setChallengeTarget(10000);
                    }
                  }}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                    challengeType === item.id
                      ? 'border-transparent'
                      : 'surface-subtle border-[var(--border-hairline)]'
                  }`}
                  style={
                    challengeType === item.id
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : undefined
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">
                {t('qa.challengeTitle')}
              </label>
              <input
                type="text"
                value={challengeTitle}
                onChange={(e) => setChallengeTitle(e.target.value)}
                placeholder={t('qa.challengePlaceholder')}
                className="w-full min-h-[46px] px-3.5 rounded-xl surface-subtle border border-[var(--border-hairline)] text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>{t('qa.stepTarget')}</span>
                <span className="font-mono-num">
                  {formatNum(challengeTarget)} {t('nav.stepUnit')}
                </span>
              </div>
              <input
                type="range"
                min={2000}
                max={challengeType === 'monthly' ? 400000 : 30000}
                step={1000}
                value={challengeTarget}
                onChange={(e) => setChallengeTarget(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              {t('exp.startChallenge')}
            </button>
          </form>
        )}

        {/* 8. Invite Friend */}


        {/* 9. Edit Daily Goal */}
        {action === 'editGoal' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              updateProfile({ dailyStepGoal: goalSteps });
              showToast(`${t('qa.dailyGoal')}: ${formatNum(goalSteps)} ${t('nav.stepUnit')}`);
              onClose();
            }}
          >
            <div className="text-center py-2">
              <div className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] mb-1">
                <Target className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span>{t('qa.dailyGoal')}</span>
              </div>
              <p className="font-mono-num text-4xl font-bold">{formatNum(goalSteps)}</p>
            </div>
            <input
              type="range"
              min={1000}
              max={25000}
              step={500}
              value={goalSteps}
              onChange={(e) => setGoalSteps(Number(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
            <div className="grid grid-cols-4 gap-2">
              {[3000, 6000, 8000, 10000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setGoalSteps(v)}
                  className={`min-h-[40px] rounded-xl text-xs font-mono-num font-semibold border ${
                    goalSteps === v
                      ? 'border-transparent'
                      : 'surface-subtle border-[var(--border-hairline)]'
                  }`}
                  style={
                    goalSteps === v
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : undefined
                  }
                >
                  {formatNum(v)}
                </button>
              ))}
            </div>
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              {t('qa.saveGoal')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
