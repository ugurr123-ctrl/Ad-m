import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Bluetooth,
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
import { computeBmi, useApp } from '../store/AppContext';
import {
  translateHrContext,
  translateSleepQuality,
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

const MEAL_PRESETS = [
  { title: 'Breakfast / Kahvaltı', kcal: 380 },
  { title: 'Espresso / Kahve', kcal: 15 },
  { title: 'Salad Bowl', kcal: 420 },
  { title: 'Dinner / Akşam', kcal: 610 },
];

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
    syncFromHealthApp,
    addWorkout,
    removeWorkout,
    addCalorieEntry,
    removeCalorieEntry,
    addHeartRateEntry,
    removeHeartRateEntry,
    addSleepEntry,
    removeSleepEntry,
    activateWeightPlan,
    createChallenge,
    addFriend,
    showToast,
  } = useApp();

  const getBmiCategory = (bmi: number): string => {
    if (bmi < 18.5) return t('qa.bmiUnder');
    if (bmi < 25) return t('qa.bmiNormal');
    if (bmi < 30) return t('qa.bmiOver');
    return t('qa.bmiHigh');
  };

  const getHrZone = (val: number): string => {
    if (val < 60) return t('qa.hrAthletic');
    if (val <= 95) return t('qa.hrNormal');
    if (val <= 130) return t('qa.hrLight');
    return t('qa.hrCardio');
  };

  // Calories
  const [mealTitle, setMealTitle] = useState('Lunch');
  const [mealKcal, setMealKcal] = useState(520);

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

  // Sleep
  const [sleepHours, setSleepHours] = useState(7.5);
  const [sleepQuality, setSleepQuality] = useState<'Mükemmel' | 'İyi' | 'Orta'>('İyi');
  const [bedtime, setBedtime] = useState('23:30');
  const [wakeTime, setWakeTime] = useState('07:00');

  // Heart rate
  const [bpm, setBpm] = useState(state.heartRates[0]?.bpm ?? 72);
  const [hrContext, setHrContext] = useState<'Dinlenme' | 'Yürüyüş' | 'Antrenman'>('Dinlenme');
  const tapTimesRef = useRef<number[]>([]);
  const [tapCount, setTapCount] = useState(0);
  const [btConnecting, setBtConnecting] = useState(false);
  const [btDeviceName, setBtDeviceName] = useState<string | null>(null);
  const btDeviceRef = useRef<{ gatt?: { connected?: boolean; disconnect?: () => void } } | null>(
    null
  );

  // Weight
  const [weightKg, setWeightKg] = useState(state.profile.weightKg);
  const [heightCm, setHeightCm] = useState(state.profile.heightCm);

  // Weight Plan
  const [targetWeight, setTargetWeight] = useState(Math.max(55, state.profile.weightKg - 6));
  const [weeklyPace, setWeeklyPace] = useState(0.5);

  // Challenge / Friend / Goal
  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengeTarget, setChallengeTarget] = useState(10000);
  const [challengeType, setChallengeType] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [friendName, setFriendName] = useState('');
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
    setWeightKg(state.profile.weightKg);
    setHeightCm(state.profile.heightCm);
    setGoalSteps(state.profile.dailyStepGoal);
    setTargetWeight(
      state.weightPlan.active
        ? state.weightPlan.targetWeightKg
        : Math.max(45, state.profile.weightKg - 6)
    );
    setWeeklyPace(state.weightPlan.weeklyPaceKg);
    setChallengeTitle('');
    setFriendName('');
    tapTimesRef.current = [];
    setTapCount(0);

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

  const syncSleepDuration = (nextBed: string, nextWake: string) => {
    const [bh, bm] = nextBed.split(':').map(Number);
    const [wh, wm] = nextWake.split(':').map(Number);
    if (Number.isNaN(bh) || Number.isNaN(wh)) return;
    let diffMin = wh * 60 + wm - (bh * 60 + bm);
    if (diffMin <= 0) diffMin += 24 * 60;
    const hrs = Math.round((diffMin / 60) * 2) / 2;
    setSleepHours(Math.min(12, Math.max(3, hrs)));
  };

  const handlePulseTap = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((x) => now - x < 4000);
    recent.push(now);
    tapTimesRef.current = recent.slice(-6);
    setTapCount(tapTimesRef.current.length);
    if (navigator.vibrate) {
      navigator.vibrate(15);
    }
    if (tapTimesRef.current.length >= 2) {
      const diffs: number[] = [];
      for (let i = 1; i < tapTimesRef.current.length; i++) {
        diffs.push(tapTimesRef.current[i] - tapTimesRef.current[i - 1]);
      }
      const avgMs = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      const computed = Math.min(185, Math.max(45, Math.round(60000 / avgMs)));
      setBpm(computed);
    }
  };

  useEffect(() => {
    if (action !== 'heartRate' && btDeviceRef.current?.gatt?.connected) {
      btDeviceRef.current.gatt.disconnect?.();
      btDeviceRef.current = null;
      setBtDeviceName(null);
    }
    return () => {
      if (btDeviceRef.current?.gatt?.connected) {
        btDeviceRef.current.gatt.disconnect?.();
        btDeviceRef.current = null;
      }
    };
  }, [action]);

  const handleConnectBluetoothHr = async () => {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: { filters: { services: string[] }[] }) => Promise<{
          name?: string;
          gatt?: {
            connected?: boolean;
            connect: () => Promise<{
              getPrimaryService: (service: string) => Promise<{
                getCharacteristic: (char: string) => Promise<{
                  startNotifications: () => Promise<void>;
                  addEventListener: (
                    type: string,
                    listener: (ev: { target?: { value?: DataView } }) => void
                  ) => void;
                }>;
              }>;
            }>;
            disconnect?: () => void;
          };
        }>;
      };
    };

    if (!nav.bluetooth) {
      showToast(`${t('qa.btSensor')} — ${t('qa.pullHealthShort')}`);
      return;
    }

    setBtConnecting(true);
    try {
      const device = await nav.bluetooth.requestDevice({
        filters: [{ services: ['heart_rate'] }],
      });
      btDeviceRef.current = device;
      const server = await device.gatt?.connect();
      if (!server) throw new Error('GATT');
      const service = await server.getPrimaryService('heart_rate');
      const characteristic = await service.getCharacteristic('heart_rate_measurement');
      let savedFirst = false;

      characteristic.addEventListener('characteristicvaluechanged', (ev) => {
        const value = ev.target?.value;
        if (!value) return;
        const flags = value.getUint8(0);
        const is16Bit = (flags & 0x01) !== 0;
        const reading = is16Bit ? value.getUint16(1, true) : value.getUint8(1);
        if (reading >= 35 && reading <= 220) {
          setBpm(reading);
          if (!savedFirst) {
            savedFirst = true;
            addHeartRateEntry({
              bpm: reading,
              context: hrContext,
              time: new Date().toLocaleTimeString(locale, {
                hour: '2-digit',
                minute: '2-digit',
              }),
              source: 'bluetooth',
            });
          }
        }
      });

      await characteristic.startNotifications();
      const label = device.name || t('qa.btSensor');
      setBtDeviceName(label);
      showToast(`${label} · ${t('set.connected')}`);
    } catch {
      showToast(t('nav.cancel'));
    } finally {
      setBtConnecting(false);
    }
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
        className="surface-card rounded-t-3xl sm:rounded-3xl max-w-md w-full p-4 sm:p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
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

        {/* 1. Calories */}
        {action === 'calories' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {MEAL_PRESETS.map((p) => (
                <button
                  key={p.title}
                  type="button"
                  onClick={() => {
                    setMealTitle(p.title);
                    setMealKcal(p.kcal);
                  }}
                  className="p-2.5 rounded-xl surface-subtle border border-[var(--border-hairline)] hover:border-[var(--accent)] text-start transition-colors"
                >
                  <p className="text-xs font-semibold truncate">{p.title}</p>
                  <p className="text-[11px] font-mono-num text-[var(--text-muted)]">{p.kcal} kcal</p>
                </button>
              ))}
            </div>

            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                addCalorieEntry({
                  title: mealTitle.trim() || t('qa.mealName'),
                  kcal: mealKcal,
                  time: new Date().toLocaleTimeString(locale, {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                });
              }}
            >
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  {t('qa.mealName')}
                </label>
                <input
                  type="text"
                  value={mealTitle}
                  onChange={(e) => setMealTitle(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl surface-subtle border border-[var(--border-hairline)] text-sm"
                />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-[var(--text-secondary)]">{t('qa.calorieAmount')}</span>
                  <span className="font-mono-num">{formatNum(mealKcal)} kcal</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={1500}
                  step={5}
                  value={mealKcal}
                  onChange={(e) => setMealKcal(Number(e.target.value))}
                  className="w-full accent-[var(--accent)]"
                />
                <p className="text-xs text-[var(--text-muted)]">
                  {t('qa.stepsToBurn', { steps: formatNum(Math.round(mealKcal / 0.045)) })}
                </p>
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                {t('qa.addCalorieBtn')}
              </button>
            </form>

            {state.calories.length > 0 && (
              <div className="border-t border-[var(--border-hairline)] pt-3 space-y-2">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  {t('qa.todaysMeals', {
                    kcal: formatNum(state.calories.reduce((a, b) => a + b.kcal, 0)),
                  })}
                </p>
                {state.calories.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 px-3 rounded-xl surface-subtle"
                  >
                    <span className="font-medium truncate">
                      {entry.title} · <span className="text-[var(--text-muted)]">{entry.time}</span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num font-bold">{formatNum(entry.kcal)} kcal</span>
                      <button
                        type="button"
                        onClick={() => removeCalorieEntry(entry.id)}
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

        {/* 2. Workout */}
        {action === 'workout' && (
          <div className="space-y-4">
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

        {/* 3. Sleep */}
        {action === 'sleep' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => syncFromHealthApp({ enableCorePermissions: true })}
              className="w-full min-h-[44px] rounded-xl px-3.5 border border-[var(--border-hairline)] surface-subtle hover:border-[var(--accent)] flex items-center justify-between gap-2 text-xs font-semibold transition-colors"
            >
              <span className="flex items-center gap-2 text-[var(--text-primary)]">
                <RefreshCw className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>{t('qa.pullSleepBtn')}</span>
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {state.healthSync.lastSyncedAt === 'Şimdi'
                  ? t('nav.now')
                  : state.healthSync.lastSyncedAt}
              </span>
            </button>

            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                addSleepEntry({
                  hours: sleepHours,
                  quality: sleepQuality,
                  bedtime,
                  wakeTime,
                  dateLabel: `5 ${t('home.decShort')} 2026`,
                  source: 'manual',
                });
              }}
            >
              <div className="text-center py-1">
                <span className="font-mono-num text-4xl font-bold">{formatNum(sleepHours, 1)}</span>
                <span className="text-sm text-[var(--text-secondary)] ms-1.5">
                  {t('nav.hours')}
                </span>
              </div>
              <input
                type="range"
                min={3}
                max={12}
                step={0.5}
                value={sleepHours}
                onChange={(e) => setSleepHours(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)]">{t('qa.bedtime')}</label>
                  <input
                    type="time"
                    value={bedtime}
                    onChange={(e) => {
                      setBedtime(e.target.value);
                      syncSleepDuration(e.target.value, wakeTime);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl surface-subtle border border-[var(--border-hairline)] text-sm font-mono-num"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[var(--text-muted)]">{t('qa.wakeTime')}</label>
                  <input
                    type="time"
                    value={wakeTime}
                    onChange={(e) => {
                      setWakeTime(e.target.value);
                      syncSleepDuration(bedtime, e.target.value);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl surface-subtle border border-[var(--border-hairline)] text-sm font-mono-num"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['Mükemmel', 'İyi', 'Orta'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setSleepQuality(q)}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                      sleepQuality === q
                        ? 'border-transparent'
                        : 'surface-subtle border-[var(--border-hairline)]'
                    }`}
                    style={
                      sleepQuality === q
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : undefined
                    }
                  >
                    {translateSleepQuality(lang, q)}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                {t('qa.saveSleep')}
              </button>
            </form>

            {state.sleepLogs.length > 0 && (
              <div className="border-t border-[var(--border-hairline)] pt-3 space-y-2">
                <p className="text-xs font-semibold text-[var(--text-muted)]">
                  {t('qa.recentSleep')}
                </p>
                {state.sleepLogs.slice(0, 4).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 px-3 rounded-xl surface-subtle"
                  >
                    <span className="truncate">
                      {s.bedtime} – {s.wakeTime} · {translateSleepQuality(lang, s.quality)}
                      <span className="text-[var(--text-muted)]">
                        {' '}
                        · {s.source === 'health' ? t('qa.sourceHealth') : t('qa.sourceManual')}
                      </span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num font-bold">
                        {formatNum(s.hours, 1)} {t('nav.hourShort')}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSleepEntry(s.id)}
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

        {/* 4. Heart Rate */}
        {action === 'heartRate' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => syncFromHealthApp({ enableCorePermissions: true })}
                className="min-h-[42px] px-3 rounded-xl surface-subtle border border-[var(--border-hairline)] hover:border-[var(--accent)] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{t('qa.pullHealthShort')}</span>
              </button>
              <button
                type="button"
                disabled={btConnecting}
                onClick={handleConnectBluetoothHr}
                className="min-h-[42px] px-3 rounded-xl surface-subtle border border-[var(--border-hairline)] hover:border-[var(--accent)] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Bluetooth className="w-3.5 h-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                <span className="truncate">
                  {btConnecting ? t('qa.connecting') : btDeviceName ? btDeviceName : t('qa.btSensor')}
                </span>
              </button>
            </div>

            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                addHeartRateEntry({
                  bpm,
                  context: hrContext,
                  time: new Date().toLocaleTimeString(locale, {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                  source: btDeviceName ? 'bluetooth' : 'manual',
                });
              }}
            >
              <div className="text-center py-1 space-y-1">
                <div>
                  <span className="font-mono-num text-4xl font-bold text-rose-600 dark:text-rose-400">
                    {bpm}
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] ms-1.5">bpm</span>
                </div>
                <p className="text-xs text-[var(--text-muted)]">{getHrZone(bpm)}</p>
              </div>

              <button
                type="button"
                onClick={handlePulseTap}
                className="w-full min-h-[54px] rounded-2xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/15 active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 text-sm font-semibold text-rose-700 dark:text-rose-300"
              >
                <Heart className="w-4 h-4 fill-current" />
                <span>
                  {tapCount < 2
                    ? t('qa.tapPulse')
                    : t('qa.measuringPulse', { count: tapCount, bpm })}
                </span>
              </button>

              <input
                type="range"
                min={45}
                max={185}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-full accent-rose-600"
              />
              <div className="grid grid-cols-3 gap-2">
                {(['Dinlenme', 'Yürüyüş', 'Antrenman'] as const).map((ctx) => (
                  <button
                    key={ctx}
                    type="button"
                    onClick={() => setHrContext(ctx)}
                    className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                      hrContext === ctx
                        ? 'border-transparent'
                        : 'surface-subtle border-[var(--border-hairline)]'
                    }`}
                    style={
                      hrContext === ctx
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : undefined
                    }
                  >
                    {translateHrContext(lang, ctx)}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                {t('qa.saveHr')}
              </button>
            </form>

            {state.heartRates.length > 0 && (
              <div className="border-t border-[var(--border-hairline)] pt-3 space-y-2">
                <p className="text-xs font-semibold text-[var(--text-muted)]">{t('qa.recentHr')}</p>
                {state.heartRates.slice(0, 4).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 px-3 rounded-xl surface-subtle"
                  >
                    <span className="truncate">
                      {translateHrContext(lang, h.context)} ·{' '}
                      <span className="text-[var(--text-muted)]">{h.time}</span>
                      <span className="text-[var(--text-muted)]">
                        {' '}
                        ·{' '}
                        {h.source === 'health'
                          ? t('qa.sourceHealth')
                          : h.source === 'bluetooth'
                          ? 'Bluetooth'
                          : t('qa.sourceManual')}
                      </span>
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400">
                        {h.bpm} bpm
                      </span>
                      <button
                        type="button"
                        onClick={() => removeHeartRateEntry(h.id)}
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

        {/* 5. Weight */}
        {action === 'weight' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              updateProfile({ weightKg, heightCm });
              showToast(
                `${t('home.weight')}: ${weightKg} kg (${t('nav.bmi')} ${formatNum(
                  computeBmi(weightKg, heightCm),
                  1
                )})`
              );
              onClose();
            }}
          >
            <div className="p-4 rounded-2xl surface-subtle flex items-center justify-between">
              <div>
                <p className="text-xs text-[var(--text-muted)]">{t('qa.currentBmi')}</p>
                <p className="font-mono-num text-2xl font-bold">
                  {formatNum(computeBmi(weightKg, heightCm), 1)}
                </p>
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {getBmiCategory(computeBmi(weightKg, heightCm))}
                </p>
              </div>
              <div className="text-end">
                <p className="text-xs text-[var(--text-muted)]">{t('qa.measurements')}</p>
                <p className="font-mono-num text-sm font-semibold">
                  {weightKg} kg · {heightCm} cm
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>{t('home.weight')} (kg)</span>
                <span className="font-mono-num">{weightKg} kg</span>
              </div>
              <input
                type="range"
                min={40}
                max={160}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span>{t('ob.height')} (cm)</span>
                <span className="font-mono-num">{heightCm} cm</span>
              </div>
              <input
                type="range"
                min={135}
                max={215}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              {t('qa.saveMeasurements')}
            </button>
          </form>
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
        {action === 'inviteFriend' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!friendName.trim()) return;
              addFriend(friendName);
              onClose();
            }}
          >
            <p className="text-sm text-[var(--text-secondary)]">{t('qa.inviteDesc')}</p>
            <input
              type="text"
              required
              value={friendName}
              onChange={(e) => setFriendName(e.target.value)}
              placeholder={t('qa.invitePlaceholder')}
              className="w-full min-h-[46px] px-3.5 rounded-xl surface-subtle border border-[var(--border-hairline)] text-sm"
              autoFocus
            />
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              {t('qa.sendInvite')}
            </button>
          </form>
        )}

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
