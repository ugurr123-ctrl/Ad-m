import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Flag,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { translateChallengeLabel, translateChallengeTitle } from '../i18n';
import { QuickActionType } from '../types';

interface ExploreViewProps {
  onOpenSettings: () => void;
  onOpenAction: (action: QuickActionType) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  onOpenSettings,
  onOpenAction,
}) => {
  const {
    state,
    lang,
    t,
    formatNum,
    toggleChallengeStart,
    toggleWeeklyChallengeDay,
    updateChallengeTarget,
    showToast,
  } = useApp();

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const weekLetters = [
    t('day.satShort'),
    t('day.sunShort'),
    t('day.monShort'),
    t('day.tueShort'),
    t('day.wedShort'),
    t('day.thuShort'),
    t('day.friShort'),
  ];

  const filteredChallenges = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return state.challenges;
    return state.challenges.filter((c) => {
      const localTitle = translateChallengeTitle(lang, c.id, c.target, c.title).toLowerCase();
      const localLabel = translateChallengeLabel(lang, c.type, c.label).toLowerCase();
      return (
        localTitle.includes(q) ||
        localLabel.includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.label.toLowerCase().includes(q)
      );
    });
  }, [state.challenges, query, lang]);

  return (
    <div className="space-y-7 pb-8">
      {/* Sticky Top Header */}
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

          <h1 className="font-display text-lg font-bold tracking-tight">{t('exp.title')}</h1>

          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              if (searchOpen) setQuery('');
            }}
            className="min-w-[44px] min-h-[44px] rounded-xl surface-card flex items-center justify-center hover:border-[var(--border-strong)] transition-colors"
            aria-label={t('nav.search')}
          >
            {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
        </div>

        {searchOpen && (
          <div className="max-w-7xl mx-auto pt-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('exp.searchPlaceholder')}
              autoFocus
              className="w-full min-h-[44px] px-4 rounded-xl surface-card text-sm focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
        )}
      </header>

      {/* Personal Challenges Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {t('exp.challengesTitle')}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">{t('exp.challengesSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenAction('createChallenge')}
            className="min-h-[40px] px-3.5 rounded-xl surface-card hover:border-[var(--border-strong)] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
            <span>{t('exp.newChallenge')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredChallenges.map((challenge) => {
            const pct = Math.min(
              100,
              Math.round((challenge.currentProgress / Math.max(1, challenge.target)) * 100)
            );
            const marks =
              challenge.type === 'monthly'
                ? [0, 0.25, 0.5, 0.75, 1].map((m) =>
                    m === 0
                      ? '0'
                      : `${formatNum((challenge.target * m) / 1000, m % 0.5 === 0 ? 0 : 1)}K`
                  )
                : null;
            const localLabel = translateChallengeLabel(lang, challenge.type, challenge.label);
            const localTitle = translateChallengeTitle(
              lang,
              challenge.id,
              challenge.target,
              challenge.title
            );

            return (
              <div
                key={challenge.id}
                className="surface-card rounded-3xl p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  {/* Top row: Label & Target dropdown */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      {localLabel}
                    </span>

                    {challenge.targetOptions.length > 1 ? (
                      <div className="relative">
                        <select
                          aria-label={localLabel}
                          value={challenge.target}
                          onChange={(e) =>
                            updateChallengeTarget(challenge.id, Number(e.target.value))
                          }
                          className="appearance-none surface-subtle border border-[var(--border-hairline)] rounded-lg ps-2.5 pe-7 py-1 text-xs font-mono-num font-semibold text-[var(--text-primary)] cursor-pointer focus:outline-none focus:border-[var(--accent)]"
                        >
                          {challenge.targetOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt >= 1000 ? `${opt / 1000}K` : opt}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] pointer-events-none absolute end-2 top-1/2 -translate-y-1/2" />
                      </div>
                    ) : (
                      <span className="text-xs font-mono-num font-semibold text-[var(--text-muted)]">
                        {formatNum(challenge.target)}
                      </span>
                    )}
                  </div>

                  {/* Challenge Title */}
                  <h3 className="font-display text-lg font-bold leading-snug">{localTitle}</h3>

                  {/* Visual Progress Indicator */}
                  {challenge.type === 'weekly' && challenge.daysCompleted ? (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-7 gap-2">
                        {weekLetters.map((letter, idx) => {
                          const done = challenge.daysCompleted?.[idx];
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                toggleWeeklyChallengeDay(challenge.id, idx);
                                showToast(done ? t('exp.dayUnchecked') : t('exp.dayCompleted'));
                              }}
                              className="flex flex-col items-center gap-1.5 group"
                            >
                              <span className="text-[11px] font-medium text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                                {letter}
                              </span>
                              <div
                                className={`w-full h-8 rounded-lg flex items-center justify-center border transition-all ${
                                  done
                                    ? 'border-transparent'
                                    : 'surface-subtle border-[var(--border-hairline)] group-hover:border-[var(--accent)]'
                                }`}
                                style={
                                  done
                                    ? {
                                        backgroundColor: 'var(--accent)',
                                        color: 'var(--accent-contrast)',
                                      }
                                    : undefined
                                }
                              >
                                {done && <Check className="w-3.5 h-3.5" />}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] font-mono-num">
                        {t('exp.daysDone', {
                          done: challenge.daysCompleted.filter(Boolean).length,
                        })}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      {marks && (
                        <div className="flex justify-between text-[11px] font-mono-num text-[var(--text-muted)]">
                          {marks.map((m, i) => (
                            <span key={i}>{m}</span>
                          ))}
                        </div>
                      )}
                      <div className="h-3.5 rounded-full surface-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.max(4, pct)}%`,
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                      </div>
                      <p className="text-xs text-[var(--text-muted)] font-mono-num">
                        {formatNum(challenge.currentProgress)} / {formatNum(challenge.target)}{' '}
                        {t('nav.stepUnit')} ({pct}%)
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    toggleChallengeStart(challenge.id);
                    showToast(
                      challenge.started
                        ? t('exp.paused', { label: localLabel })
                        : t('exp.started', { label: localLabel })
                    );
                  }}
                  className={`w-full min-h-[46px] rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                    challenge.started
                      ? 'surface-subtle text-[var(--text-primary)] border border-[var(--accent)]'
                      : ''
                  }`}
                  style={
                    !challenge.started
                      ? { backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }
                      : undefined
                  }
                >
                  {challenge.started ? (
                    <>
                      <Flag className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                      <span>{t('exp.inProgress')}</span>
                    </>
                  ) : (
                    <span>{t('exp.startChallenge')}</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
