import React from 'react';
import { useApp } from '../store/AppContext';

interface StepDialProps {
  steps: number;
  unavailable?: boolean;
  goal: number;
  periodLabel: string;
  isWalkingLive?: boolean;
}

export const StepDial: React.FC<StepDialProps> = ({
  steps,
  unavailable = false,
  goal,
  periodLabel,
  isWalkingLive = false,
}) => {
  const { t, formatNum } = useApp();
  const ratio = Math.min(1, goal > 0 ? steps / goal : 0);
  const pct = Math.round((steps / Math.max(1, goal)) * 100);

  // 240-degree twin-rail compass cadence arc (start 150deg -> sweep 240deg)
  const size = 264;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 104;
  const innerRadius = 86;
  const startAngle = 150;
  const sweepAngle = 240;

  const polarToCartesian = (angleDeg: number, r: number) => {
    const rad = (angleDeg * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const describeArc = (startDeg: number, endDeg: number, r: number) => {
    const start = polarToCartesian(startDeg, r);
    const end = polarToCartesian(endDeg, r);
    const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
    return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
  };

  const trackPath = describeArc(startAngle, startAngle + sweepAngle, radius);
  const innerTrackPath = describeArc(startAngle, startAngle + sweepAngle, innerRadius);
  const progressEnd = startAngle + Math.max(2, sweepAngle * ratio);
  const progressPath = describeArc(startAngle, progressEnd, radius);
  const tipPos = polarToCartesian(progressEnd, radius);

  // 40 crisp outer cadence ticks
  const ticks = Array.from({ length: 41 }).map((_, idx) => {
    const tRatio = idx / 40;
    const angle = startAngle + sweepAngle * tRatio;
    const isMajor = idx % 8 === 0;
    const innerR = isMajor ? radius + 11 : radius + 14;
    const outerR = radius + 18;
    const p1 = polarToCartesian(angle, innerR);
    const p2 = polarToCartesian(angle, outerR);
    const filled = tRatio <= ratio;
    return { p1, p2, isMajor, filled };
  });

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      <svg
        width={size}
        height={size - 22}
        viewBox={`0 0 ${size} ${size - 22}`}
        className="overflow-visible"
        role="img"
        aria-label={`${periodLabel}: ${(unavailable ? '—' : formatNum(steps))} ${t('nav.stepUnit')}, ${t('nav.goalLower')} ${formatNum(goal)}`}
      >
        <defs>
          <linearGradient id="dialCadenceGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="72%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-gold)" />
          </linearGradient>
        </defs>

        {/* Outer precision ticks */}
        {ticks.map((tick, idx) => (
          <line
            key={idx}
            x1={tick.p1.x}
            y1={tick.p1.y}
            x2={tick.p2.x}
            y2={tick.p2.y}
            stroke={tick.filled ? 'var(--accent)' : 'var(--border-strong)'}
            strokeWidth={tick.isMajor ? 2 : 1.1}
            strokeLinecap="round"
            opacity={tick.filled ? 0.85 : 0.36}
          />
        ))}

        {/* Inner dashed pace cadence rail */}
        <path
          d={innerTrackPath}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth={1.5}
          strokeDasharray="3 6"
          strokeLinecap="round"
          opacity={0.5}
        />

        {/* Background arc track */}
        <path
          d={trackPath}
          fill="none"
          stroke="var(--bg-subtle)"
          strokeWidth={12}
          strokeLinecap="round"
        />

        {/* Active progress arc */}
        <path
          d={progressPath}
          fill="none"
          stroke="url(#dialCadenceGrad)"
          strokeWidth={12}
          strokeLinecap="round"
          className="transition-all duration-300"
          style={{ filter: 'drop-shadow(0 0 8px var(--accent-glow))' }}
        />

        {/* Compass endpoint marker */}
        <circle
          cx={tipPos.x}
          cy={tipPos.y}
          r={5.5}
          fill="var(--bg-surface-solid)"
          stroke="var(--accent)"
          strokeWidth={3}
        />
      </svg>

      {/* Center Readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pb-3 text-center pointer-events-none">
        <span
          className="text-xs font-semibold tracking-wide"
          style={{ color: 'var(--accent)' }}
        >
          {periodLabel}
        </span>
        <span className="font-display font-bold text-5xl sm:text-[54px] tracking-tight leading-none mt-1.5 tabular-nums text-[var(--text-primary)]">
          {(unavailable ? '—' : formatNum(steps))}
        </span>
        <span className="text-xs text-[var(--text-muted)] mt-2 tabular-nums">
          {formatNum(goal)} {t('nav.goalLower')} ·{' '}
          <strong className="text-[var(--text-primary)]">{unavailable ? '—' : `${pct}%`}</strong>
        </span>
        {isWalkingLive && (
          <span className="mt-2 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            {t('dial.liveActive')}
          </span>
        )}
      </div>
    </div>
  );
};
