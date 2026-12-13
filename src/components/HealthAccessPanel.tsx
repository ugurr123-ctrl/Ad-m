import React, { useRef } from 'react';
import { Activity, ArrowLeftRight, Flame, Heart, ShieldCheck, Upload } from 'lucide-react';
import { translateHealthPermission } from '../i18n';
import { useApp } from '../store/AppContext';

interface HealthAccessPanelProps {
  onConfirm: () => void;
  onDeny?: () => void;
  compact?: boolean;
}

export const HealthAccessPanel: React.FC<HealthAccessPanelProps> = ({
  onConfirm,
  onDeny,
  compact = false,
}) => {
  const { state, lang, t, toggleHealthPermission, toggleAllHealthPermissions, importHealthExportFile } =
    useApp();
  const healthFileRef = useRef<HTMLInputElement>(null);
  const enabledCount = state.healthPermissions.filter((p) => p.enabled).length;
  const allSelected = enabledCount === state.healthPermissions.length;

  const activityItems = state.healthPermissions.filter((p) => p.category === 'activity');
  const detailItems = state.healthPermissions.filter((p) => p.category === 'details');

  const handleHealthFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importHealthExportFile(reader.result, file.name);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Dual Bridge Graphic */}
      <div className="flex items-center justify-center gap-4 pt-1">
        <div className="w-14 h-14 rounded-2xl surface-card flex items-center justify-center shadow-xs">
          <Heart className="w-7 h-7 text-rose-500 fill-rose-500" />
        </div>
        <ArrowLeftRight className="w-5 h-5 text-[var(--text-muted)]" />
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center font-display font-bold text-lg shadow-xs"
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
        >
          <Activity className="w-7 h-7" />
        </div>
      </div>

      <div className="text-center space-y-1.5">
        <h2 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
          {t('health.title')}
        </h2>
        <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
          {t('health.subtitle')}
        </p>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => toggleAllHealthPermissions(!allSelected)}
          className="w-full min-h-[46px] rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors border border-[var(--border-hairline)] surface-subtle hover:border-[var(--border-strong)] flex items-center justify-between"
          style={{ color: 'var(--accent)' }}
        >
          <span>
            {allSelected
              ? t('health.deselectAll', { count: state.healthPermissions.length })
              : t('health.selectAll', { count: state.healthPermissions.length })}
          </span>
          <span className="font-mono-num text-xs text-[var(--text-muted)]">
            {enabledCount}/{state.healthPermissions.length}
          </span>
        </button>

        {/* Real Health App Export File Import */}
        <input
          ref={healthFileRef}
          type="file"
          accept=".xml,.json,application/xml,text/xml,application/json"
          onChange={handleHealthFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => healthFileRef.current?.click()}
          className="w-full min-h-[44px] rounded-xl px-4 py-2 text-xs font-semibold transition-colors border border-dashed border-[var(--border-strong)] surface-card hover:border-[var(--accent)] flex items-center justify-between gap-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <span className="flex items-center gap-2 text-start">
            <Upload className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{t('health.importFile')}</span>
          </span>
          <span className="text-[11px] text-[var(--text-muted)] shrink-0">
            {state.healthSync.lastSyncedAt === 'Şimdi'
              ? t('nav.now')
              : state.healthSync.lastSyncedAt || t('nav.now')}
          </span>
        </button>
      </div>

      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
          {t('health.readAccess')}
        </h3>
        <p className="text-xs leading-relaxed text-[var(--text-muted)]">
          {t('health.readDesc')}
        </p>
      </div>

      <div className={`space-y-5 ${compact ? 'max-h-[42vh] overflow-y-auto pe-1' : ''}`}>
        {/* Aktivite Group */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)] px-1">
            {t('health.activity')}
          </p>
          <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
            {activityItems.map((item) => (
              <label
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 min-h-[52px] cursor-pointer hover:bg-[var(--bg-subtle)]/50 transition-colors"
              >
                <span className="flex items-center gap-3 text-sm font-medium text-[var(--text-primary)]">
                  <Flame className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>{translateHealthPermission(lang, item.id, item.label)}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  dir="ltr"
                  aria-checked={item.enabled}
                  onClick={() => toggleHealthPermission(item.id)}
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    item.enabled ? '' : 'bg-[var(--border-strong)]'
                  }`}
                  style={item.enabled ? { backgroundColor: 'var(--accent)' } : undefined}
                >
                  <span
                    className={`block w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-150 ${
                      item.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </label>
            ))}
          </div>
        </div>

        {/* Sağlık Ayrıntıları Group */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)] px-1">
            {t('health.details')}
          </p>
          <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
            {detailItems.map((item) => (
              <label
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 min-h-[50px] cursor-pointer hover:bg-[var(--bg-subtle)]/50 transition-colors"
              >
                <span className="flex items-center gap-3 text-sm font-medium text-[var(--text-primary)]">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
                  <span>{translateHealthPermission(lang, item.id, item.label)}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  dir="ltr"
                  aria-checked={item.enabled}
                  onClick={() => toggleHealthPermission(item.id)}
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    item.enabled ? '' : 'bg-[var(--border-strong)]'
                  }`}
                  style={item.enabled ? { backgroundColor: 'var(--accent)' } : undefined}
                >
                  <span
                    className={`block w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-150 ${
                      item.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        {onDeny && (
          <button
            type="button"
            onClick={onDeny}
            className="min-h-[48px] rounded-xl border border-[var(--border-hairline)] surface-card text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            {t('health.deny')}
          </button>
        )}
        <button
          type="button"
          onClick={onConfirm}
          className={`${
            onDeny ? '' : 'col-span-2'
          } min-h-[48px] rounded-xl text-sm font-semibold transition-transform active:scale-[0.98]`}
          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
        >
          {t('health.allow', { count: enabledCount })}
        </button>
      </div>
    </div>
  );
};
