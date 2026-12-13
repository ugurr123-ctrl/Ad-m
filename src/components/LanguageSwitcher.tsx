import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { getLanguageMeta, LANGUAGES } from '../i18n';
import { useApp } from '../store/AppContext';

interface LanguageSwitcherProps {
  compact?: boolean;
  align?: 'left' | 'right';
  dropUp?: boolean;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  compact = false,
  align = 'right',
  dropUp = false,
}) => {
  const { lang, setLanguage, t } = useApp();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const current = getLanguageMeta(lang);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('nav.selectLanguage')}
        aria-expanded={open}
        className={
          compact
            ? 'min-h-[38px] px-2.5 rounded-xl surface-card hover:border-[var(--border-strong)] flex items-center gap-1.5 text-xs font-semibold transition-colors'
            : 'w-full min-h-[42px] px-3 rounded-2xl surface-subtle hover:bg-[var(--border-hairline)]/60 flex items-center justify-between gap-2 text-xs font-semibold transition-colors'
        }
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Globe className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <span className="truncate">{compact ? current.shortCode : current.nativeName}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t('nav.selectLanguage')}
          className={`absolute z-50 w-48 max-h-[70vh] overflow-y-auto rounded-2xl bg-[var(--bg-surface-solid)] border border-[var(--border-hairline)] shadow-xl p-1.5 space-y-0.5 ${
            dropUp ? 'bottom-full mb-2' : 'top-full mt-2'
          } ${align === 'right' ? 'end-0' : 'start-0'}`}
        >
          {LANGUAGES.map((item) => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setLanguage(item.code);
                  setOpen(false);
                }}
                className={`w-full min-h-[38px] px-3 rounded-xl flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'surface-subtle text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="font-mono-num text-[10px] text-[var(--text-muted)] w-5 text-start">
                    {item.shortCode}
                  </span>
                  <span>{item.nativeName}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
