import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Gift,
  Globe,
  Heart,
  HelpCircle,
  LayoutGrid,
  MessageSquare,
  Moon,
  RotateCcw,
  Send,
  Share2,
  Shield,
  Sliders,
  Smartphone,
  Star,
  Sun,
  Upload,
  User,
  Watch,
  X,
} from 'lucide-react';
import { ACCENT_SWATCHES, computeBmi, formatWeight, useApp } from '../store/AppContext';
import { getLanguageMeta, LANGUAGES } from '../i18n';
import { ThemeMode } from '../types';
import { HealthAccessPanel } from './HealthAccessPanel';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

type SubPanel =
  | null
  | 'profile'
  | 'pro'
  | 'health'
  | 'watch'
  | 'language'
  | 'general'
  | 'body'
  | 'notifications'
  | 'widgets'
  | 'stickers'
  | 'support'
  | 'community'
  | 'whatsnew'
  | 'rate'
  | 'privacy'
  | 'terms';

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({ open, onClose }) => {
  const {
    state,
    lang,
    t,
    formatNum,
    setLanguage,
    updateProfile,
    updateSettings,
    syncFromHealthApp,
    exportAppData,
    exportCsvData,
    importAppData,
    resetOnboarding,
    showToast,
  } = useApp();

  const [subPanel, setSubPanel] = useState<SubPanel>(null);
  const [nameInput, setNameInput] = useState(state.profile.name);
  const [rating, setRating] = useState(5);
  const [stickerTheme, setStickerTheme] = useState<'jade' | 'gold' | 'sakura'>('jade');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [supportMessage, setSupportMessage] = useState('');
  const [communityTab, setCommunityTab] = useState<'blog' | 'instagram' | 'x'>('blog');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setSubPanel(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (subPanel) setSubPanel(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, subPanel, onClose]);

  if (!open) return null;

  const { profile, settings } = state;
  const bmi = computeBmi(profile.weightKg, profile.heightCm);
  const currentLangMeta = getLanguageMeta(lang);

  const faqItems = [
    { q: t('ob.step1Title'), a: t('ob.s1CardDesc') },
    { q: t('set.exportData'), a: t('ob.privacyNote') },
    { q: t('qa.dailyGoal'), a: t('ob.s5Desc') },
    { q: t('set.healthAccess'), a: t('health.readDesc') },
  ];

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importAppData(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleTestNotification = async () => {
    const body = `${formatNum(state.todaySteps)} ${t('nav.stepUnit')} / ${formatNum(
      profile.dailyStepGoal
    )} ${t('nav.goalLower')}`;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        let perm = Notification.permission;
        if (perm === 'default') {
          perm = await Notification.requestPermission();
        }
        if (perm === 'granted') {
          new Notification('AdımRitim', { body });
          showToast(body);
          return;
        }
      } catch {
        // Fallback below for sandboxed iframe environments
      }
    }
    showToast(body);
  };

  const handleShareApp = async () => {
    const shareText = `AdımRitim · ${formatNum(state.todaySteps)} ${t('nav.stepUnit')}`;
    const shareUrl = typeof window !== 'undefined' ? window.location.href : 'https://adimritim.app';
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'AdımRitim', text: shareText, url: shareUrl });
        showToast(t('share.copied'));
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      showToast(t('share.copied'));
    } catch {
      showToast(t('share.copyReady'));
    }
  };

  const todayKm = formatNum(state.todaySteps * 0.00075, 2);
  const todayKcal = Math.round(state.todaySteps * 0.042);
  const goalPct = Math.min(100, Math.round((state.todaySteps / profile.dailyStepGoal) * 100));
  const stickerSummaryText = `AdımRitim · ${t('nav.today')}\n${formatNum(state.todaySteps)} ${t(
    'nav.stepUnit'
  )} (${goalPct}%)\n${todayKm} km · ${todayKcal} kcal`;

  const handleCopyStickerText = async () => {
    try {
      await navigator.clipboard.writeText(stickerSummaryText);
      showToast(t('share.copied'));
    } catch {
      showToast(t('share.copyReady'));
    }
  };

  const renderRow = (
    icon: React.ReactNode,
    label: string,
    onClick: () => void,
    rightText?: string
  ) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-4 min-h-[54px] flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/60 transition-colors text-start"
    >
      <span className="flex items-center gap-3.5 text-sm font-medium text-[var(--text-primary)]">
        <span className="shrink-0">{icon}</span>
        <span>{label}</span>
      </span>
      <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] shrink-0">
        {rightText && <span>{rightText}</span>}
        <ChevronRight className="w-4 h-4" />
      </span>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[var(--bg-surface-solid)]/94 backdrop-blur-2xl h-full flex flex-col shadow-2xl border-s border-[var(--border-hairline)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 bg-[var(--bg-surface)]/80 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
          {subPanel ? (
            <button
              type="button"
              onClick={() => setSubPanel(null)}
              className="min-h-[40px] pe-3 -ms-2 flex items-center gap-1 text-sm font-semibold text-[var(--text-primary)] hover:opacity-80"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>{t('nav.settings')}</span>
            </button>
          ) : (
            <h2 className="font-display text-lg font-bold">{t('nav.settings')}</h2>
          )}
          <button
            type="button"
            onClick={() => {
              setSubPanel(null);
              onClose();
            }}
            className="w-10 h-10 rounded-xl surface-subtle flex items-center justify-center"
            aria-label={t('nav.close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* SUB-PANEL VIEWS */}
          {subPanel === 'language' && (
            <div className="space-y-3">
              <div className="px-1 space-y-0.5">
                <h3 className="font-display font-bold text-base">{t('set.appLanguage')}</h3>
                <p className="text-xs text-[var(--text-muted)]">{t('nav.selectLanguage')}</p>
              </div>
              <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
                {LANGUAGES.map((item) => {
                  const active = item.code === lang;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => setLanguage(item.code)}
                      className="w-full px-4 min-h-[56px] flex items-center justify-between gap-3 text-start transition-colors hover:bg-[var(--bg-subtle)]/60"
                      style={active ? { backgroundColor: 'var(--accent-soft)' } : undefined}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-xl surface-subtle border border-[var(--border-hairline)] flex items-center justify-center font-mono-num text-xs font-bold shrink-0"
                          style={
                            active
                              ? {
                                  backgroundColor: 'var(--accent)',
                                  color: 'var(--accent-contrast)',
                                  borderColor: 'transparent',
                                }
                              : undefined
                          }
                        >
                          {item.shortCode}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{item.nativeName}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {item.locale}
                            {item.dir === 'rtl' ? ' · RTL' : ''}
                          </p>
                        </div>
                      </div>
                      {active && (
                        <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {subPanel === 'health' && (
            <HealthAccessPanel
              onConfirm={() => {
                updateSettings({ healthSyncEnabled: true });
                syncFromHealthApp();
                setSubPanel(null);
              }}
            />
          )}

          {subPanel === 'profile' && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!nameInput.trim()) return;
                updateProfile({ name: nameInput.trim() });
                showToast(t('set.saveChanges'));
                setSubPanel(null);
              }}
            >
              <div className="surface-card rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-4">
                  <div
                    className="w-14 h-14 rounded-full flex items-center justify-center font-display font-bold text-lg"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    {profile.initials}
                  </div>
                  <div>
                    <p className="font-display font-bold text-base">{profile.name}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {profile.isPro ? t('nav.proMember') : t('nav.standardPlan')}
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    {t('set.fullName')}
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl surface-subtle border border-[var(--border-hairline)] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[46px] rounded-xl text-sm font-semibold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {t('set.saveChanges')}
                </button>
              </div>
            </form>
          )}

          {subPanel === 'pro' && (
            <div className="surface-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold">
                    {profile.isPro ? t('set.youArePro') : 'AdımRitim Pro'}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {profile.isPro
                      ? profile.proPlan === 'yearly'
                        ? `${t('ob.s9Plan12')} · ${t('ob.active')}`
                        : `${t('ob.s9Plan1')} · ${t('ob.active')}`
                      : t('set.tryPro7')}
                  </p>
                </div>
                <span className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-xs font-bold">
                  {profile.isPro ? t('ob.active') : 'Free'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateProfile({
                    isPro: !profile.isPro,
                    proPlan: profile.isPro ? 'free' : 'yearly',
                  });
                  showToast(profile.isPro ? t('set.cancelSub') : t('set.youArePro'));
                }}
                className="w-full min-h-[46px] rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                {profile.isPro ? t('set.cancelSub') : t('set.upgradePro')}
              </button>
            </div>
          )}

          {subPanel === 'watch' && (
            <div className="surface-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Watch className="w-6 h-6" style={{ color: 'var(--accent)' }} />
                <div>
                  <h3 className="font-display font-bold text-base">{t('set.smartWatch')}</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {settings.watchConnected
                      ? `${t('set.connected')} · ${t('nav.now')}`
                      : t('set.setup')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateSettings({ watchConnected: !settings.watchConnected });
                  showToast(settings.watchConnected ? t('set.disconnect') : t('set.connected'));
                }}
                className="w-full min-h-[46px] rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                {settings.watchConnected ? t('set.disconnect') : t('set.syncDevice')}
              </button>
            </div>
          )}

          {subPanel === 'general' && (
            <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
              <div className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{t('set.units')}</p>
                  <p className="text-xs text-[var(--text-muted)]">{t('set.unitsDesc')}</p>
                </div>
                <div className="flex p-1 rounded-xl surface-subtle">
                  {(
                    [
                      { id: 'metric', label: 'km / kg' },
                      { id: 'imperial', label: 'mi / lb' },
                    ] as const
                  ).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => updateSettings({ unitSystem: u.id })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        settings.unitSystem === u.id
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {u.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{t('set.firstDay')}</p>
                  <p className="text-xs text-[var(--text-muted)]">{t('set.firstDayDesc')}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({ weekStartsMonday: !settings.weekStartsMonday })
                  }
                  className="px-3.5 py-2 rounded-xl surface-subtle text-xs font-semibold"
                >
                  {settings.weekStartsMonday ? t('day.mon') : t('day.sun')}
                </button>
              </div>
            </div>
          )}

          {subPanel === 'body' && (
            <div className="surface-card rounded-2xl p-5 space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-[var(--border-hairline)]">
                <span className="text-xs text-[var(--text-muted)]">{t('ob.s8CalcBmi')}</span>
                <span className="font-mono-num text-xl font-bold">{formatNum(bmi, 1)}</span>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{t('home.weight')}</span>
                  <span className="font-mono-num">{profile.weightKg} kg</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={160}
                  value={profile.weightKg}
                  onChange={(e) => updateProfile({ weightKg: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)]"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{t('ob.height')}</span>
                  <span className="font-mono-num">{profile.heightCm} cm</span>
                </div>
                <input
                  type="range"
                  min={135}
                  max={215}
                  value={profile.heightCm}
                  onChange={(e) => updateProfile({ heightCm: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)]"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-semibold">
                  <span>{t('ob.birthYear')}</span>
                  <span className="font-mono-num">{profile.birthYear}</span>
                </div>
                <input
                  type="range"
                  min={1950}
                  max={2012}
                  value={profile.birthYear}
                  onChange={(e) => updateProfile({ birthYear: Number(e.target.value) })}
                  className="w-full accent-[var(--accent)]"
                />
              </div>
            </div>
          )}

          {subPanel === 'notifications' && (
            <div className="space-y-4">
              <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)]">
                {(
                  [
                    { key: 'morningReminder', label: `${t('ob.s6Morning')} (09:00)` },
                    { key: 'eveningCheck', label: `${t('ob.s6Evening')} (19:00)` },
                    { key: 'streakAlert', label: t('ob.s6Streak') },
                    { key: 'friendActivity', label: t('soc.activityFeed') },
                  ] as const
                ).map((item) => {
                  const checked = settings.notifications[item.key];
                  return (
                    <div key={item.key} className="p-4 flex items-center justify-between gap-3">
                      <span className="text-sm font-medium">{item.label}</span>
                      <button
                        type="button"
                        role="switch"
                        dir="ltr"
                        aria-checked={checked}
                        onClick={() =>
                          updateSettings({
                            notifications: { ...settings.notifications, [item.key]: !checked },
                          })
                        }
                        className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                          checked ? '' : 'bg-[var(--border-strong)]'
                        }`}
                        style={checked ? { backgroundColor: 'var(--accent)' } : undefined}
                      >
                        <span
                          className={`block w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
                            checked ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleTestNotification}
                className="w-full min-h-[46px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                <Bell className="w-4 h-4" />
                <span>{t('set.testNotification')}</span>
              </button>
            </div>
          )}

          {subPanel === 'widgets' && (
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">{t('set.widgets')}:</p>
              <div className="surface-card rounded-3xl p-5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                    {t('nav.today')} · AdımRitim
                  </p>
                  <p className="font-mono-num text-3xl font-bold mt-1">
                    {formatNum(state.todaySteps)}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t('nav.goal')}: {formatNum(profile.dailyStepGoal)} {t('nav.stepUnit')}
                  </p>
                </div>
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center font-mono-num font-bold text-sm"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {goalPct}%
                </div>
              </div>
            </div>
          )}

          {subPanel === 'stickers' && (
            <div className="space-y-4">
              <p className="text-sm text-[var(--text-secondary)]">{t('set.messagingShare')}:</p>
              <div
                className="rounded-3xl p-5 border border-white/40 shadow-lg space-y-3"
                style={{
                  background:
                    stickerTheme === 'jade'
                      ? 'linear-gradient(135deg, #14827B 0%, #34A89F 100%)'
                      : stickerTheme === 'gold'
                        ? 'linear-gradient(135deg, #B87B36 0%, #DFA86B 100%)'
                        : 'linear-gradient(135deg, #C75D57 0%, #E5928B 100%)',
                  color: '#FFFFFF',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wider uppercase opacity-90">
                    AdımRitim · {t('nav.today')}
                  </span>
                  <span className="font-mono-num text-xs font-bold bg-white/20 px-2.5 py-0.5 rounded-full">
                    {goalPct}%
                  </span>
                </div>
                <p className="font-mono-num text-4xl font-bold tracking-tight">
                  {formatNum(state.todaySteps)}
                  <span className="text-sm font-sans font-medium ms-1.5 opacity-90">
                    {t('nav.stepUnit')}
                  </span>
                </p>
                <div className="flex items-center gap-4 text-xs font-medium opacity-95">
                  <span>{todayKm} km</span>
                  <span>·</span>
                  <span>{todayKcal} kcal</span>
                  <span>·</span>
                  <span>{profile.name}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'jade', label: 'Jade' },
                    { id: 'gold', label: 'Amber' },
                    { id: 'sakura', label: 'Coral' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStickerTheme(item.id)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border transition-colors ${
                      stickerTheme === item.id
                        ? 'border-[var(--accent)] surface-card text-[var(--text-primary)]'
                        : 'border-transparent surface-subtle text-[var(--text-secondary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyStickerText}
                  className="min-h-[46px] rounded-xl surface-subtle border border-[var(--border-hairline)] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-4 h-4" />
                  <span>{t('set.copyText')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShareApp}
                  className="min-h-[46px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  <Share2 className="w-4 h-4" />
                  <span>{t('set.quickShare')}</span>
                </button>
              </div>
            </div>
          )}

          {subPanel === 'support' && (
            <div className="space-y-4">
              <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
                {faqItems.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        className="w-full p-4 flex items-center justify-between gap-3 text-start"
                      >
                        <span className="text-sm font-semibold">{item.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 text-[var(--text-muted)] transition-transform ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="px-4 pb-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <form
                className="surface-card rounded-2xl p-4 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!supportMessage.trim()) return;
                  setSupportMessage('');
                  showToast(t('set.sendMessage'));
                }}
              >
                <p className="text-sm font-bold">{t('set.supportFormTitle')}</p>
                <textarea
                  rows={3}
                  value={supportMessage}
                  onChange={(e) => setSupportMessage(e.target.value)}
                  placeholder={t('set.supportPlaceholder')}
                  className="w-full p-3 rounded-xl surface-subtle border border-[var(--border-hairline)] text-sm resize-none"
                />
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  <Send className="w-4 h-4" />
                  <span>{t('set.sendMessage')}</span>
                </button>
              </form>
            </div>
          )}

          {subPanel === 'community' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl surface-subtle">
                {(
                  [
                    { id: 'blog', label: 'Blog' },
                    { id: 'instagram', label: 'Instagram' },
                    { id: 'x', label: 'X' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCommunityTab(tab.id)}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                      communityTab === tab.id
                        ? 'surface-card text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="surface-card rounded-2xl p-5 space-y-3">
                <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                  {communityTab === 'blog'
                    ? 'AdımRitim Journal'
                    : communityTab === 'instagram'
                    ? 'Instagram · @adimritim'
                    : 'X · @adimritim'}
                </p>
                <p className="text-sm font-semibold">#AdımRitim</p>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {t('ob.heroTitle')} {t('ob.heroDesc')}
                </p>
                <button
                  type="button"
                  onClick={handleCopyStickerText}
                  className="w-full min-h-[42px] rounded-xl text-xs font-semibold"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {t('set.copyText')}
                </button>
              </div>
            </div>
          )}

          {subPanel === 'whatsnew' && (
            <div className="surface-card rounded-2xl p-5 space-y-3">
              <h3 className="font-display font-bold text-base">
                AdımRitim · {t('set.whatsNew')}
              </h3>
              <ul className="space-y-2 text-sm text-[var(--text-secondary)] list-disc ps-4">
                <li>
                  {t('set.appLanguage')} ({LANGUAGES.length}: TR, EN, DE, FR, ES, IT, RU, AR)
                </li>
                <li>{t('health.subtitle')}</li>
                <li>{t('ob.pro4')} & {t('ob.pro5')} & {t('ob.pro6')}</li>
                <li>{t('set.exportCsv')} & JSON</li>
              </ul>
            </div>
          )}

          {subPanel === 'rate' && (
            <div className="surface-card rounded-2xl p-6 text-center space-y-4">
              <h3 className="font-display font-bold text-lg">{t('set.rateApp')}</h3>
              <p className="text-sm text-[var(--text-secondary)]">{t('set.ratePrompt')}</p>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className="p-1.5"
                    aria-label={`${n}`}
                  >
                    <Star
                      className={`w-7 h-7 ${
                        n <= rating
                          ? 'text-amber-500 fill-amber-500'
                          : 'text-[var(--border-strong)]'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  showToast(`${rating} ★ · ${t('set.thanksPro')}`);
                  setSubPanel(null);
                }}
                className="w-full min-h-[46px] rounded-xl text-sm font-semibold"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
              >
                {t('soc.send')}
              </button>
            </div>
          )}

          {(subPanel === 'privacy' || subPanel === 'terms') && (
            <div className="surface-card rounded-2xl p-5 space-y-3">
              <h3 className="font-display font-bold text-base">
                {subPanel === 'privacy' ? t('ob.s9Privacy') : t('ob.s9Terms')}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                {subPanel === 'privacy' ? t('ob.legalPrivacyText') : t('ob.legalTermsText')}
              </p>
            </div>
          )}

          {/* MAIN SETTINGS LIST */}
          {!subPanel && (
            <>
              <p className="text-sm text-[var(--text-muted)]">{t('set.subtitle')}</p>

              {/* Profile & Pro Card */}
              <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(profile.name);
                    setSubPanel('profile');
                  }}
                  className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/50 transition-colors text-start"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="w-11 h-11 rounded-full surface-subtle flex items-center justify-center font-display font-bold text-sm">
                      {profile.initials}
                    </span>
                    <div>
                      <p className="text-sm font-bold">{profile.name}</p>
                      <p className="text-xs text-[var(--text-muted)]">{t('set.myProfile')}</p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                </button>

                <button
                  type="button"
                  onClick={() => setSubPanel('pro')}
                  className="w-full p-4 flex items-center justify-between gap-3 hover:bg-[var(--bg-subtle)]/50 transition-colors text-start"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="w-11 h-11 rounded-full bg-emerald-500 text-white flex items-center justify-center font-display font-extrabold text-xs">
                      PRO
                    </span>
                    <div>
                      <p className="text-sm font-bold">
                        {profile.isPro ? t('set.youArePro') : t('set.goPro')}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {profile.isPro ? t('set.thanksPro') : t('set.tryPro7')}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                </button>
              </div>

              {/* Appearance */}
              <section className="space-y-2.5">
                <p className="text-xs font-semibold text-[var(--text-muted)] px-1">
                  {t('set.appearance')}
                </p>
                <div className="surface-card rounded-2xl overflow-hidden divide-y divide-[var(--border-hairline)]">
                  <div className="grid grid-cols-3 gap-2 p-4">
                    {(
                      [
                        { id: 'system', label: t('set.themeSystem'), icon: Smartphone },
                        { id: 'dark', label: t('set.themeDark'), icon: Moon },
                        { id: 'light', label: t('set.themeLight'), icon: Sun },
                      ] as { id: ThemeMode; label: string; icon: React.ElementType }[]
                    ).map((mode) => {
                      const Icon = mode.icon;
                      const active = settings.theme === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => updateSettings({ theme: mode.id })}
                          className={`p-3 rounded-2xl flex flex-col items-center gap-2 border transition-colors ${
                            active
                              ? 'border-[var(--accent)] surface-subtle'
                              : 'border-transparent hover:bg-[var(--bg-subtle)]/60'
                          }`}
                        >
                          <span
                            className={`w-9 h-9 rounded-full flex items-center justify-center ${
                              active ? 'text-white' : 'surface-subtle text-[var(--text-secondary)]'
                            }`}
                            style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                          >
                            {active ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                          </span>
                          <span className="text-xs font-semibold">{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 6 Accent Swatches */}
                  <div className="px-4 py-4 flex items-center justify-between gap-2">
                    {ACCENT_SWATCHES.map((swatch) => {
                      const selected = settings.accent === swatch.id;
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          onClick={() => updateSettings({ accent: swatch.id })}
                          title={swatch.name}
                          aria-label={swatch.name}
                          className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform ${
                            selected
                              ? 'scale-110 ring-2 ring-offset-2 ring-[var(--text-primary)] ring-offset-[var(--bg-surface)]'
                              : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {selected && <Check className="w-4 h-4 text-white" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Light App Icon */}
                  <div className="px-4 min-h-[54px] flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{t('set.lightIcon')}</span>
                    <button
                      type="button"
                      role="switch"
                      dir="ltr"
                      aria-checked={settings.lightAppIcon}
                      onClick={() => updateSettings({ lightAppIcon: !settings.lightAppIcon })}
                      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                        settings.lightAppIcon ? '' : 'bg-[var(--border-strong)]'
                      }`}
                      style={
                        settings.lightAppIcon ? { backgroundColor: 'var(--accent)' } : undefined
                      }
                    >
                      <span
                        className={`block w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
                          settings.lightAppIcon ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </section>

              {/* Health & Wearables */}
              <section className="space-y-2.5">
                <p className="text-xs font-semibold text-[var(--text-muted)] px-1">
                  {t('set.healthWearables')}
                </p>
                <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {renderRow(
                    <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />,
                    t('set.healthAccess'),
                    () => setSubPanel('health'),
                    `${state.healthPermissions.filter((p) => p.enabled).length}/13`
                  )}
                  {renderRow(
                    <Watch className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.smartWatch'),
                    () => setSubPanel('watch'),
                    settings.watchConnected ? t('set.connected') : t('set.setup')
                  )}
                  {renderRow(
                    <Watch className="w-4 h-4 text-[var(--text-secondary)]" />,
                    t('set.syncWearables'),
                    () => setSubPanel('watch')
                  )}
                </div>
              </section>

              {/* General (includes App Language!) */}
              <section className="space-y-2.5">
                <p className="text-xs font-semibold text-[var(--text-muted)] px-1">
                  {t('set.general')}
                </p>
                <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {renderRow(
                    <Globe className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.appLanguage'),
                    () => setSubPanel('language'),
                    `${currentLangMeta.nativeName} (${currentLangMeta.shortCode})`
                  )}
                  {renderRow(
                    <Sliders className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.general'),
                    () => setSubPanel('general'),
                    settings.unitSystem === 'metric' ? 'km / kg' : 'mi / lb'
                  )}
                  {renderRow(
                    <User className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.bodyMetrics'),
                    () => setSubPanel('body'),
                    formatWeight(profile.weightKg, settings.unitSystem, lang)
                  )}
                  {renderRow(
                    <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.notifications'),
                    () => setSubPanel('notifications')
                  )}
                </div>
              </section>

              {/* Add-ons */}
              <section className="space-y-2.5">
                <p className="text-xs font-semibold text-[var(--text-muted)] px-1">
                  {t('set.addons')}
                </p>
                <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {renderRow(
                    <LayoutGrid className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.widgets'),
                    () => setSubPanel('widgets')
                  )}
                  {renderRow(
                    <Smartphone className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.todayWidget'),
                    () => setSubPanel('widgets')
                  )}
                  {renderRow(
                    <MessageSquare className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.messagingShare'),
                    () => setSubPanel('stickers')
                  )}
                  {renderRow(
                    <Upload className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.exportData'),
                    exportAppData,
                    'JSON'
                  )}
                  {renderRow(
                    <FileSpreadsheet className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.exportCsv'),
                    exportCsvData,
                    'CSV'
                  )}
                  {renderRow(
                    <Download className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.importData'),
                    () => fileInputRef.current?.click()
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImportFile}
                />
              </section>

              {/* About */}
              <section className="space-y-2.5">
                <p className="text-xs font-semibold text-[var(--text-muted)] px-1">AdımRitim</p>
                <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {renderRow(
                    <RotateCcw className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.replayOnboarding'),
                    () => {
                      resetOnboarding();
                      onClose();
                    }
                  )}
                  {renderRow(
                    <Gift className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.whatsNew'),
                    () => setSubPanel('whatsnew')
                  )}
                  {renderRow(
                    <HelpCircle className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.support'),
                    () => setSubPanel('support')
                  )}
                  {renderRow(
                    <Star className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.rateApp'),
                    () => setSubPanel('rate')
                  )}
                  {renderRow(
                    <Share2 className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('set.shareApp'),
                    handleShareApp
                  )}
                  {renderRow(
                    <Shield className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('ob.s9Privacy'),
                    () => setSubPanel('privacy')
                  )}
                  {renderRow(
                    <FileText className="w-4 h-4" style={{ color: 'var(--accent)' }} />,
                    t('ob.s9Terms'),
                    () => setSubPanel('terms')
                  )}
                </div>
              </section>

              {/* Footer */}
              <div className="text-center space-y-2 pt-2 pb-6">
                <div className="flex items-center justify-center gap-4 text-xs text-[var(--text-muted)]">
                  <button
                    type="button"
                    onClick={() => {
                      setCommunityTab('blog');
                      setSubPanel('community');
                    }}
                    className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                  >
                    <span>Blog</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCommunityTab('instagram');
                      setSubPanel('community');
                    }}
                    className="hover:text-[var(--text-primary)]"
                  >
                    Instagram
                  </button>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCommunityTab('x');
                      setSubPanel('community');
                    }}
                    className="hover:text-[var(--text-primary)]"
                  >
                    X
                  </button>
                </div>
                <p className="text-xs text-[var(--text-muted)]">{t('set.allRights')}</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
