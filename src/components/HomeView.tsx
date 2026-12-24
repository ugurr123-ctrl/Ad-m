import { healthDay, healthTotal, measuredSteps, stepTotal } from '../native/healthPresentation';
import { motionCopy } from '../native/motionCopy';
import { dayKeys } from '../native/deviceSteps';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Award,
  ChevronRight,
  Camera,
  Flame,
  Footprints,
  Heart,
  Layers,
  MapPin,
  Moon,
  Play,
  Plus,
  RefreshCw,
  Scale,
  Share2,
  Target,
  TrendingUp,
  Users,
  Utensils,
} from 'lucide-react';
import {
  computeBmi,
  computeDerivedMetrics,
  formatWeight,
  useApp,
} from '../store/AppContext';
import {
  translateHrContext,
  translateSleepQuality,
  translateWorkoutType,
} from '../i18n';
import { MainTab, PeriodTab, QuickActionType } from '../types';
import { localDate } from '../workout/metrics';
import { LanguageSwitcher } from './LanguageSwitcher';
import { StepDial } from './StepDial';
import { RunStoryStudio } from './RunStoryStudio';

import { weeklyStepsStorage } from '../friends/share';

interface HomeViewProps {
  onOpenSettings: () => void;
  onOpenShare: () => void;
  onOpenAction: (action: QuickActionType) => void;
  onNavigateTab: (tab: MainTab, subTab?: 'insights' | 'awards') => void;
}

const ROUTE_STORAGE = weeklyStepsStorage;
type RouteData = { target: number; steps: Record<string, number> };

function routeDateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function routeDateIsValid(key: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const value = new Date(key + 'T12:00:00');
  return Number.isFinite(value.getTime()) && routeDateKey(value) === key;
}

function routeStepsAreValid(steps: unknown): steps is number {
  return typeof steps === 'number' && Number.isInteger(steps) && steps >= 0 && steps <= 100000;
}

function readRoute(): RouteData {
  try {
    const raw = JSON.parse(window.localStorage.getItem(ROUTE_STORAGE) ?? 'null');
    const target = Number.isInteger(raw?.target) && raw.target >= 1 && raw.target <= 7 ? raw.target : 4;
    const history = raw?.steps && typeof raw.steps === 'object' ? raw.steps : {};
    const steps = Object.fromEntries(
      Object.entries(history).filter(([key, count]) => routeDateIsValid(key) && routeStepsAreValid(count))
    ) as Record<string, number>;
    return { target, steps };
  } catch {
    return { target: 4, steps: {} };
  }
}

function WeeklyRoute({ stepGoal, monday }: { stepGoal: number; monday: boolean }) {
  const { locale, t, health, deviceSteps, lang } = useApp();
  const [route, setRoute] = useState<RouteData>(readRoute);
  const [notice, setNotice] = useState('');
  const [todayKey, setTodayKey] = useState(() => routeDateKey(new Date()));

  const routeDayNames = [
    t('day.sun'),
    t('day.mon'),
    t('day.tue'),
    t('day.wed'),
    t('day.thu'),
    t('day.fri'),
    t('day.sat'),
  ];
  const routeDayShort = [
    t('day.sunShort'),
    t('day.monShort'),
    t('day.tueShort'),
    t('day.wedShort'),
    t('day.thuShort'),
    t('day.friShort'),
    t('day.satShort'),
  ];

  useEffect(() => {
    const refresh = () => setTodayKey(routeDateKey(new Date()));
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  const store = (next: RouteData) => {
    setRoute(next);
    try {
      window.localStorage.setItem(ROUTE_STORAGE, JSON.stringify(next));
      return true;
    } catch {
      setNotice(t('home.routeReadError'));
      return false;
    }
  };

  const today = new Date(todayKey + 'T12:00:00');
  const offset = (today.getDay() + (monday ? 6 : 0)) % 7;
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - offset + i);
    const key = routeDateKey(date);
    const count = key <= todayKey ? (measuredSteps(health, deviceSteps.enabled && deviceSteps.status === 'authorized' && !deviceSteps.refreshing ? deviceSteps.readings : [], key)?.steps ?? route.steps[key]) : undefined;
    return { key, date, count, reached: typeof count === 'number' && count >= stepGoal };
  });
  const achieved = week.filter((day) => day.reached).length;
  const hasData = week.some((day) => typeof day.count === 'number');
  const numberReached = Math.min(achieved, route.target);
  const completed = achieved >= route.target;
  const dateLabel = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });

  return (
    <div
      aria-label={t('home.weeklyRoute')}
      className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)]/60 px-3.5 py-3.5 sm:px-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-display text-sm font-bold">
            <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <span>{t('home.weeklyRoute')}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {dateLabel.format(week[0].date)} – {dateLabel.format(week[6].date)}
          </p>
        </div>
        <select
          aria-label={t('home.weeklyWalkGoal')}
          value={route.target}
          onChange={(e) => {
            setNotice('');
            store({ ...route, target: Number(e.currentTarget.value) });
          }}
          className="surface-card rounded-lg min-h-[36px] px-2 text-xs font-semibold text-[var(--text-primary)]"
        >
          {Array.from({ length: 7 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {i + 1} {t('nav.days')}
            </option>
          ))}
        </select>
      </div>
      <ol aria-label={t('home.weeklyRoute')} className="grid grid-cols-7 gap-1">
        {week.map((day) => (
          <li
            key={day.key}
            className="min-w-0 flex flex-col items-center gap-1"
            aria-label={routeDayNames[day.date.getDay()]}
          >
            <span
              aria-hidden="true"
              className="grid w-7 h-7 place-items-center rounded-full border font-mono-num text-xs"
              style={{
                backgroundColor: day.reached ? 'var(--accent)' : 'var(--bg-surface-solid)',
                color: day.reached ? 'var(--accent-contrast)' : 'var(--text-muted)',
                borderColor: day.key === todayKey ? 'var(--accent)' : 'var(--border-hairline)',
              }}
            >
              {day.reached ? '✓' : '·'}
            </span>
            <span aria-hidden="true" className="text-[10px] font-semibold text-[var(--text-muted)]">
              {routeDayShort[day.date.getDay()]}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-2.5">
        <div
          role="progressbar"
          aria-label={t('home.weeklyRoute')}
          aria-valuemin={0}
          aria-valuemax={route.target}
          aria-valuenow={numberReached}
          className="h-1.5 bg-[var(--border-hairline)] rounded-full flex-1 overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-[var(--accent)]"
            style={{ width: (numberReached / route.target) * 100 + '%' }}
          />
        </div>
        <span className="font-mono-num text-xs font-bold shrink-0">
          {achieved}/{route.target} {t('nav.days')}
        </span>
      </div>
      <p aria-live="polite" className="text-[11px] leading-relaxed text-[var(--text-muted)]">
        {completed
          ? t('home.routeCompleted')
          : hasData
          ? t('home.routeHasData')
          : (lang==='tr'?'Veri yok. Apple Sağlık’a veya iPhone adım sensörüne bağlan.':'No data. Connect Apple Health or the iPhone step sensor.')}
      </p>
      {notice && (
        <p role="status" className="text-xs leading-relaxed text-[var(--text-secondary)]">
          {notice}
        </p>
      )}
    </div>
  );
}

export const HomeView: React.FC<HomeViewProps> = ({
  onOpenSettings,
  onOpenShare,
  onOpenAction,
  onNavigateTab,
}) => {
  const {
    state, premium,
    lang,
    locale,
    t,
    formatNum,
    deviceSteps, health, healthStatus, healthOptIn, connectHealth, refreshHealth,
    completeWeightPlanSession,
    syncFromHealthApp,
    enableHealthMetricAndSync,
  } = useApp();
  const [storyOpen,setStoryOpen]=useState(false);
  const [period, setPeriod] = useState<PeriodTab>('G');
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(6);
  const currentDate=new Date();
  const year=currentDate.getFullYear(), month=currentDate.getMonth();
  const monthLabel=currentDate.toLocaleDateString(locale,{month:'long',year:'numeric'});
  const [selectedCalDay, setSelectedCalDay] = useState(() => currentDate.getDate());
  const matchWorkoutDay=(workout:{dateISO?:string;dateDay:number},day:number)=>
    (workout.dateISO??`2026-12-${String(workout.dateDay).padStart(2,'0')}`)===localDate(new Date(year,month,day));

  const { profile, settings } = state;

  const weekDays = settings.weekStartsMonday
    ? [
        t('day.monShort'),
        t('day.tueShort'),
        t('day.wedShort'),
        t('day.thuShort'),
        t('day.friShort'),
        t('day.satShort'),
        t('day.sunShort'),
      ]
    : [
        t('day.sunShort'),
        t('day.monShort'),
        t('day.tueShort'),
        t('day.wedShort'),
        t('day.thuShort'),
        t('day.friShort'),
        t('day.satShort'),
      ];

  const weekDayNames = settings.weekStartsMonday
    ? [
        t('day.mon'),
        t('day.tue'),
        t('day.wed'),
        t('day.thu'),
        t('day.fri'),
        t('day.sat'),
        t('nav.today'),
      ]
    : [
        t('day.sun'),
        t('day.mon'),
        t('day.tue'),
        t('day.wed'),
        t('day.thu'),
        t('day.fri'),
        t('nav.today'),
      ];

  const tr = lang === 'tr';
  const noData = tr ? 'Veri yok' : 'No data';
  const dates = dayKeys(period === 'G' ? 1 : period === 'H' ? 7 : 30);
  const motionRows = deviceSteps.enabled && deviceSteps.status === 'authorized' && !deviceSteps.refreshing ? deviceSteps.readings : [];
  const stepSummary = stepTotal(health, motionRows, dates);
  const periodSteps = stepSummary.value ?? 0;
  const missingNative = stepSummary.value === null;
  const nativeTotal = stepSummary.value;
  const motionText = motionCopy(lang);
  const today = healthDay(health, localDate(currentDate));
  const distance = healthTotal(health, dates, 'distanceM').value;
  const energy = healthTotal(health, dates, 'activeCalories').value;
  const exercise = healthTotal(health, dates, 'exerciseMinutes').value;
  const flights = healthTotal(health, dates, 'flights').value;
  const unit = settings.unitSystem === 'imperial' ? 'mi' : 'km';
  const val = (v:number|null|undefined, decimals=0) => v == null ? noData : formatNum(v,decimals);
  const healthWorkouts = health?.workouts.filter(w => localDate(new Date(w.start)).startsWith(`${year}-${String(month+1).padStart(2,'0')}`)) ?? [];
  const healthWorkoutDay = (w: typeof healthWorkouts[number], day: number) => localDate(new Date(w.start)) === localDate(new Date(year,month,day));
  const workoutTypeLabel = (type: string) => translateWorkoutType(lang, ({walking:'Yürüyüş',running:'Koşu',hiking:'Doğa Yürüyüşü',cycling:'Bisiklet'} as Record<string,string>)[type] ?? (tr?'Diğer':'Other'));

  const periodGoal = useMemo(() => {
    if (period === 'G') return profile.dailyStepGoal;
    if (period === 'H') return profile.dailyStepGoal * 7;
    return profile.dailyStepGoal * 30;
  }, [period, profile.dailyStepGoal]);

  const periodLabel =
    period === 'G' ? t('nav.today') : period === 'H' ? t('nav.thisWeek') : t('nav.thisMonth');

  const nativeWeek = dayKeys(7).map(day => measuredSteps(health, motionRows, day));
  const nativeDays = dayKeys(30).map(day => measuredSteps(health, motionRows, day));
  let nativeStreak = 0;
  for (let i = nativeDays.length - 1; i >= 0; i--) {
    if (!nativeDays[i] || nativeDays[i]!.steps < profile.dailyStepGoal) break;
    nativeStreak++;
  }

  const stepsPermissionOn = healthOptIn;
  const healthDescription = healthStatus === 'loading' ? (tr?'Apple Sağlık okunuyor…':'Reading Apple Health…')
    : healthStatus === 'ready' ? (tr?'Apple Sağlık · Yalnızca izinli ölçümler':'Apple Health · permitted measurements only')
    : healthStatus === 'unavailable' ? (tr?'Apple Sağlık yalnızca desteklenen iPhone uygulamasında kullanılabilir.':'Apple Health requires a supported iPhone app.')
    : healthStatus === 'error' ? (tr?'Sağlık verisi okunamadı. Tekrar dene.':'Could not read health data. Try again.')
    : (tr?'Apple Sağlık’a bağlanarak adım, antrenman, uyku ve diğer ölçümlerini gör.':'Connect Apple Health to see steps, workouts, sleep and other measurements.');
  const totalLoggedCalories = state.calories.reduce((sum, c) => sum + c.kcal, 0);
  const healthWeight = health?.latestWeightKg;
  const hr = today?.avgBpm;
  const sleep = today?.sleepHours;
  const source = stepSummary.source === 'health' ? 'Apple Health' : stepSummary.source === 'device' ? 'iPhone' : stepSummary.source === 'mixed' ? 'Apple Health + iPhone' : '';
  return (
    <div className="space-y-6 pb-8">
      {/* Compact Sticky Contextual Top Bar */}
      <header className="sticky top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-[var(--bg-surface)]/70 backdrop-blur-xl border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          {/* Profile Trigger */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-2.5 min-h-[44px] pe-2 rounded-xl hover:bg-[var(--bg-subtle)] transition-colors"
            aria-label={t('nav.settings')}
          >
            <span className="w-10 h-10 rounded-full surface-card flex items-center justify-center font-display font-bold text-sm text-[var(--text-primary)]">
              {profile.initials}
            </span>
            <span className="hidden sm:flex flex-col items-start text-start leading-tight">
              <span className="text-sm font-semibold">{profile.name}</span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {premium.entitled?t('nav.proMember'):t('nav.standardPlan')}
              </span>
            </span>
          </button>

          {/* Period Segmented Switcher */}
          <div
            className="flex items-center p-1 rounded-xl surface-subtle border border-[var(--border-hairline)]"
            role="tablist"
            aria-label={periodLabel}
          >
            {(
              [
                { id: 'G', label: t('nav.dayShort'), title: t('nav.daily') },
                { id: 'H', label: t('nav.weekShort'), title: t('nav.weekly') },
                { id: 'A', label: t('nav.monthShort'), title: t('nav.monthly') },
              ] as const
            ).map((tab) => {
              const active = period === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={tab.title}
                  onClick={() => setPeriod(tab.id)}
                  className={`min-w-[32px] sm:min-w-[44px] min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Right Controls: Mobile Language Switcher + Share Button */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="lg:hidden">
              <LanguageSwitcher compact align="right" />
            </div>
            <button
              type="button"
              onClick={()=>setStoryOpen(true)}
              className="min-w-[40px] sm:min-w-[44px] min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 rounded-xl surface-card hover:border-[var(--border-strong)] flex items-center justify-center gap-2 text-xs font-semibold transition-colors"
              aria-label={t('nav.share')}
            >
              <Camera className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <span className="hidden sm:inline">{t('nav.share')}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Responsive Desktop 12-Col / Mobile Single-Col Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 space-y-6">
          {/* Focal Anchor Card: Chronometer Dial + Interactive Live Controls */}
          <section className="surface-card rounded-3xl p-6 sm:p-7 space-y-6">
            <StepDial
              steps={periodSteps}
              unavailable={missingNative}
              goal={periodGoal}
              periodLabel={periodLabel}
              isWalkingLive={false}
            />
            <p className="text-center text-xs text-[var(--text-muted)]">{missingNative ? noData : `${source} · ${stepSummary.count}/${dates.length} ${t('nav.days')}`}</p>

            {deviceSteps.supported && (
              <div className="rounded-2xl surface-subtle p-4 text-sm space-y-2" aria-live="polite">
                <p className="font-semibold">{motionText[0]}</p>
                <p className="text-xs text-[var(--text-secondary)]">{motionText[1]}</p>
                {deviceSteps.enabled && <p className="text-xs">{missingNative ? motionText[5] : motionText[9]}</p>}
                {deviceSteps.status === 'denied' || deviceSteps.status === 'restricted' ? <p className="text-xs">{motionText[6]}</p> : null}
                {deviceSteps.status === 'unavailable' && <p className="text-xs">{motionText[7]}</p>}
                {deviceSteps.status === 'error' && <p className="text-xs">{motionText[7]} {deviceSteps.enabled && nativeTotal !== null ? motionText[8] : ''}</p>}
                <div className="flex gap-2">
                  <button type="button" disabled={deviceSteps.refreshing} onClick={() => void (deviceSteps.enabled ? deviceSteps.refresh() : deviceSteps.enable())} className="min-h-[44px] rounded-xl px-3 font-semibold bg-[var(--accent)] text-[var(--accent-contrast)]">{deviceSteps.enabled ? motionText[3] : motionText[2]}</button>
                  {deviceSteps.enabled && <button type="button" onClick={deviceSteps.disable} className="min-h-[44px] rounded-xl px-3 surface-card">{motionText[4]}</button>}
                </div>
              </div>
            )}

            {/* Tactile Live Step Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onOpenAction('workout')}
                className="min-h-[42px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-transform active:scale-[0.98]"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <Play className="w-3.5 h-3.5" />
                <span>{lang==='tr'?'GPS antrenmanı': 'GPS workout'}</span>
              </button>
              <button
                type="button"
                onClick={() => void (healthOptIn && healthStatus !== 'notDetermined' ? refreshHealth() : connectHealth())} disabled={healthStatus==='loading'}
                className="min-h-[42px] px-3.5 rounded-xl surface-subtle border border-[var(--border-hairline)] hover:border-[var(--accent)] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                title={tr?'Apple Sağlık':'Apple Health'}
              >
                <RefreshCw className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>{healthOptIn && healthStatus !== 'notDetermined' ? (tr?'Sağlığı yenile':'Refresh Health') : (tr?'Apple Sağlık’a bağlan':'Connect Apple Health')}</span>
              </button>
            </div>

            <button type="button" onClick={()=>setStoryOpen(true)} className="w-full rounded-2xl bg-[var(--accent)] text-[var(--accent-contrast)] p-4 flex items-center gap-3 text-start">
              <Camera size={30} className="shrink-0"/><span className="flex-1"><strong className="block">{tr?'Koşu hikâyesi':'Workout story'}</strong><span className="text-xs opacity-85">{tr?'Fotoğraf çek • Instagram 9:16 • Antrenman verilerin':'Take a photo • Instagram 9:16 • Workout stats'}</span></span><ChevronRight size={18}/>
            </button>
            {storyOpen&&<RunStoryStudio onClose={()=>setStoryOpen(false)} onStart={()=>onOpenAction('workout')}/>}
            {/* Subtle Health App Sync Attribution Line */}
            <div className="flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)] text-center">
              <Heart className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
              <span>
                {healthDescription}
              </span>
            </div>

            {/* 5-Metric Strip */}
            <div className="grid grid-cols-5 divide-x divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-5">
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center justify-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>{nativeDays.some(Boolean) ? nativeStreak : '—'}</span>
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {t('nav.streak')}
                </p>
              </div>
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  {energy == null ? '—' : formatNum(energy)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">kcal</p>
              </div>
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  {distance == null ? '—' : formatNum(distance/(unit==='mi'?1609.344:1000),1)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {unit}
                </p>
              </div>
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  {exercise == null ? '—' : formatNum(exercise)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {t('nav.minutes')}
                </p>
              </div>
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  {flights == null ? '—' : formatNum(flights)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {t('nav.floors')}
                </p>
              </div>
            </div>
            <p className="text-center text-[11px] text-[var(--text-muted)]">{tr?'Enerji, mesafe, egzersiz ve kat: Apple Sağlık ölçümleri. Eksik veri: —':'Energy, distance, exercise and floors: Apple Health measurements. Missing data: —'}</p>
          </section>

          {/* 7-Day Trend Wave Chart Card */}
          <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">{t('home.weeklyRhythm')}</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {weekDayNames[selectedDayIdx]} ·{' '}
                  <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {nativeWeek[selectedDayIdx] ? formatNum(nativeWeek[selectedDayIdx]!.steps) : noData} {t('nav.stepUnit')}
                  </span>
                </p>
              </div>
              <span className="text-xs text-[var(--text-muted)] font-mono-num">
                {t('nav.goal')} {formatNum(profile.dailyStepGoal)}
              </span>
            </div>

            <div className="space-y-1">
              {nativeWeek.map((reading,index)=><button type="button" onClick={()=>setSelectedDayIdx(index)} key={index} className="w-full flex justify-between items-center text-xs py-2 border-b border-[var(--border-hairline)]"><span>{new Date(dayKeys(7)[index]+'T12:00:00').toLocaleDateString(locale,{weekday:'short',day:'numeric',month:'short'})}</span><strong>{reading ? formatNum(reading.steps) : noData}</strong></button>)}
              <p className="text-xs text-[var(--text-muted)]">{tr?'Sadece ölçüm bulunan günler gösterilir.':'Only measured days are shown.'}</p>
            </div>
            <WeeklyRoute stepGoal={profile.dailyStepGoal} monday={settings.weekStartsMonday} />
          </section>

          {/* Workouts Monthly Dot Calendar Card */}
          <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenAction('workout')}
                className="flex items-center gap-2 text-start group"
              >
                <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span className="font-display text-base font-bold text-emerald-700 dark:text-emerald-400 group-hover:underline">
                  {t('home.workouts')}
                </span>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
              <button
                type="button"
                onClick={() => onOpenAction('workout')}
                className="min-h-[36px] px-3 rounded-xl surface-subtle text-xs font-semibold hover:bg-[var(--border-hairline)] transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('nav.add')}</span>
              </button>
            </div>

            <div className="flex items-baseline justify-between">
              <p className="font-display text-2xl font-bold">
                {monthLabel}
              </p>
              <p className="text-sm text-[var(--text-muted)] tabular-nums">
                {t('home.workoutCount', { count: state.workouts.length + healthWorkouts.length })}
              </p>
            </div>

            {/* 31-day December matrix */}
            <div className="grid grid-cols-11 gap-2.5 pt-1">
              {Array.from({ length: new Date(year,month+1,0).getDate() }).map((_, idx) => {
                const dayNum = idx + 1;
                const isToday = dayNum === currentDate.getDate();
                const isSelected = selectedCalDay === dayNum;
                const hasWorkout = state.workouts.some(w=>matchWorkoutDay(w,dayNum)) || healthWorkouts.some(w=>healthWorkoutDay(w,dayNum));
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => setSelectedCalDay(dayNum)}
                    title={`${dayNum} ${monthLabel}`}
                    className={`w-full aspect-square max-w-[26px] mx-auto rounded-full flex items-center justify-center text-[10px] font-mono-num transition-transform hover:scale-110 ${
                      hasWorkout
                        ? 'font-bold'
                        : isSelected
                        ? 'border-2 border-[var(--accent)] font-bold text-[var(--accent)]'
                        : isToday
                        ? 'border-2 border-[var(--text-primary)] font-bold'
                        : 'surface-subtle text-[var(--text-muted)]'
                    }`}
                    style={
                      hasWorkout
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : undefined
                    }
                  >
                    {hasWorkout ? '✓' : dayNum}
                  </button>
                );
              })}
            </div>

            {/* Selected Calendar Day Details */}
            <div className="border-t border-[var(--border-hairline)] pt-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">
                  {selectedCalDay} {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenAction('workout')}
                  className="font-semibold hover:underline"
                  style={{ color: 'var(--accent)' }}
                >
                  {t('home.addWorkoutPlus')}
                </button>
              </div>
              {healthWorkouts.filter(w=>healthWorkoutDay(w,selectedCalDay)).map(w=><div key={w.id} className="rounded-xl surface-subtle p-3 text-xs"><p className="font-semibold">{workoutTypeLabel(w.type)} · Apple Health</p><p>{formatNum(w.durationSec/60,1)} {t('nav.minShort')} · {w.distanceM == null ? noData : formatNum(w.distanceM/1000,2)+' km'} · {w.calories == null ? noData : formatNum(w.calories)+' kcal'}</p></div>)}
              {state.workouts.filter((w) => matchWorkoutDay(w,selectedCalDay)).length > 0 ? (
                state.workouts
                  .filter((w) => matchWorkoutDay(w,selectedCalDay))
                  .map((w) => (
                    <div key={w.id} className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {translateWorkoutType(lang, w.type)} · {w.timeLabel}
                      </span>
                      <span className="font-mono-num text-[var(--text-secondary)]">
                        {w.durationMin} {t('nav.minShort')} · {(w.distanceM/1000).toLocaleString(locale,{maximumFractionDigits:2})} km{w.caloriesEstimated?' · ≈'+w.calories+' kcal':''}
                      </span>
                    </div>
                  ))
              ) : (
                healthWorkouts.some(w=>healthWorkoutDay(w,selectedCalDay)) ? null : <p className="text-xs text-[var(--text-muted)]">{noData}</p>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-5 space-y-6">
          <section className="surface-card rounded-3xl p-4">
            <button
              type="button"
              onClick={() => onOpenAction('inviteFriend')}
              className="w-full min-h-[48px] flex items-center gap-3 rounded-xl text-start font-semibold"
            >
              <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{backgroundColor:'var(--accent-soft)',color:'var(--accent)'}}>
                <Users className="w-5 h-5" aria-hidden />
              </span>
              <span className="grow">{t('home.friends')}</span>
              <ChevronRight className="w-4 h-4 shrink-0" aria-hidden />
            </button>
          </section>

          {/* 2x2 Bento Summary Grid */}
          <section className="grid grid-cols-2 gap-3.5">
            {/* Goals */}
            <button
              type="button"
              onClick={() => onOpenAction('editGoal')}
              className="surface-card kpi-glass-jade rounded-2xl p-4 text-start hover:border-[var(--border-strong)] transition-colors space-y-3"
            >
              <div className="flex items-center justify-between">
                <span
                  className="flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>{t('home.goals')}</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              </div>
              <div>
                <p className="font-mono-num text-2xl font-bold tracking-tight">
                  {formatNum(profile.dailyStepGoal)}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 flex items-center gap-1">
                  <Footprints className="w-3 h-3" />
                  <span>{t('nav.stepsCap')}</span>
                </p>
              </div>
            </button>

            {/* Weight */}
            <button
              type="button"
              onClick={() => onOpenAction('weight')}
              className="surface-card kpi-glass-lagoon rounded-2xl p-4 text-start hover:border-[var(--border-strong)] transition-colors space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                  <Scale className="w-3.5 h-3.5" />
                  <span>{t('home.weight')}</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              </div>
              <div>
                <p className="font-mono-num text-2xl font-bold tracking-tight">
                  {healthWeight == null ? noData : formatWeight(healthWeight, settings.unitSystem, lang)}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 font-mono-num">
                  {healthWeight != null ? 'Apple Health' : (tr?'Sağlık ölçümü yok':'No health measurement')}
                </p>
              </div>
            </button>

            {/* Awards */}
            <button
              type="button"
              onClick={() => onNavigateTab('insights', 'awards')}
              className="surface-card kpi-glass-gold rounded-2xl p-4 text-start hover:border-[var(--border-strong)] transition-colors space-y-3"
            >
              <div className="flex items-center justify-between">
                <span
                  className="flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>{t('home.award')}</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">{[1000,5000,10000].map(threshold=><span key={threshold} className="w-10 h-9 rounded-xl surface-subtle flex items-center justify-center text-[10px] font-bold" style={{color:nativeDays.some(d=>(d?.steps??0)>=threshold)?'var(--accent)':'var(--text-muted)'}}>{threshold/1000}K</span>)}</div>
            </button>

            {/* Insights */}
            <button
              type="button"
              onClick={() => onNavigateTab('insights', 'insights')}
              className="surface-card kpi-glass-sakura rounded-2xl p-4 text-start hover:border-[var(--border-strong)] transition-colors space-y-3"
            >
              <div className="flex items-center justify-between">
                <span
                  className="flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--accent-rose)' }}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{t('nav.insights')}</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              </div>
              <div className="h-9 flex gap-1 items-end" aria-label={tr?'Haftalık adım ölçümleri':'Weekly step measurements'}>{nativeWeek.map((r,i)=><div key={i} className="flex-1 flex items-end h-full">{r?<div className="w-full rounded-t bg-[var(--accent)]" style={{height:Math.max(3,r.steps/Math.max(1,...nativeWeek.map(v=>v?.steps??0))*100)+'%'}}/>:<div className="w-full border border-dashed border-[var(--border-strong)] h-1.5 rounded"/>}</div>)}</div>

            </button>
          </section>

          {/* Health & Coaching Modules */}
          <section className="space-y-3.5">
            {/* Calories Card */}
            <div className="surface-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Utensils className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-bold text-base">{t('home.calories')}</h3>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {today?.dietaryCalories == null ? noData : formatNum(today.dietaryCalories)+' kcal · Apple Health'}{totalLoggedCalories>0 ? ' · '+formatNum(totalLoggedCalories)+' kcal '+(tr?'manuel':'manual') : ''}
                    </p>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenAction('calories')}
                className="w-full min-h-[44px] rounded-xl surface-subtle hover:bg-[var(--border-hairline)] text-xs font-semibold transition-colors"
              >
                {totalLoggedCalories > 0 ? t('home.addCalories') : t('home.start')}
              </button>
            </div>

            <div className="surface-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center gap-3"><Heart className="w-6 h-6 text-rose-500"/><div className="flex-1"><h3 className="font-display font-bold">{t('home.heartRate')}</h3><p className="text-xs text-[var(--text-muted)]">Apple Health · {tr?'bugünkü ortalama':'today’s average'}</p></div><strong>{hr==null?noData:formatNum(hr)+' bpm'}</strong></div>
              <div className="grid grid-cols-3 gap-2 text-center text-xs surface-subtle rounded-xl p-3"><div>{tr?'Dinlenme':'Resting'}<br/><strong>{val(today?.restingBpm)}</strong></div><div>Min<br/><strong>{val(today?.minBpm)}</strong></div><div>Max<br/><strong>{val(today?.maxBpm)}</strong></div></div>
              <button onClick={()=>onOpenAction('heartRate')} className="w-full min-h-[44px] rounded-xl surface-subtle font-semibold text-sm">{t('home.measureDetail')}</button>
            </div>
            <div className="surface-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center gap-3"><Moon className="w-6 h-6 text-violet-500"/><div className="flex-1"><h3 className="font-display font-bold">{t('home.sleep')}</h3><p className="text-xs text-[var(--text-muted)]">Apple Health</p></div><strong>{sleep==null?noData:formatNum(sleep,1)+' '+t('nav.hours')}</strong></div>
              <p className="text-xs text-[var(--text-muted)]">{today?.sleepStart && today?.sleepEnd ? `${new Date(today.sleepStart).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})} – ${new Date(today.sleepEnd).toLocaleTimeString(locale,{hour:'2-digit',minute:'2-digit'})}` : noData}</p>
              <button onClick={()=>onOpenAction('sleep')} className="w-full min-h-[44px] rounded-xl surface-subtle font-semibold text-sm">{t('home.measureDetail')}</button>
            </div>

            {/* Weight Loss Plan Card */}
            <div className="surface-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-start gap-3">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="font-display font-bold text-base">{t('home.weightPlan')}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {state.weightPlan.active
                      ? t('home.weightPlanActive', {
                          target: formatWeight(
                            state.weightPlan.targetWeightKg,
                            settings.unitSystem,
                            lang
                          ),
                          extra: formatNum(state.weightPlan.dailyExtraSteps),
                          done: state.weightPlan.completedSessions,
                          total: state.weightPlan.totalSessions,
                        })
                      : t('home.weightPlanEmpty')}
                  </p>
                </div>
              </div>

              {state.weightPlan.active ? (
                <div className="space-y-2.5">
                  <div className="h-2 rounded-full surface-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${
                          (state.weightPlan.completedSessions / state.weightPlan.totalSessions) *
                          100
                        }%`,
                        backgroundColor: 'var(--accent)',
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        completeWeightPlanSession();

                      }}
                      className="min-h-[42px] rounded-xl text-xs font-semibold"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                    >
                      {t('home.completeSession')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAction('weightPlan')}
                      className="min-h-[42px] rounded-xl surface-subtle text-xs font-semibold"
                    >
                      {t('home.editPlan')}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAction('weightPlan')}
                  className="w-full min-h-[44px] rounded-xl surface-subtle hover:bg-[var(--border-hairline)] text-xs font-semibold transition-colors"
                >
                  {t('home.startWeightPlan')}
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
