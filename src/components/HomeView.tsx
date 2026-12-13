import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  ChevronRight,
  Flame,
  Footprints,
  Heart,
  Layers,
  MapPin,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Scale,
  Share2,
  Target,
  TrendingUp,
  UserPlus,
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
import { LanguageSwitcher } from './LanguageSwitcher';
import { StepDial } from './StepDial';

interface HomeViewProps {
  onOpenSettings: () => void;
  onOpenShare: () => void;
  onOpenAction: (action: QuickActionType) => void;
  onNavigateTab: (tab: MainTab, subTab?: 'insights' | 'awards') => void;
}

const ROUTE_STORAGE = 'walkapp.weekly-route.v1';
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

function routeImport(text: string, today: string): Record<string, number> {
  const input: unknown = JSON.parse(text);
  if (
    !input ||
    typeof input !== 'object' ||
    !('days' in input) ||
    !Array.isArray(input.days) ||
    !input.days.length ||
    input.days.length > 366
  ) {
    throw new Error('JSON: days[1..366] required.');
  }
  const result: Record<string, number> = {};
  for (const day of input.days) {
    if (
      typeof day?.date !== 'string' ||
      !routeDateIsValid(day.date) ||
      day.date > today ||
      !routeStepsAreValid(day.steps)
    ) {
      throw new Error('YYYY-MM-DD (<= today), steps 0..100000.');
    }
    if (Object.prototype.hasOwnProperty.call(result, day.date)) {
      throw new Error('Duplicate date.');
    }
    result[day.date] = day.steps;
  }
  return result;
}

function WeeklyRoute({ stepGoal, monday }: { stepGoal: number; monday: boolean }) {
  const { locale, t } = useApp();
  const [route, setRoute] = useState<RouteData>(readRoute);
  const [notice, setNotice] = useState('');
  const [todayKey, setTodayKey] = useState(() => routeDateKey(new Date()));
  const [importing, setImporting] = useState(false);
  const [pasted, setPasted] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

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

  const applyRouteText = (text: string) => {
    try {
      const data = routeImport(text, routeDateKey(new Date()));
      if (!store({ ...route, steps: { ...route.steps, ...data } })) return false;
      setNotice(t('home.routeImported', { count: Object.keys(data).length }));
      return true;
    } catch (err) {
      setNotice(
        err instanceof SyntaxError
          ? t('home.routeInvalidJson')
          : err instanceof Error
          ? err.message
          : t('home.routeReadError')
      );
      return false;
    }
  };

  const today = new Date(todayKey + 'T12:00:00');
  const offset = (today.getDay() + (monday ? 6 : 0)) % 7;
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - offset + i);
    const key = routeDateKey(date);
    const count = key <= todayKey ? route.steps[key] : undefined;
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
          : t('home.routeNoData')}
      </p>
      <details className="border-t border-[var(--border-hairline)] pt-2">
        <summary className="cursor-pointer text-[11px] font-semibold text-[var(--text-secondary)]">
          {t('home.routeImportTitle')}
        </summary>
        <p className="my-2 text-[11px] leading-relaxed text-[var(--text-muted)]">
          {t('home.routeImportHint')}
        </p>
        <p className="mb-2 break-all font-mono text-[10px] text-[var(--text-secondary)]">
          {JSON.stringify({ days: [{ date: todayKey, steps: 3500 }] })}
        </p>
        <label className="block text-[11px] font-semibold">
          {t('home.routeFileLabel')}
          <input
            type="file"
            accept=".json,application/json"
            disabled={importing}
            className="mt-1 block w-full min-w-0 max-w-full text-[11px] file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--bg-surface-solid)] file:p-2 file:text-inherit"
            onChange={async (e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = '';
              if (!file) return;
              setNotice('');
              if (file.size > 128 * 1024) {
                setNotice(t('home.routeFileTooBig'));
                return;
              }
              setImporting(true);
              try {
                applyRouteText(await file.text());
              } catch {
                setNotice(t('home.routeReadError'));
              } finally {
                setImporting(false);
              }
            }}
          />
        </label>
        <details className="mt-2">
          <summary className="cursor-pointer text-[11px] text-[var(--text-secondary)]">
            {t('home.routePasteJson')}
          </summary>
          <textarea
            aria-label={t('home.routePasteJson')}
            maxLength={131072}
            value={pasted}
            onChange={(e) => setPasted(e.currentTarget.value)}
            rows={3}
            className="mt-1 w-full rounded-lg surface-card p-2 text-xs"
          />
          <button
            type="button"
            disabled={!pasted.trim() || importing}
            onClick={() => {
              if (applyRouteText(pasted.trim())) setPasted('');
            }}
            className="surface-card rounded-lg px-3 py-2 text-xs font-semibold disabled:opacity-50"
          >
            {t('home.routeImportBtn')}
          </button>
        </details>
        {Object.keys(route.steps).length > 0 &&
          (confirmClear ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs" role="group">
              <span>{t('home.routeClearPrompt')}</span>
              <button type="button" className="underline" onClick={() => setConfirmClear(false)}>
                {t('nav.cancel')}
              </button>
              <button
                type="button"
                className="font-bold underline"
                onClick={() => {
                  setConfirmClear(false);
                  if (store({ ...route, steps: {} })) setNotice(t('home.routeCleared'));
                }}
              >
                {t('home.routeClearConfirm')}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={importing}
              className="mt-2 underline text-[11px] text-[var(--text-secondary)]"
              onClick={() => setConfirmClear(true)}
            >
              {t('home.routeClearBtn')}
            </button>
          ))}
      </details>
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
    state,
    lang,
    t,
    formatNum,
    addSteps,
    completeWeightPlanSession,
    syncFromHealthApp,
    enableHealthMetricAndSync,
  } = useApp();
  const [period, setPeriod] = useState<PeriodTab>('G');
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(6);
  const [selectedCalDay, setSelectedCalDay] = useState<number>(5);
  const [isLiveWalk, setIsLiveWalk] = useState(false);

  const addStepsRef = useRef(addSteps);
  addStepsRef.current = addSteps;

  // Live pedometer: listens to real DeviceMotion accelerometer peaks + smooth cadence fallback
  useEffect(() => {
    if (!isLiveWalk) return;
    let lastPeak = 0;
    let sensorTriggered = false;

    const handleMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc || (acc.x === null && acc.y === null && acc.z === null)) return;
      const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
      const now = Date.now();
      if (mag > 12.2 && now - lastPeak > 380) {
        lastPeak = now;
        sensorTriggered = true;
        addStepsRef.current(1, 0);
      }
    };

    window.addEventListener('devicemotion', handleMotion);

    const interval = setInterval(() => {
      if (!sensorTriggered) {
        const inc = Math.floor(2 + Math.random() * 4);
        addStepsRef.current(inc, Math.random() > 0.93 ? 1 : 0);
      }
      sensorTriggered = false;
    }, 950);

    return () => {
      window.removeEventListener('devicemotion', handleMotion);
      clearInterval(interval);
    };
  }, [isLiveWalk]);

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

  const periodSteps = useMemo(() => {
    if (period === 'G') return state.todaySteps;
    if (period === 'H') return state.weeklySteps.reduce((a, b) => a + b, 0);
    return state.allTimeBaseSteps + state.todaySteps;
  }, [period, state.todaySteps, state.weeklySteps, state.allTimeBaseSteps]);

  const periodGoal = useMemo(() => {
    if (period === 'G') return profile.dailyStepGoal;
    if (period === 'H') return profile.dailyStepGoal * 7;
    return profile.dailyStepGoal * 30;
  }, [period, profile.dailyStepGoal]);

  const periodLabel =
    period === 'G' ? t('nav.today') : period === 'H' ? t('nav.thisWeek') : t('nav.thisMonth');

  const metrics = computeDerivedMetrics(periodSteps, profile, settings.unitSystem, lang);
  const bmi = computeBmi(profile.weightKg, profile.heightCm);

  // Compute current streak
  const currentStreak = useMemo(() => {
    let streak = 0;
    for (let i = state.thirtyDaySteps.length - 1; i >= 0; i--) {
      if (state.thirtyDaySteps[i] >= profile.dailyStepGoal) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  }, [state.thirtyDaySteps, profile.dailyStepGoal]);

  // Sorted friends leaderboard
  const rankedFriends = useMemo(() => {
    return [...state.friends].sort((a, b) => b.stepsToday - a.stepsToday);
  }, [state.friends]);

  // Smooth SVG bezier path for 7-day trend chart
  const chartData = useMemo(() => {
    const values = state.weeklySteps;
    const maxVal = Math.max(profile.dailyStepGoal * 1.25, ...values, 1000);
    const width = 340;
    const height = 104;
    const padX = 18;
    const padY = 14;
    const stepX = (width - padX * 2) / (values.length - 1);

    const points = values.map((v, i) => ({
      x: padX + i * stepX,
      y: height - padY - (v / maxVal) * (height - padY * 2),
      value: v,
    }));

    let linePath = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx1 = p0.x + (p1.x - p0.x) * 0.45;
      const cx2 = p1.x - (p1.x - p0.x) * 0.45;
      linePath += ` C ${cx1} ${p0.y}, ${cx2} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    const areaPath = `${linePath} L ${points[points.length - 1].x} ${height} L ${points[0].x} ${height} Z`;
    const goalY = height - padY - (profile.dailyStepGoal / maxVal) * (height - padY * 2);

    const goldPoints = values.map((v, i) => ({
      x: padX + i * stepX,
      y: height - padY - ((v * 0.62 + 420) / maxVal) * (height - padY * 2),
    }));
    let goldPath = `M ${goldPoints[0].x} ${goldPoints[0].y}`;
    for (let i = 0; i < goldPoints.length - 1; i++) {
      const p0 = goldPoints[i];
      const p1 = goldPoints[i + 1];
      const cx1 = p0.x + (p1.x - p0.x) * 0.45;
      const cx2 = p1.x - (p1.x - p0.x) * 0.45;
      goldPath += ` C ${cx1} ${p0.y}, ${cx2} ${p1.y}, ${p1.x} ${p1.y}`;
    }

    return { points, linePath, areaPath, goldPath, goldPoints, goalY, width, height };
  }, [state.weeklySteps, profile.dailyStepGoal]);

  const workoutDaySet = useMemo(
    () => new Set(state.workouts.map((w) => w.dateDay)),
    [state.workouts]
  );

  // Health App permission flags for Steps, Heart Rate, and Sleep
  const stepsPermissionOn =
    settings.healthSyncEnabled &&
    state.healthPermissions.some((p) => p.id === 'steps' && p.enabled);
  const hrPermissionOn =
    settings.healthSyncEnabled &&
    state.healthPermissions.some(
      (p) => (p.id === 'heart_rate' || p.id === 'resting_hr') && p.enabled
    );
  const sleepPermissionOn =
    settings.healthSyncEnabled &&
    state.healthPermissions.some((p) => p.id === 'sleep' && p.enabled);

  const healthSourceLabel =
    state.healthSync.sourceName === 'Sağlık Uygulaması'
      ? t('health.sourceName')
      : state.healthSync.sourceName;

  const totalLoggedCalories = state.calories.reduce((sum, c) => sum + c.kcal, 0);
  const latestHeartRate = state.heartRates[0];
  const latestSleep = state.sleepLogs[0];
  const stepsToBurnCalories = Math.round(totalLoggedCalories / 0.045);

  return (
    <div className="space-y-6 pb-8">
      {/* Compact Sticky Contextual Top Bar */}
      <header className="sticky top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-[var(--bg-surface)]/70 backdrop-blur-xl border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2.5 sm:gap-4">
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
                {profile.isPro ? t('nav.proMember') : t('nav.standardPlan')}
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
                  className={`min-w-[40px] sm:min-w-[44px] min-h-[34px] px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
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
              onClick={onOpenShare}
              className="min-w-[40px] sm:min-w-[44px] min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 rounded-xl surface-card hover:border-[var(--border-strong)] flex items-center justify-center gap-2 text-xs font-semibold transition-colors"
              aria-label={t('nav.share')}
            >
              <Share2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />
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
              goal={periodGoal}
              periodLabel={periodLabel}
              isWalkingLive={isLiveWalk}
            />

            {/* Tactile Live Step Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setIsLiveWalk((v) => !v)}
                className="min-h-[42px] px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-transform active:scale-[0.98]"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                {isLiveWalk ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isLiveWalk ? t('home.stopWalk') : t('home.liveWalk')}</span>
              </button>
              <button
                type="button"
                onClick={() => addSteps(100)}
                className="min-h-[42px] px-3.5 rounded-xl surface-subtle border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-xs font-mono-num font-semibold transition-colors"
              >
                +100 {t('nav.stepUnit')}
              </button>
              <button
                type="button"
                onClick={() => addSteps(500, 1)}
                className="min-h-[42px] px-3.5 rounded-xl surface-subtle border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-xs font-mono-num font-semibold transition-colors"
              >
                +500 {t('nav.stepUnit')}
              </button>
              <button
                type="button"
                onClick={() => syncFromHealthApp({ enableCorePermissions: !stepsPermissionOn })}
                className="min-h-[42px] px-3.5 rounded-xl surface-subtle border border-[var(--border-hairline)] hover:border-[var(--accent)] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                title={t('home.healthSync')}
              >
                <RefreshCw className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>{t('home.healthSync')}</span>
              </button>
            </div>

            {/* Subtle Health App Sync Attribution Line */}
            <div className="flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)] text-center">
              <Heart className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
              <span>
                {stepsPermissionOn
                  ? t('home.healthConnected', {
                      source: healthSourceLabel,
                      time:
                        state.healthSync.lastSyncedAt === 'Şimdi'
                          ? t('nav.now')
                          : state.healthSync.lastSyncedAt || t('nav.now'),
                    })
                  : t('home.healthDisconnected')}
              </span>
            </div>

            {/* 5-Metric Strip */}
            <div className="grid grid-cols-5 divide-x divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] pt-5">
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)] flex items-center justify-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>{currentStreak}</span>
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {t('nav.streak')}
                </p>
              </div>
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  {formatNum(metrics.kcal)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">kcal</p>
              </div>
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  {metrics.distanceDisplay}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {metrics.distanceUnit}
                </p>
              </div>
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  {formatNum(metrics.minutes)}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {t('nav.minutes')}
                </p>
              </div>
              <div className="px-1.5 sm:px-2 text-center">
                <p className="font-mono-num text-base sm:text-lg font-bold text-[var(--text-primary)]">
                  {period === 'G'
                    ? state.todayFloors
                    : period === 'H'
                    ? state.todayFloors + 11
                    : state.todayFloors + 28}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  {t('nav.floors')}
                </p>
              </div>
            </div>
          </section>

          {/* 7-Day Trend Wave Chart Card */}
          <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">{t('home.weeklyRhythm')}</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {weekDayNames[selectedDayIdx]} ·{' '}
                  <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {formatNum(state.weeklySteps[selectedDayIdx])} {t('nav.stepUnit')}
                  </span>
                </p>
              </div>
              <span className="text-xs text-[var(--text-muted)] font-mono-num">
                {t('nav.goal')} {formatNum(profile.dailyStepGoal)}
              </span>
            </div>

            {/* Day Selector Row */}
            <div className="grid grid-cols-7 gap-1">
              {weekDays.map((day, idx) => {
                const active = selectedDayIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedDayIdx(idx)}
                    className={`min-h-[34px] rounded-lg text-xs font-bold transition-colors ${
                      active ? '' : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
                    }`}
                    style={
                      active
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                        : undefined
                    }
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Smooth SVG Area Chart */}
            <div className="w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${chartData.width} ${chartData.height}`}
                className="w-full h-28 overflow-visible"
              >
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {chartData.points.map((pt, idx) => (
                  <line
                    key={idx}
                    x1={pt.x}
                    y1={8}
                    x2={pt.x}
                    y2={chartData.height}
                    stroke="var(--border-hairline)"
                    strokeWidth={1}
                  />
                ))}

                <line
                  x1={10}
                  y1={chartData.goalY}
                  x2={chartData.width - 10}
                  y2={chartData.goalY}
                  stroke="var(--text-muted)"
                  strokeWidth={1.2}
                  strokeDasharray="3 4"
                  opacity={0.65}
                />

                <path
                  d={chartData.goldPath}
                  fill="none"
                  stroke="var(--accent-gold)"
                  strokeWidth={1.8}
                  strokeLinecap="round"
                  opacity={0.78}
                />

                <path d={chartData.areaPath} fill="url(#trendGrad)" />
                <path
                  d={chartData.linePath}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={2.75}
                  strokeLinecap="round"
                  style={{ filter: 'drop-shadow(0 0 6px var(--accent-glow))' }}
                />

                {chartData.points.map((pt, idx) => {
                  const isSel = idx === selectedDayIdx;
                  return (
                    <g
                      key={idx}
                      className="cursor-pointer"
                      onClick={() => setSelectedDayIdx(idx)}
                    >
                      <circle cx={pt.x} cy={pt.y} r={12} fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 5.5 : 3.2}
                        fill="var(--bg-surface-solid)"
                        stroke={isSel ? 'var(--accent-gold)' : 'var(--accent)'}
                        strokeWidth={isSel ? 3 : 2}
                      />
                    </g>
                  );
                })}
              </svg>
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
                {t('home.decShort')}{' '}
                <span className="text-[var(--text-muted)] font-normal">2026</span>
              </p>
              <p className="text-sm text-[var(--text-muted)] tabular-nums">
                {t('home.workoutCount', { count: state.workouts.length })}
              </p>
            </div>

            {/* 31-day December matrix */}
            <div className="grid grid-cols-11 gap-2.5 pt-1">
              {Array.from({ length: 31 }).map((_, idx) => {
                const dayNum = idx + 1;
                const isToday = dayNum === 5;
                const isSelected = selectedCalDay === dayNum;
                const hasWorkout = workoutDaySet.has(dayNum);
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => setSelectedCalDay(dayNum)}
                    title={`${dayNum} ${t('home.decFull')} 2026`}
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
                    {hasWorkout ? '✓' : isSelected || isToday ? dayNum : ''}
                  </button>
                );
              })}
            </div>

            {/* Selected Calendar Day Details */}
            <div className="border-t border-[var(--border-hairline)] pt-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">
                  {selectedCalDay} {t('home.decFull')} 2026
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
              {state.workouts.filter((w) => w.dateDay === selectedCalDay).length > 0 ? (
                state.workouts
                  .filter((w) => w.dateDay === selectedCalDay)
                  .map((w) => (
                    <div key={w.id} className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {translateWorkoutType(lang, w.type)} · {w.timeLabel}
                      </span>
                      <span className="font-mono-num text-[var(--text-secondary)]">
                        {w.durationMin} {t('nav.minShort')} · {formatNum(w.steps)}{' '}
                        {t('nav.stepUnit')} · {w.calories} kcal
                      </span>
                    </div>
                  ))
              ) : (
                <p className="text-xs text-[var(--text-muted)]">{t('home.noWorkoutDay')}</p>
              )}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-5 space-y-6">
          {/* Friends Leaderboard Card */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('social')}
                className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{t('home.friends')}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="surface-card rounded-3xl divide-y divide-[var(--border-hairline)] overflow-hidden">
              {rankedFriends.map((friend, index) => (
                <div
                  key={friend.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-5 text-xs font-mono-num font-bold text-[var(--text-muted)]">
                      {index + 1}
                    </span>
                    <span
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-xs shrink-0 ${
                        friend.isUser ? '' : 'surface-subtle text-[var(--text-primary)]'
                      }`}
                      style={
                        friend.isUser
                          ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                          : undefined
                      }
                    >
                      {friend.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {friend.name}{' '}
                        {friend.isUser && (
                          <span
                            className="text-xs font-semibold ms-1"
                            style={{ color: 'var(--accent)' }}
                          >
                            · {t('nav.me')}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {friend.lastActive === 'Şimdi' ? t('nav.now') : friend.lastActive}
                      </p>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="font-mono-num text-base font-bold">
                      {formatNum(friend.stepsToday)}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">{t('nav.stepUnit')}</p>
                  </div>
                </div>
              ))}

              {/* Empty invite slots up to 3 rows */}
              {Array.from({ length: Math.max(0, 3 - rankedFriends.length) }).map((_, i) => (
                <button
                  key={`slot-${i}`}
                  type="button"
                  onClick={() => onOpenAction('inviteFriend')}
                  className="w-full px-4 py-3.5 flex items-center gap-3 text-start hover:bg-[var(--bg-subtle)]/50 transition-colors"
                >
                  <span className="w-5 text-xs font-mono-num font-bold text-[var(--text-muted)]">
                    {rankedFriends.length + i + 1}
                  </span>
                  <span className="w-10 h-10 rounded-full border border-dashed border-[var(--border-strong)] flex items-center justify-center text-[var(--text-muted)] shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </span>
                  <span className="text-sm font-medium text-[var(--text-secondary)]">
                    {t('home.addFriend')}
                  </span>
                </button>
              ))}
            </div>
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
                  {formatWeight(profile.weightKg, settings.unitSystem, lang)}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5 font-mono-num">
                  {t('nav.bmi')} {formatNum(bmi, 1)}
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
              <div className="flex items-center gap-2 pt-0.5">
                <span className="w-9 h-9 rounded-xl surface-subtle flex items-center justify-center text-[10px] font-mono-num font-bold text-[var(--text-muted)]">
                  5K
                </span>
                <span className="w-9 h-9 rounded-xl surface-subtle flex items-center justify-center text-[var(--text-secondary)]">
                  <Layers className="w-4 h-4" />
                </span>
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center"
                  style={{ backgroundColor: 'var(--accent-gold)', color: '#082028' }}
                >
                  <Award className="w-4 h-4" />
                </span>
              </div>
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
              <svg viewBox="0 0 110 38" className="w-full h-9 overflow-visible">
                <path
                  d="M 2 34 C 24 34, 42 32, 62 24 C 78 16, 92 8, 108 5"
                  fill="none"
                  stroke="var(--accent-gold)"
                  strokeOpacity={0.7}
                  strokeWidth={1.8}
                />
                <path
                  d="M 2 35 C 24 35, 42 34, 62 28"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
                <line
                  x1={62}
                  y1={4}
                  x2={62}
                  y2={36}
                  stroke="var(--border-strong)"
                  strokeWidth={1}
                />
                <circle cx={62} cy={28} r={3} fill="var(--accent-gold)" />
              </svg>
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
                      {totalLoggedCalories > 0
                        ? t('home.caloriesLogged', {
                            kcal: formatNum(totalLoggedCalories),
                            steps: formatNum(stepsToBurnCalories),
                          })
                        : t('home.caloriesEmpty')}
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

            {/* Heart Rate Card — Synced from Health App */}
            <div className="surface-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <Heart className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-bold text-base">{t('home.heartRate')}</h3>
                      {hrPermissionOn && (
                        <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                          · {healthSourceLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {!hrPermissionOn
                        ? t('home.hrPermissionOff')
                        : latestHeartRate
                        ? t('home.hrLastReading', {
                            context: translateHrContext(lang, latestHeartRate.context),
                            time: latestHeartRate.time,
                          })
                        : t('home.hrReady')}
                    </p>
                  </div>
                </div>
                {hrPermissionOn && latestHeartRate && (
                  <div className="text-end shrink-0">
                    <p className="font-mono-num text-2xl font-bold text-rose-600 dark:text-rose-400 leading-none">
                      {latestHeartRate.bpm}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">bpm</p>
                  </div>
                )}
              </div>

              {hrPermissionOn && latestHeartRate && (
                <div className="rounded-2xl surface-subtle p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-secondary)]">
                    <span>{t('home.hrResting', { bpm: state.healthSync.restingBpm ?? 61 })}</span>
                    <span>
                      {t('home.hrRange', {
                        min: state.healthSync.minBpm ?? 58,
                        max: state.healthSync.maxBpm ?? 108,
                      })}
                    </span>
                  </div>
                  <div className="h-8 flex items-end gap-1.5">
                    {[...state.heartRates.slice(0, 7)].reverse().map((h) => {
                      const heightPct = Math.max(22, Math.min(100, ((h.bpm - 45) / 110) * 100));
                      return (
                        <div
                          key={h.id}
                          title={`${h.bpm} bpm · ${h.time}`}
                          className="flex-1 rounded-full bg-rose-500/75 dark:bg-rose-400/80 transition-all"
                          style={{ height: `${heightPct}%` }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {hrPermissionOn ? (
                  <>
                    <button
                      type="button"
                      onClick={() => syncFromHealthApp()}
                      className="min-h-[42px] rounded-xl surface-subtle hover:bg-[var(--border-hairline)] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>{t('home.refreshHealth')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAction('heartRate')}
                      className="min-h-[42px] rounded-xl surface-subtle hover:bg-[var(--border-hairline)] text-xs font-semibold transition-colors"
                    >
                      {t('home.measureDetail')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => enableHealthMetricAndSync('heart_rate')}
                    className="col-span-2 min-h-[44px] rounded-xl text-xs font-semibold transition-colors"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    {t('home.pullHrHealth')}
                  </button>
                )}
              </div>
            </div>

            {/* Sleep Card — Synced from Health App */}
            <div className="surface-card rounded-3xl p-5 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
                    <Moon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-bold text-base">{t('home.sleep')}</h3>
                      {sleepPermissionOn && (
                        <span className="text-[11px] font-medium text-violet-600 dark:text-violet-400">
                          · {healthSourceLabel}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {!sleepPermissionOn
                        ? t('home.sleepPermissionOff')
                        : latestSleep
                        ? `${latestSleep.bedtime} – ${latestSleep.wakeTime} · ${translateSleepQuality(
                            lang,
                            latestSleep.quality
                          )}`
                        : t('home.sleepReady')}
                    </p>
                  </div>
                </div>
                {sleepPermissionOn && latestSleep && (
                  <div className="text-end shrink-0">
                    <p className="font-mono-num text-2xl font-bold text-violet-600 dark:text-violet-400 leading-none">
                      {formatNum(latestSleep.hours, 1)}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{t('nav.hours')}</p>
                  </div>
                )}
              </div>

              {sleepPermissionOn && latestSleep && (
                <div className="rounded-2xl surface-subtle p-3 space-y-2">
                  <div className="h-2.5 rounded-full overflow-hidden flex gap-0.5">
                    <div
                      className="h-full bg-violet-600 dark:bg-violet-400 rounded-s-full"
                      style={{ width: `${latestSleep.deepPct ?? state.healthSync.deepPct}%` }}
                      title={t('home.sleepDeep')}
                    />
                    <div
                      className="h-full bg-sky-500 dark:bg-sky-400"
                      style={{ width: `${latestSleep.remPct ?? state.healthSync.remPct}%` }}
                      title={t('home.sleepRem')}
                    />
                    <div
                      className="h-full bg-teal-400/75 dark:bg-teal-300/65 rounded-e-full"
                      style={{ width: `${latestSleep.lightPct ?? state.healthSync.lightPct}%` }}
                      title={t('home.sleepLight')}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-secondary)]">
                    <span>
                      {t('home.sleepDeep')} {latestSleep.deepPct ?? state.healthSync.deepPct}%
                    </span>
                    <span>
                      {t('home.sleepRem')} {latestSleep.remPct ?? state.healthSync.remPct}%
                    </span>
                    <span>
                      {t('home.sleepLight')} {latestSleep.lightPct ?? state.healthSync.lightPct}%
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {sleepPermissionOn ? (
                  <>
                    <button
                      type="button"
                      onClick={() => syncFromHealthApp()}
                      className="min-h-[42px] rounded-xl surface-subtle hover:bg-[var(--border-hairline)] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                      <span>{t('home.refreshHealth')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAction('sleep')}
                      className="min-h-[42px] rounded-xl surface-subtle hover:bg-[var(--border-hairline)] text-xs font-semibold transition-colors"
                    >
                      {t('home.editAdd')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => enableHealthMetricAndSync('sleep')}
                    className="col-span-2 min-h-[44px] rounded-xl text-xs font-semibold transition-colors"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    {t('home.pullSleepHealth')}
                  </button>
                )}
              </div>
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
                        addSteps(1200);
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
