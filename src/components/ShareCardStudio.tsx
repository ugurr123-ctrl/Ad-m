import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Download,
  EyeOff,
  Image as ImageIcon,
  Layout,
  Plus,
  Share2,
  Type,
  X,
} from 'lucide-react';
import { computeDerivedMetrics, useApp } from '../store/AppContext';

interface ShareCardStudioProps {
  open: boolean;
  onClose: () => void;
}

interface BackdropPreset {
  id: string;
  name: string;
  bgGradient: string;
  canvasStops: [string, string, string];
  textColor: string;
  isLight?: boolean;
}

const BACKDROPS: BackdropPreset[] = [
  {
    id: 'coastal-morning',
    name: 'Coastal Jade',
    bgGradient: 'linear-gradient(155deg, #0D2D34 0%, #14827B 54%, #D9A773 100%)',
    canvasStops: ['#0D2D34', '#14827B', '#D9A773'],
    textColor: '#F6F8F7',
  },
  {
    id: 'vermilion-dusk',
    name: 'Vermilion Dusk',
    bgGradient: 'linear-gradient(160deg, #1E1310 0%, #8C2D19 52%, #E5482B 100%)',
    canvasStops: ['#1E1310', '#8C2D19', '#E5482B'],
    textColor: '#FFFFFF',
  },
  {
    id: 'alpine-mist',
    name: 'Alpine Mist',
    bgGradient: 'linear-gradient(155deg, #16221C 0%, #2D4A3E 55%, #6A8E7F 100%)',
    canvasStops: ['#16221C', '#2D4A3E', '#6A8E7F'],
    textColor: '#FFFFFF',
  },
  {
    id: 'asphalt-night',
    name: 'Midnight Track',
    bgGradient: 'linear-gradient(160deg, #0D0F12 0%, #1C222B 60%, #2F3A4A 100%)',
    canvasStops: ['#0D0F12', '#1C222B', '#2F3A4A'],
    textColor: '#FFFFFF',
  },
  {
    id: 'chalk-editorial',
    name: 'Chalk Studio',
    bgGradient: 'linear-gradient(155deg, #F5F6F2 0%, #E7EAE1 60%, #D9DDD0 100%)',
    canvasStops: ['#F5F6F2', '#E7EAE1', '#D9DDD0'],
    textColor: '#141715',
    isLight: true,
  },
  {
    id: 'cobalt-horizon',
    name: 'Cobalt Horizon',
    bgGradient: 'linear-gradient(160deg, #0F1D40 0%, #1D4ED8 55%, #60A5FA 100%)',
    canvasStops: ['#0F1D40', '#1D4ED8', '#60A5FA'],
    textColor: '#FFFFFF',
  },
  {
    id: 'sunset-track',
    name: 'Sunset Glow',
    bgGradient: 'linear-gradient(160deg, #3B1826 0%, #9D174D 50%, #F59E0B 100%)',
    canvasStops: ['#3B1826', '#9D174D', '#F59E0B'],
    textColor: '#FFFFFF',
  },
  {
    id: 'obsidian-minimal',
    name: 'Pure Obsidian',
    bgGradient: 'linear-gradient(160deg, #0B0D0C 0%, #141917 100%)',
    canvasStops: ['#0B0D0C', '#141917', '#1D2421'],
    textColor: '#FFFFFF',
  },
];

export const ShareCardStudio: React.FC<ShareCardStudioProps> = ({ open, onClose }) => {
  const { state, lang, t, formatNum, showToast } = useApp();
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('today');
  const [bgIndex, setBgIndex] = useState(0);
  const [layoutMode, setLayoutMode] = useState<'dial' | 'editorial' | 'strip'>('dial');
  const [monoNumbers, setMonoNumbers] = useState(false);
  const [hideBackdrop, setHideBackdrop] = useState(false);
  const [showExtraMetrics, setShowExtraMetrics] = useState(false);
  const [copied, setCopied] = useState(false);

  const steps = useMemo(() => {
    if (period === 'today') return state.todaySteps;
    if (period === 'week') return state.weeklySteps.reduce((a, b) => a + b, 0);
    return state.allTimeBaseSteps + state.todaySteps;
  }, [period, state.todaySteps, state.weeklySteps, state.allTimeBaseSteps]);

  const goal =
    period === 'today'
      ? state.profile.dailyStepGoal
      : period === 'week'
      ? state.profile.dailyStepGoal * 7
      : state.profile.dailyStepGoal * 30;

  const metrics = computeDerivedMetrics(steps, state.profile, state.settings.unitSystem, lang);
  const ratio = Math.min(1, steps / Math.max(1, goal));
  const preset = BACKDROPS[bgIndex];
  const labelText =
    period === 'today'
      ? t('share.todaySteps')
      : period === 'week'
      ? t('share.weekSteps')
      : t('share.monthSteps');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const activeAccent =
      getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#14827B';

    if (hideBackdrop) {
      ctx.fillStyle = '#141715';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, preset.canvasStops[0]);
      grad.addColorStop(0.55, preset.canvasStops[1]);
      grad.addColorStop(1, preset.canvasStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const fg = hideBackdrop ? '#FFFFFF' : preset.textColor;
    const numFontFamily = monoNumbers ? 'monospace' : 'Georgia, serif';
    const cx = 540;
    const cy = 840;

    if (layoutMode === 'dial') {
      ctx.beginPath();
      ctx.arc(cx, cy, 310, 0, Math.PI * 2);
      ctx.strokeStyle =
        preset.isLight && !hideBackdrop ? 'rgba(20,23,21,0.12)' : 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 38;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 310, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.04, ratio));
      ctx.strokeStyle = activeAccent;
      ctx.lineWidth = 38;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.font = '600 44px sans-serif';
      ctx.fillText(labelText, cx, cy - 110);

      ctx.font = `800 156px ${numFontFamily}`;
      ctx.fillText(formatNum(steps), cx, cy + 45);

      ctx.font = '500 40px sans-serif';
      ctx.fillText(
        `${metrics.distanceDisplay} ${metrics.distanceUnit} · ${metrics.minutes} ${t('nav.minutes')}`,
        cx,
        cy + 140
      );

      if (showExtraMetrics) {
        ctx.font = '500 34px sans-serif';
        ctx.fillText(
          `${(metrics.kcal===null ? '—' : formatNum(metrics.kcal))} kcal · ${state.todayFloors} ${t('nav.floorUnit')}`,
          cx,
          cy + 205
        );
      }
    } else if (layoutMode === 'editorial') {
      ctx.fillStyle = 'rgba(0,0,0,0.24)';
      ctx.fillRect(110, 560, 860, 540);

      ctx.fillStyle = fg;
      ctx.textAlign = 'left';
      ctx.font = '600 42px sans-serif';
      ctx.fillText(labelText, 170, 660);

      ctx.font = `800 168px ${numFontFamily}`;
      ctx.fillText(formatNum(steps), 170, 845);

      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(170, 910, 740, 22);
      ctx.fillStyle = activeAccent;
      ctx.fillRect(170, 910, Math.max(40, 740 * ratio), 22);

      ctx.fillStyle = fg;
      ctx.font = '500 38px sans-serif';
      const extra = showExtraMetrics && metrics.kcal !== null ? ` · ${(metrics.kcal===null ? '—' : formatNum(metrics.kcal))} kcal` : '';
      ctx.fillText(
        `${metrics.distanceDisplay} ${metrics.distanceUnit} · ${metrics.minutes} ${t(
          'nav.minShort'
        )}${extra}`,
        170,
        1015
      );
    } else {
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.font = '600 48px sans-serif';
      ctx.fillText(labelText, cx, cy - 110);

      ctx.font = `800 190px ${numFontFamily}`;
      ctx.fillText(formatNum(steps), cx, cy + 75);

      ctx.font = '500 42px sans-serif';
      const extra = showExtraMetrics && metrics.kcal !== null ? ` · ${(metrics.kcal===null ? '—' : formatNum(metrics.kcal))} kcal` : '';
      ctx.fillText(
        `${metrics.distanceDisplay} ${metrics.distanceUnit} · ${metrics.minutes} ${t(
          'nav.minShort'
        )}${extra}`,
        cx,
        cy + 175
      );
    }

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.font = '800 46px sans-serif';
    ctx.fillText('ADIMRİTİM', cx, 1380);

    const link = document.createElement('a');
    link.download = `stepstamp-${period}-${steps}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast(t('share.pngDownloaded'));
  };

  const handleCopyText = async () => {
    const text = `StepStamp · ${labelText}: ${formatNum(steps)} ${t('nav.stepUnit')} (${
      metrics.distanceDisplay
    } ${metrics.distanceUnit}, ${metrics.minutes} ${t('nav.minShort')}, ${metrics.kcal??'—'} kcal)`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast(t('share.copied'));
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(t('share.copyReady'));
    }
  };

  const handleNativeShare = async () => {
    const text = `StepStamp · ${labelText}: ${formatNum(steps)} ${t('nav.stepUnit')} (${
      metrics.distanceDisplay
    } ${metrics.distanceUnit}, ${metrics.minutes} ${t('nav.minutes')})`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'StepStamp', text });
        return;
      } catch {
        // Fallback to copy
      }
    }
    handleCopyText();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[420px] h-[90vh] max-h-[820px] rounded-3xl overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Card Artistic Canvas */}
        <div
          className="relative flex-1 flex flex-col justify-between p-5 transition-all duration-300"
          style={{
            background: hideBackdrop ? '#121513' : preset.bgGradient,
            color: hideBackdrop ? '#FFFFFF' : preset.textColor,
          }}
        >
          {!hideBackdrop && (
            <svg
              viewBox="0 0 400 700"
              className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
              preserveAspectRatio="none"
            >
              <path
                d="M -20 140 Q 110 90 220 170 T 430 140"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M -20 260 Q 140 210 260 290 T 430 250"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
              />
              <path
                d="M -20 520 Q 120 460 240 540 T 430 500"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
          )}

          {/* Top Bar Controls */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-black/25 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/40 transition-colors"
              aria-label={t('nav.close')}
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative">
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as 'today' | 'week' | 'month')}
                aria-label={labelText}
                className="appearance-none bg-black/25 backdrop-blur-md text-white text-xs font-semibold ps-4 pe-8 py-2.5 rounded-full cursor-pointer focus:outline-none"
              >
                <option value="today" className="text-black">
                  {t('nav.today')}
                </option>
                <option value="week" className="text-black">
                  {t('nav.thisWeek')}
                </option>
                <option value="month" className="text-black">
                  {t('nav.thisMonth')}
                </option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-white pointer-events-none absolute end-3 top-1/2 -translate-y-1/2" />
            </div>

            <button
              type="button"
              onClick={() =>
                setLayoutMode((m) =>
                  m === 'dial' ? 'editorial' : m === 'editorial' ? 'strip' : 'dial'
                )
              }
              className="w-10 h-10 rounded-full bg-black/25 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/40 transition-colors"
            >
              <Layout className="w-4 h-4" />
            </button>
          </div>

          {/* Right Vertical Studio Controls */}
          <div className="absolute end-4 top-20 z-10 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setBgIndex((i) => (i + 1) % BACKDROPS.length)}
              className="w-10 h-10 rounded-full bg-black/25 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/40 transition-colors"
            >
              <ImageIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMonoNumbers((v) => !v)}
              className="w-10 h-10 rounded-full bg-black/25 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/40 transition-colors"
            >
              <Type className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setHideBackdrop((v) => !v)}
              className="w-10 h-10 rounded-full bg-black/25 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/40 transition-colors"
            >
              <EyeOff className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowExtraMetrics((v) => !v)}
              className="w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {/* Center Share Visual */}
          <div className="relative z-10 my-auto flex flex-col items-center text-center px-4">
            {layoutMode === 'dial' && (
              <div className="relative w-64 h-64 rounded-full bg-black/20 backdrop-blur-md flex flex-col items-center justify-center p-6">
                <svg viewBox="0 0 220 220" className="absolute inset-0 w-full h-full -rotate-90">
                  <circle
                    cx="110"
                    cy="110"
                    r="96"
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity={0.22}
                    strokeWidth={14}
                  />
                  <circle
                    cx="110"
                    cy="110"
                    r="96"
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth={14}
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 96}
                    strokeDashoffset={2 * Math.PI * 96 * (1 - Math.max(0.04, ratio))}
                  />
                </svg>
                <span className="text-xs font-medium opacity-85">{labelText}</span>
                <span
                  className={`${
                    monoNumbers ? 'font-mono-num' : 'font-display'
                  } text-5xl font-extrabold tracking-tight my-1.5 tabular-nums`}
                >
                  {formatNum(steps)}
                </span>
                <span className="text-xs font-medium opacity-90 tabular-nums">
                  {metrics.distanceDisplay} {metrics.distanceUnit} · {metrics.minutes}{' '}
                  {t('nav.minutes')}
                </span>
                {showExtraMetrics && (
                  <span className="text-[11px] opacity-80 mt-1.5 font-mono-num">
                    {(metrics.kcal===null ? '—' : formatNum(metrics.kcal))} kcal · {state.todayFloors} {t('nav.floorUnit')}
                  </span>
                )}
              </div>
            )}

            {layoutMode === 'editorial' && (
              <div className="w-full rounded-3xl bg-black/25 backdrop-blur-md p-6 text-start space-y-4">
                <p className="text-xs font-semibold opacity-80">{labelText}</p>
                <p
                  className={`${
                    monoNumbers ? 'font-mono-num' : 'font-display'
                  } text-6xl font-extrabold tracking-tight leading-none tabular-nums`}
                >
                  {formatNum(steps)}
                </p>
                <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(5, ratio * 100)}%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>
                <div className="flex justify-between text-xs font-mono-num opacity-90">
                  <span>
                    {metrics.distanceDisplay} {metrics.distanceUnit}
                  </span>
                  <span>
                    {metrics.minutes} {t('nav.minutes')}
                  </span>
                  {showExtraMetrics && <span>{(metrics.kcal===null ? '—' : formatNum(metrics.kcal))} kcal</span>}
                </div>
              </div>
            )}

            {layoutMode === 'strip' && (
              <div className="space-y-3">
                <p className="text-sm font-semibold opacity-85">{labelText}</p>
                <p
                  className={`${
                    monoNumbers ? 'font-mono-num' : 'font-display'
                  } text-7xl font-extrabold tracking-tight leading-none tabular-nums`}
                >
                  {formatNum(steps)}
                </p>
                <p className="text-sm font-medium opacity-90 font-mono-num">
                  {metrics.distanceDisplay} {metrics.distanceUnit} · {metrics.minutes}{' '}
                  {t('nav.minShort')}
                  {showExtraMetrics ? ` · ${(metrics.kcal===null ? '—' : formatNum(metrics.kcal))} kcal` : ''}
                </p>
              </div>
            )}

            <p className="font-display font-extrabold tracking-[0.18em] text-sm mt-7 opacity-90">
              ADIMRİTİM
            </p>
            <p className="text-[11px] opacity-70 mt-1">{preset.name}</p>
          </div>

          {/* Background Dot Pager */}
          <div className="relative z-10 flex items-center justify-center">
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-black/25 backdrop-blur-md">
              {BACKDROPS.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setBgIndex(i);
                    setHideBackdrop(false);
                  }}
                  aria-label={b.name}
                  className={`h-2 rounded-full transition-all ${
                    i === bgIndex ? 'w-5 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="bg-[var(--bg-surface)] p-4 flex items-center gap-2.5 border-t border-[var(--border-hairline)]">
          <button
            type="button"
            onClick={handleCopyText}
            title={t('set.copyText')}
            className="w-12 h-12 rounded-2xl surface-subtle flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--border-hairline)] transition-colors shrink-0"
          >
            {copied ? <Check className="w-5 h-5 text-emerald-500" /> : <Copy className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            title="PNG"
            className="w-12 h-12 rounded-2xl surface-subtle flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--border-hairline)] transition-colors shrink-0"
          >
            <Download className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNativeShare}
            className="flex-1 min-h-[48px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
          >
            <Share2 className="w-4 h-4" />
            <span>{t('nav.share')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
