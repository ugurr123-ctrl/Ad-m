import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  ChevronDown,
  Footprints,
  FileUp,
  Layers,
  Lock,
  Star,
  Trophy,
  X,
} from 'lucide-react';
import { computeDerivedMetrics, useApp } from '../store/AppContext';
import { InsightMetric } from '../types';

interface InsightsAwardsViewProps {
  initialSubTab?: 'insights' | 'awards';
  onOpenSettings: () => void;
}

type RangeTab = '7g' | 'hafta' | 'ay' | 'yil';
type DayRangeTab = 'gun' | 'hafta' | 'ay' | 'yil';

interface AwardBadge {
  id: string;
  title: string;
  subtitle: string;
  earned: boolean;
  progress: number;
  icon: 'stairs' | 'star' | 'shoe' | 'target' | 'milestone';
  centerLabel?: string;
  description: string;
}

const HexBadge: React.FC<{ badge: AwardBadge; size?: 'sm' | 'lg' }> = ({
  badge,
  size = 'lg',
}) => {
  const dim = size === 'lg' ? 86 : 64;
  return (
    <div className="relative flex items-center justify-center" style={{ width: dim, height: dim }}>
      <svg viewBox="0 0 100 100" className="w-full h-full">
        <polygon
          points="50,4 92,27 92,73 50,96 8,73 8,27"
          fill={badge.earned ? 'var(--accent-soft)' : 'var(--bg-subtle)'}
          stroke={badge.earned ? 'var(--accent)' : 'var(--border-strong)'}
          strokeWidth={badge.earned ? 4.5 : 3}
          strokeLinejoin="round"
        />
        <polygon
          points="50,13 84,31.5 84,68.5 50,87 16,68.5 16,31.5"
          fill={badge.earned ? 'var(--accent)' : 'transparent'}
          opacity={badge.earned ? 0.14 : 0}
        />
      </svg>
      <div
        className="absolute inset-0 flex flex-col items-center justify-center"
        style={{ color: badge.earned ? 'var(--accent)' : 'var(--text-muted)' }}
      >
        {badge.icon === 'stairs' && <Layers className="w-7 h-7" />}
        {badge.icon === 'star' && <Star className="w-7 h-7 fill-current" />}
        {badge.icon === 'shoe' && <Footprints className="w-6 h-6" />}
        {badge.icon === 'target' && <Award className="w-7 h-7" />}
        {badge.icon === 'milestone' && <Trophy className="w-6 h-6" />}
        {badge.centerLabel && (
          <span className="font-mono-num text-[11px] font-bold mt-0.5 leading-none">
            {badge.centerLabel}
          </span>
        )}
      </div>
    </div>
  );
};

export const InsightsAwardsView: React.FC<InsightsAwardsViewProps> = ({
  initialSubTab = 'insights',
  onOpenSettings,
}) => {
  const { state, lang, locale, t, formatNum, importHealthExportFile } = useApp();
  const healthInput = useRef<HTMLInputElement>(null);
  const [subTab, setSubTab] = useState<'insights' | 'awards'>(initialSubTab);
  const [metric, setMetric] = useState<InsightMetric>('steps');
  const [trendRange, setTrendRange] = useState<RangeTab>('7g');
  const [avgDayRange, setAvgDayRange] = useState<DayRangeTab>('gun');
  const [allTimeMode, setAllTimeMode] = useState<'totals' | 'averages'>('totals');
  const [bestRange, setBestRange] = useState<DayRangeTab>('gun');
  const [showAllAwards, setShowAllAwards] = useState(false);
  const [selectedAward, setSelectedAward] = useState<AwardBadge | null>(null);
  const [selectedStreakIdx, setSelectedStreakIdx] = useState<number>(29);
  const [selectedAvgHour, setSelectedAvgHour] = useState<number>(19);
  const [selectedBestHour, setSelectedBestHour] = useState<number>(19);

  const metricLabel =
    metric === 'steps'
      ? t('ins.metricSteps')
      : metric === 'distance'
      ? t('ins.metricDistance')
      : t('ins.metricCalories');

  const formatMetricVal = (steps: number) => {
    const d = computeDerivedMetrics(steps, state.profile, state.settings.unitSystem, lang);
    if (metric === 'distance') {
      return `${d.distanceDisplay} ${d.distanceUnit}`;
    }
    if (metric === 'calories') return `${formatNum(d.kcal)} kcal`;
    return formatNum(steps);
  };

  const nowTimeLabel = new Date().toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });

  const allTimeTotalSteps = state.allTimeBaseSteps + state.todaySteps;

  const currentStreak = useMemo(() => {
    let s = 0;
    for (let i = state.thirtyDaySteps.length - 1; i >= 0; i--) {
      if (state.thirtyDaySteps[i] >= state.profile.dailyStepGoal) s++;
      else break;
    }
    return s;
  }, [state.thirtyDaySteps, state.profile.dailyStepGoal]);

  const weeklyAvg = useMemo(() => {
    const total = state.weeklySteps.reduce((a, b) => a + b, 0);
    return Math.round(total / state.weeklySteps.length);
  }, [state.weeklySteps]);

  const trendScaleFactor =
    trendRange === '7g' ? 1 : trendRange === 'hafta' ? 0.94 : trendRange === 'ay' ? 1.08 : 1.15;

  const avgDayValue =
    avgDayRange === 'gun'
      ? 3324
      : avgDayRange === 'hafta'
      ? 2849
      : avgDayRange === 'ay'
      ? 3110
      : 2980;

  const bestDayValue = Math.max(4333, state.todaySteps);
  const bestDayDate =
    state.todaySteps > 4333
      ? `5 ${t('home.decShort').toUpperCase()} 2026`
      : '29 NOV 2026';
  const bestPeriodSteps =
    bestRange === 'gun'
      ? bestDayValue
      : bestRange === 'hafta'
      ? Math.max(17962, state.weeklySteps.reduce((a, b) => a + b, 0))
      : allTimeTotalSteps;
  const bestPeriodLabel =
    bestRange === 'gun'
      ? bestDayDate
      : bestRange === 'hafta'
      ? t('ins.bestWeek')
      : bestRange === 'ay'
      ? t('ins.dec2026')
      : t('ins.year2026');

  const earnedAwards: AwardBadge[] = [
    {
      id: 'floors-2',
      title: t('ins.awFloors'),
      subtitle: `2 ${t('nav.days')}`,
      earned: true,
      progress: 1,
      icon: 'stairs',
      description: t('ins.awFloorsDesc'),
    },
    {
      id: 'goal-4x',
      title: t('ins.awGoalReached'),
      subtitle: state.todaySteps >= state.profile.dailyStepGoal ? '5×' : '4×',
      earned: true,
      progress: 1,
      icon: 'star',
      description: t('ins.awGoalReachedDesc'),
    },
    {
      id: 'steps-3d',
      title: t('ins.awStreak'),
      subtitle: `3 ${t('nav.days')}`,
      earned: true,
      progress: 1,
      icon: 'shoe',
      description: t('ins.awStreakDesc'),
    },
  ];

  const inProgressAwards: AwardBadge[] = [
    {
      id: '5k',
      title: t('ins.aw5k'),
      subtitle: `${formatNum(Math.min(5000, Math.max(4333, state.todaySteps)))} / ${formatNum(5000)}`,
      earned: state.todaySteps >= 5000,
      progress: Math.min(1, Math.max(4333, state.todaySteps) / 5000),
      icon: 'shoe',
      centerLabel: '5K',
      description: t('ins.aw5kDesc'),
    },
    {
      id: 'goal-200',
      title: t('ins.aw200'),
      subtitle: `${Math.min(200, Math.round((state.todaySteps / state.profile.dailyStepGoal) * 100))}% / 200%`,
      earned: state.todaySteps >= state.profile.dailyStepGoal * 2,
      progress: Math.min(1, state.todaySteps / (state.profile.dailyStepGoal * 2)),
      icon: 'target',
      centerLabel: '2×',
      description: t('ins.aw200Desc'),
    },
    {
      id: 'goal-300',
      title: t('ins.aw300'),
      subtitle: `${Math.min(300, Math.round((state.todaySteps / state.profile.dailyStepGoal) * 100))}% / 300%`,
      earned: state.todaySteps >= state.profile.dailyStepGoal * 3,
      progress: Math.min(1, state.todaySteps / (state.profile.dailyStepGoal * 3)),
      icon: 'target',
      centerLabel: '3×',
      description: t('ins.aw300Desc'),
    },
    {
      id: '10k',
      title: t('ins.aw10k'),
      subtitle: `${formatNum(Math.min(10000, Math.max(4333, state.todaySteps)))} / ${formatNum(10000)}`,
      earned: state.todaySteps >= 10000,
      progress: Math.min(1, Math.max(4333, state.todaySteps) / 10000),
      icon: 'shoe',
      centerLabel: '10K',
      description: t('ins.aw10kDesc'),
    },
    {
      id: '20k',
      title: t('ins.aw20k'),
      subtitle: `${formatNum(Math.min(20000, Math.max(4333, state.todaySteps)))} / ${formatNum(20000)}`,
      earned: state.todaySteps >= 20000,
      progress: Math.min(1, Math.max(4333, state.todaySteps) / 20000),
      icon: 'shoe',
      centerLabel: '20K',
      description: t('ins.aw20kDesc'),
    },
    {
      id: '1m',
      title: t('ins.aw1m'),
      subtitle: `${formatNum(allTimeTotalSteps)} / ${formatNum(1000000)}`,
      earned: allTimeTotalSteps >= 1000000,
      progress: Math.min(1, allTimeTotalSteps / 1000000),
      icon: 'milestone',
      centerLabel: '1M',
      description: t('ins.aw1mDesc'),
    },
  ];

  const intradayChart = useMemo(() => {
    const w = 360;
    const h = 132;
    const maxVal = Math.max(state.hourlyTypical[23], state.todaySteps, 2000);
    const toX = (i: number) => (i / 23) * w;
    const toY = (v: number) => h - 10 - (v / maxVal) * (h - 22);

    const typicalPath = state.hourlyTypical
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
      .join(' ');

    const todayPath = state.hourlyToday
      .map((v, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(v).toFixed(1)}`)
      .join(' ');

    const nowIdx = state.hourlyToday.length - 1;
    return {
      w,
      h,
      typicalPath,
      todayPath,
      nowX: toX(nowIdx),
      nowTodayY: toY(state.hourlyToday[nowIdx]),
      nowTypicalY: toY(state.hourlyTypical[nowIdx]),
      typicalNowVal: state.hourlyTypical[nowIdx],
    };
  }, [state.hourlyTypical, state.hourlyToday, state.todaySteps]);

  const MetricSelect = () => (
    <div className="relative">
      <select
        aria-label={metricLabel}
        value={metric}
        onChange={(e) => setMetric(e.target.value as InsightMetric)}
        className="appearance-none surface-subtle border border-[var(--border-hairline)] rounded-lg ps-2.5 pe-7 py-1 text-xs font-semibold cursor-pointer focus:outline-none focus:border-[var(--accent)]"
      >
        <option value="steps">{t('ins.metricSteps')}</option>
        <option value="distance">{t('ins.metricDistance')}</option>
        <option value="calories">{t('ins.metricCalories')}</option>
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] pointer-events-none absolute end-2 top-1/2 -translate-y-1/2" />
    </div>
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Top Bar with Segmented Switcher */}
      <header className="sticky top-0 z-20 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-[var(--bg-surface)]/70 backdrop-blur-xl border-b border-[var(--border-hairline)]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-10 h-10 rounded-full surface-card flex items-center justify-center font-display font-bold text-sm"
            aria-label={t('nav.settings')}
          >
            {state.profile.initials}
          </button>

          <div
            className="flex items-center p-1 rounded-xl surface-subtle border border-[var(--border-hairline)]"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'insights'}
              onClick={() => setSubTab('insights')}
              className={`min-h-[34px] px-4 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                subTab === 'insights'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('ins.insights')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'awards'}
              onClick={() => setSubTab('awards')}
              className={`min-h-[34px] px-4 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                subTab === 'awards'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('ins.awards')}
            </button>
          </div>

          <div className="w-10" />
        </div>
      </header>

      {subTab === 'insights' ? (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">{t('ins.insights')}</h1>
            <p className="text-sm text-[var(--text-muted)] mt-0.5">{t('ins.subtitle')}</p>
          </div>

          <button
            type="button"
            onClick={() => healthInput.current?.click()}
            className="w-full surface-card rounded-2xl p-4 flex items-center gap-3 text-start hover:border-[var(--accent)] transition-colors"
          >
            <span className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center surface-subtle" style={{ color: 'var(--accent)' }}>
              <FileUp className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{t('ins.importBanner')}</span>
              <span className="block text-xs text-[var(--text-muted)]">{t('ins.importFileFormat')}</span>
            </span>
          </button>
          <input ref={healthInput} type="file" accept=".xml,.json,application/xml,application/json"
            className="hidden" onChange={async (event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (!file) return;
              try {
                if (file.size > 30_000_000) {
                  importHealthExportFile('', file.name);
                  return;
                }
                importHealthExportFile(await file.text(), file.name);
              } catch {
                importHealthExportFile('', file.name);
              }
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. My Day */}
            <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[var(--text-secondary)]">
                  {t('ins.myDay')}
                </h2>
                <MetricSelect />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                    {t('nav.today')}
                  </p>
                  <p className="font-mono-num text-3xl font-bold mt-0.5">
                    {formatMetricVal(state.todaySteps)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {t('ins.typical')}
                  </p>
                  <p className="font-mono-num text-3xl font-bold text-[var(--text-muted)] mt-0.5">
                    {formatMetricVal(intradayChart.typicalNowVal)}
                  </p>
                </div>
              </div>

              <div>
                <svg
                  viewBox={`0 0 ${intradayChart.w} ${intradayChart.h}`}
                  className="w-full h-36 overflow-visible"
                >
                  <line
                    x1={0}
                    y1={intradayChart.h - 10}
                    x2={intradayChart.w}
                    y2={intradayChart.h - 10}
                    stroke="var(--border-hairline)"
                    strokeWidth={1}
                  />
                  <line
                    x1={intradayChart.nowX}
                    y1={6}
                    x2={intradayChart.nowX}
                    y2={intradayChart.h - 10}
                    stroke="var(--border-strong)"
                    strokeWidth={1.5}
                  />
                  <path
                    d={intradayChart.typicalPath}
                    fill="none"
                    stroke="var(--accent-gold)"
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                  <path
                    d={intradayChart.todayPath}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    style={{ filter: 'drop-shadow(0 0 6px var(--accent-glow))' }}
                  />
                  <circle
                    cx={intradayChart.nowX}
                    cy={intradayChart.nowTypicalY}
                    r={4}
                    fill="var(--bg-surface-solid)"
                    stroke="var(--accent-gold)"
                    strokeWidth={2.5}
                  />
                  <circle
                    cx={intradayChart.nowX}
                    cy={intradayChart.nowTodayY}
                    r={5}
                    fill="var(--bg-surface-solid)"
                    stroke="var(--accent)"
                    strokeWidth={3}
                  />
                </svg>
                <div className="flex items-center justify-between text-[11px] font-mono-num text-[var(--text-muted)] mt-1">
                  <span>0:00</span>
                  <span className="font-semibold text-[var(--text-primary)]">{nowTimeLabel}</span>
                  <span>24:00</span>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)]">
                {state.todaySteps >= intradayChart.typicalNowVal
                  ? t('ins.aheadMsg', {
                      diff: formatNum(state.todaySteps - intradayChart.typicalNowVal),
                    })
                  : t('ins.behindMsg', { metric: metricLabel.toLowerCase() })}
              </p>
            </section>

            {/* 2. Streaks */}
            <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[var(--text-secondary)]">
                  {t('ins.streaks')}
                </h2>
                <MetricSelect />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {t('ins.currentStreak')}
                  </p>
                  <p className="font-display text-3xl font-bold mt-0.5 tabular-nums">
                    {currentStreak} {t('nav.days')}
                  </p>
                </div>
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center"
                  style={{
                    backgroundColor: currentStreak > 0 ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                    color: currentStreak > 0 ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                >
                  <Footprints className="w-6 h-6" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-[11px] font-mono-num text-[var(--text-secondary)]">
                  <span>
                    {selectedStreakIdx === 29
                      ? t('nav.today')
                      : t('ins.daysAgo', { n: 29 - selectedStreakIdx })}
                  </span>
                  <span className="font-bold">
                    {formatMetricVal(state.thirtyDaySteps[selectedStreakIdx])}
                  </span>
                </div>
                <div className="h-24 flex items-end gap-1">
                  {state.thirtyDaySteps.map((val, idx) => {
                    const maxV = Math.max(4500, state.profile.dailyStepGoal * 1.4);
                    const pct = val > 0 ? Math.max(12, Math.min(100, (val / maxV) * 100)) : 8;
                    const hitGoal = val >= state.profile.dailyStepGoal;
                    const isSel = selectedStreakIdx === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedStreakIdx(idx)}
                        title={`${formatNum(val)} ${t('nav.stepUnit')}`}
                        className="flex-1 h-full flex items-end group"
                      >
                        <span
                          className="w-full rounded-full transition-all"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: isSel
                              ? 'var(--accent-gold)'
                              : hitGoal
                              ? 'var(--accent)'
                              : val > 0
                              ? 'var(--border-strong)'
                              : 'var(--bg-subtle)',
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
                  <span>{t('ins.last30Days')}</span>
                  <span>
                    {t('nav.goal')} {formatNum(state.profile.dailyStepGoal)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)]">
                {t('ins.streakSummary', {
                  current: currentStreak,
                  best: Math.max(3, currentStreak),
                })}
              </p>
            </section>

            {/* 3. Trends */}
            <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[var(--text-secondary)]">
                  {t('ins.trends')}
                </h2>
                <MetricSelect />
              </div>

              <div className="grid grid-cols-4 p-1 rounded-xl surface-subtle gap-1">
                {(
                  [
                    { id: '7g', label: t('ins.r7d') },
                    { id: 'hafta', label: t('ins.rWeek') },
                    { id: 'ay', label: t('ins.rMonth') },
                    { id: 'yil', label: t('ins.rYear') },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTrendRange(item.id)}
                    className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                      trendRange === item.id
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {t('ins.average')}
                  </p>
                  <p className="font-mono-num text-3xl font-bold mt-0.5">
                    {formatMetricVal(Math.round(weeklyAvg * trendScaleFactor))}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                  +{formatMetricVal(Math.round(weeklyAvg * trendScaleFactor))}
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>

              <div className="space-y-2">
                <div className="h-28 flex items-end gap-1.5 relative pt-4">
                  <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-emerald-500/50 pointer-events-none" />
                  {[0, 0, 0, 0, 0, 0, 0, ...state.weeklySteps].map((v, i) => {
                    const maxV = Math.max(4000, ...state.weeklySteps);
                    const pct = v > 0 ? Math.max(10, (v / maxV) * 100) : 7;
                    const isCurrent = i >= 7;
                    return (
                      <div
                        key={i}
                        className="flex-1 rounded-full transition-all"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: isCurrent ? '#10B981' : 'var(--border-strong)',
                          opacity: isCurrent ? 1 : 0.45,
                        }}
                      />
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 text-[11px] font-semibold text-center">
                  <span className="text-[var(--text-muted)]">{t('ins.prev7Days')}</span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {t('ins.last7Days')}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)]">
                {t('ins.trendSummary', {
                  val: formatMetricVal(Math.round(weeklyAvg * trendScaleFactor)),
                })}
              </p>
            </section>

            {/* 4. Average Day */}
            <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[var(--text-secondary)]">
                  {t('ins.avgDay')}
                </h2>
                <MetricSelect />
              </div>

              <div className="grid grid-cols-4 p-1 rounded-xl surface-subtle gap-1">
                {(
                  [
                    { id: 'gun', label: t('ins.rDay') },
                    { id: 'hafta', label: t('ins.rWeek') },
                    { id: 'ay', label: t('ins.rMonth') },
                    { id: 'yil', label: t('ins.rYear') },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAvgDayRange(item.id)}
                    className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                      avgDayRange === item.id
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {t('ins.average')}
                  </p>
                  <p className="font-mono-num text-3xl font-bold mt-0.5">
                    {formatMetricVal(avgDayValue)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {t('ins.bestHour')}
                  </p>
                  <p className="font-mono-num text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                    19:00
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[11px] font-mono-num">
                  <span className="text-[var(--text-secondary)]">
                    {t('ins.hourLabel', { hour: String(selectedAvgHour).padStart(2, '0') })} ·{' '}
                    <strong className="text-[var(--text-primary)]">
                      {formatMetricVal(state.hourlyAverageDist[selectedAvgHour])}
                      {metric === 'steps' ? ` ${t('nav.stepUnit')}` : ''}
                    </strong>
                  </span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                    <Trophy className="w-3 h-3" />
                    <span>{formatMetricVal(464)}</span>
                  </span>
                </div>
                <div className="h-24 flex items-end gap-1">
                  {state.hourlyAverageDist.map((val, h) => {
                    const pct = val > 0 ? Math.max(10, (val / 464) * 100) : 7;
                    const isSel = selectedAvgHour === h;
                    const isPeak = h === 19 || h === 18;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setSelectedAvgHour(h)}
                        title={`${h}:00 · ${val}`}
                        className="flex-1 h-full flex items-end"
                      >
                        <span
                          className="w-full rounded-full transition-all"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: isSel
                              ? 'var(--accent-gold)'
                              : val > 0
                              ? 'var(--accent)'
                              : 'var(--bg-subtle)',
                            opacity: isSel || isPeak ? 1 : val > 0 ? 0.55 : 0.7,
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
                  <span>0</span>
                  <span>6</span>
                  <span>12</span>
                  <span>18</span>
                  <span>23 · Ø 138</span>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)]">{t('ins.avgDaySummary')}</p>
            </section>

            {/* 5. All Time */}
            <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[var(--text-secondary)]">
                  {t('ins.allTime')}
                </h2>
                <MetricSelect />
              </div>

              <div className="grid grid-cols-2 p-1 rounded-xl surface-subtle gap-1">
                <button
                  type="button"
                  onClick={() => setAllTimeMode('totals')}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                    allTimeMode === 'totals'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {t('ins.totals')}
                </button>
                <button
                  type="button"
                  onClick={() => setAllTimeMode('averages')}
                  className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                    allTimeMode === 'averages'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {t('ins.averages')}
                </button>
              </div>

              <div>
                <p className="text-xs text-[var(--text-muted)] font-mono-num">2026</p>
                <p className="font-mono-num text-3xl font-bold mt-0.5">
                  {allTimeMode === 'totals'
                    ? formatMetricVal(allTimeTotalSteps)
                    : formatMetricVal(Math.round(allTimeTotalSteps / 7))}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div
                  className="flex-1 h-10 rounded-xl px-3.5 flex items-center justify-between font-mono-num text-sm font-bold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  <span>2026</span>
                  <Trophy className="w-4 h-4" />
                </div>
                <span className="font-mono-num text-sm font-bold shrink-0">
                  {allTimeMode === 'totals'
                    ? formatNum(allTimeTotalSteps)
                    : formatNum(Math.round(allTimeTotalSteps / 7))}
                </span>
              </div>

              <p className="text-xs text-[var(--text-secondary)]">
                {t('ins.allTimeSummary', { steps: formatNum(allTimeTotalSteps) })}
              </p>
            </section>

            {/* 6. Best Day */}
            <section className="surface-card rounded-3xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[var(--text-secondary)]">
                  {t('ins.bestDay')}
                </h2>
                <MetricSelect />
              </div>

              <div className="grid grid-cols-4 p-1 rounded-xl surface-subtle gap-1">
                {(
                  [
                    { id: 'gun', label: t('ins.rDay') },
                    { id: 'hafta', label: t('ins.rWeek') },
                    { id: 'ay', label: t('ins.rMonth') },
                    { id: 'yil', label: t('ins.rYear') },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setBestRange(item.id)}
                    className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                      bestRange === item.id
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-mono-num text-[var(--text-muted)]">
                    {bestPeriodLabel}
                  </p>
                  <p className="font-mono-num text-3xl font-bold mt-0.5">
                    {formatMetricVal(bestPeriodSteps)}
                  </p>
                </div>
                <HexBadge badge={earnedAwards[1]} size="sm" />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-mono-num text-[var(--text-secondary)]">
                  <span>
                    {t('ins.hourLabel', { hour: String(selectedBestHour).padStart(2, '0') })}
                  </span>
                  <span className="font-bold text-[var(--text-primary)]">
                    {formatMetricVal(state.bestDayHourlyDist[selectedBestHour])}
                    {metric === 'steps' ? ` ${t('nav.stepUnit')}` : ''}
                  </span>
                </div>
                <div className="h-24 flex items-end gap-1">
                  {state.bestDayHourlyDist.map((val, h) => {
                    const pct = val > 0 ? Math.max(10, (val / 610) * 100) : 7;
                    const isSel = selectedBestHour === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setSelectedBestHour(h)}
                        title={`${h}:00 · ${val}`}
                        className="flex-1 h-full flex items-end"
                      >
                        <span
                          className="w-full rounded-full transition-all"
                          style={{
                            height: `${pct}%`,
                            backgroundColor: isSel
                              ? 'var(--accent-gold)'
                              : val > 0
                              ? 'var(--accent)'
                              : 'var(--bg-subtle)',
                            opacity: isSel || val > 400 ? 1 : val > 0 ? 0.65 : 0.7,
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
                  <span>0</span>
                  <span>6</span>
                  <span>12</span>
                  <span>18</span>
                  <span>23 · Ø 180</span>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)]">
                {t('ins.bestSummary', {
                  period: bestPeriodLabel,
                  val: `${formatMetricVal(bestPeriodSteps)}${
                    metric === 'steps' ? ` ${t('nav.stepUnit')}` : ''
                  }`,
                })}
              </p>
            </section>
          </div>
        </div>
      ) : (
        /* AWARDS SUB-TAB */
        <div className="space-y-7">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight">{t('ins.awards')}</h1>
            <p className="text-sm text-[var(--text-muted)] mt-0.5">{t('ins.awardsSubtitle')}</p>
          </div>

          <section className="space-y-4">
            <h2 className="font-display text-base font-bold text-[var(--text-secondary)]">
              {t('ins.recent')}
            </h2>

            <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {earnedAwards.map((badge) => (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => setSelectedAward(badge)}
                  className="surface-card rounded-2xl p-4 flex flex-col items-center text-center gap-2 hover:border-[var(--accent)] transition-colors"
                >
                  <HexBadge badge={badge} />
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[var(--text-primary)]">{badge.title}</p>
                    <p className="text-[11px] font-mono-num text-[var(--text-muted)]">
                      {badge.subtitle}
                    </p>
                  </div>
                </button>
              ))}
              {showAllAwards &&
                [
                  {
                    id: 'first-walk',
                    title: t('ins.awFirstWalk'),
                    subtitle: t('ins.completed'),
                    earned: true,
                    progress: 1,
                    icon: 'shoe' as const,
                    description: t('ins.awFirstWalkDesc'),
                  },
                  {
                    id: 'weekend-mover',
                    title: t('ins.awWeekend'),
                    subtitle: '1×',
                    earned: true,
                    progress: 1,
                    icon: 'star' as const,
                    description: t('ins.awWeekendDesc'),
                  },
                ].map((extra) => (
                  <button
                    key={extra.id}
                    type="button"
                    onClick={() => setSelectedAward(extra)}
                    className="surface-card rounded-2xl p-4 flex flex-col items-center text-center gap-2 hover:border-[var(--accent)] transition-colors"
                  >
                    <HexBadge badge={extra} />
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold">{extra.title}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{extra.subtitle}</p>
                    </div>
                  </button>
                ))}
            </div>

            <button
              type="button"
              onClick={() => setShowAllAwards((v) => !v)}
              className="w-full min-h-[46px] rounded-2xl surface-card hover:border-[var(--border-strong)] text-xs font-semibold transition-colors"
              style={{ color: 'var(--accent)' }}
            >
              {showAllAwards ? t('ins.showLess') : t('ins.showAll')}
            </button>
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-base font-bold text-[var(--text-secondary)]">
              {t('ins.inProgress')}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {inProgressAwards.map((badge) => (
                <button
                  key={badge.id}
                  type="button"
                  onClick={() => setSelectedAward(badge)}
                  className="surface-card rounded-2xl p-4 flex flex-col items-center text-center gap-2.5 hover:border-[var(--border-strong)] transition-colors"
                >
                  <HexBadge badge={badge} />
                  <p className="text-xs font-bold text-[var(--text-primary)]">{badge.title}</p>
                  <div className="w-full h-1.5 rounded-full surface-subtle overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.max(5, Math.round(badge.progress * 100))}%`,
                        backgroundColor: badge.earned ? 'var(--accent)' : 'var(--text-primary)',
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                    {Math.round(badge.progress * 100)}%
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Award Detail Modal */}
      {selectedAward && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedAward(null)}
        >
          <div
            className="surface-card rounded-3xl max-w-sm w-full p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedAward(null)}
                className="w-9 h-9 rounded-xl surface-subtle flex items-center justify-center"
                aria-label={t('nav.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <HexBadge badge={selectedAward} size="lg" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-xl font-bold">{selectedAward.title}</h3>
              <p className="text-xs font-mono-num text-[var(--text-muted)]">
                {selectedAward.earned ? t('ins.earned') : t('ins.inProgress')} ·{' '}
                {selectedAward.subtitle}
              </p>
            </div>
            <p className="text-sm text-[var(--text-secondary)]">{selectedAward.description}</p>
            {!selectedAward.earned && (
              <div className="flex items-center justify-center gap-1.5 text-xs text-[var(--text-muted)]">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {t('ins.completedPct', { pct: Math.round(selectedAward.progress * 100) })}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
