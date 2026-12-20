import React, { useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Footprints,
  Heart,
  HeartPulse,
  Lock,
  Moon,
  Palette,
  Ruler,
  Scale,
  Shield,
  Snowflake,
  Star,
  Target,
  Trophy,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  computeBmi,
  computeStrideMeters,
  useApp,
} from '../store/AppContext';
import { translateGender, translatePrimaryGoal, TranslationKey } from '../i18n';
import { BrandMark } from './AmbientBackdrop';
import { HealthAccessPanel } from './HealthAccessPanel';
import { LanguageSwitcher } from './LanguageSwitcher';

const TOTAL_STEPS = 9;

const GOAL_OPTIONS = [
  { id: 'Adımlarımı takip et', icon: Footprints },
  { id: 'Kilo ver', icon: Scale },
  { id: 'Daha çok yürü', icon: Trophy },
  { id: 'Koşuya hazırlan', icon: Activity },
  { id: 'Genel sağlığını iyileştir', icon: Heart },
  { id: 'Arkadaşlarınla aktif ol', icon: Users },
  { id: 'Başka bir şey', icon: Target },
];

const PRO_BENEFITS: { key: TranslationKey; icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }> }[] = [
  { key: 'ob.pro1', icon: Compass },
  { key: 'ob.pro2', icon: Shield },
  { key: 'ob.pro3', icon: Target },
  { key: 'ob.pro4', icon: Activity },
  { key: 'ob.pro5', icon: HeartPulse },
  { key: 'ob.pro6', icon: Moon },
  { key: 'ob.pro7', icon: Snowflake },
  { key: 'ob.pro8', icon: Palette },
];

const STEP_TITLE_KEYS: Record<number, TranslationKey> = {
  1: 'ob.step1Title',
  2: 'ob.step2Title',
  3: 'ob.step3Title',
  4: 'ob.step4Title',
  5: 'ob.step5Title',
  6: 'ob.step6Title',
  7: 'ob.step7Title',
  8: 'ob.step8Title',
  9: 'ob.step9Title',
};

export const OnboardingFlow: React.FC = () => {
  const {
    state,
    lang,
    t,
    formatNum,
    setOnboardingStep,
    completeOnboarding,
    updateProfile,
    updateSettings,
    syncFromHealthApp,
    addFriend,
    showToast,
  } = useApp();

  const step = state.onboardingStep;
  const { profile, settings } = state;

  const [motionDeniedHint, setMotionDeniedHint] = useState(false);
  const [activeBodyField, setActiveBodyField] = useState<
    'gender' | 'birthYear' | 'weight' | 'height' | null
  >(null);
  const [customGoalOpen, setCustomGoalOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<'yearly' | 'monthly'>('yearly');
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const bmi = computeBmi(profile.weightKg, profile.heightCm);
  const strideCm = Math.round(computeStrideMeters(profile.heightCm, profile.gender) * 100);
  const invitedFriends = state.friends.filter((f) => !f.isUser);

  const next = () => setOnboardingStep(Math.min(TOTAL_STEPS, step + 1));
  const back = () => setOnboardingStep(Math.max(1, step - 1));

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim()) return;
    addFriend(inviteName.trim());
    setInviteName('');
    setInviteOpen(false);
  };

  return (
    <div className="min-h-screen bg-transparent text-[var(--text-primary)] flex flex-col lg:flex-row relative">
      {/* Desktop Left Architectural Showcase Rail */}
      <aside className="hidden lg:flex lg:w-[42%] xl:w-[40%] flex-col justify-between p-10 xl:p-14 surface-card border-y-0 border-l-0">
        <div className="space-y-10">
          {/* Clean Brand Wordmark with Original Cadence Emblem */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl surface-subtle border border-[var(--border-hairline)] flex items-center justify-center"
                style={{ color: 'var(--accent)' }}
              >
                <BrandMark className="w-6 h-6" />
              </div>
              <span className="font-display text-2xl font-semibold tracking-tight">StepStamp</span>
            </div>
            <LanguageSwitcher compact align="right" />
          </div>

          <div className="space-y-4 max-w-md">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              {t('ob.stepLabel', { step, total: TOTAL_STEPS })} · {t(STEP_TITLE_KEYS[step])}
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight leading-[1.12] [text-wrap:balance]">
              {t('ob.heroTitle')}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {t('ob.heroDesc')}
            </p>
          </div>

          {/* Live Dynamic Calibration Summary */}
          <div className="grid grid-cols-2 gap-3 pt-2 max-w-md">
            <div className="p-4 rounded-2xl surface-subtle">
              <p className="text-xs text-[var(--text-muted)]">{t('qa.dailyGoal')}</p>
              <p className="font-mono-num text-xl font-bold mt-1">
                {formatNum(profile.dailyStepGoal)}
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t('nav.stepUnit')} / {t('ins.rDay').toLowerCase()}
              </p>
            </div>
            <div className="p-4 rounded-2xl surface-subtle">
              <p className="text-xs text-[var(--text-muted)]">{t('ob.strideLength')}</p>
              <p className="font-mono-num text-xl font-bold mt-1">{strideCm} cm</p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {t('nav.bmi')} {formatNum(bmi, 1)}
              </p>
            </div>
            <div className="p-4 rounded-2xl surface-subtle col-span-2 flex items-center justify-between">
              <div>
                <p className="text-xs text-[var(--text-muted)]">{t('ob.primaryFocus')}</p>
                <p className="text-sm font-semibold mt-0.5">
                  {translatePrimaryGoal(lang, profile.primaryGoal)}
                </p>
              </div>
              <div className="text-end">
                <p className="text-xs text-[var(--text-muted)]">{t('ob.sensor')}</p>
                <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--accent)' }}>
                  {settings.motionPermissionGranted ? t('ob.active') : t('ob.pending')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Quiet Milestone Index */}
        <div className="space-y-3">
          <div className="flex items-center gap-1.5">
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => {
              const active = i + 1 <= step;
              return (
                <div
                  key={i}
                  className="h-1.5 flex-1 rounded-full transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                  }}
                />
              );
            })}
          </div>
          <p className="text-xs text-[var(--text-muted)]">{t('ob.privacyNote')}</p>
        </div>
      </aside>

      {/* Main Interactive Onboarding Canvas */}
      <main className="flex-1 flex flex-col min-h-screen lg:min-h-0">
        {/* Top Progress & Navigation Header */}
        <header className="sticky top-0 z-20 bg-[var(--bg-surface)]/70 backdrop-blur-xl px-4 sm:px-8 py-4 border-b border-[var(--border-hairline)] lg:bg-transparent lg:backdrop-blur-none lg:border-b-0">
          <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
            <div className="w-16 flex items-center">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={back}
                  className="min-w-[44px] min-h-[44px] -ms-2 flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors"
                  aria-label={t('nav.back')}
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              ) : (
                <div className="flex items-center gap-2 lg:hidden">
                  <div
                    className="w-9 h-9 rounded-xl surface-card flex items-center justify-center"
                    style={{ color: 'var(--accent)' }}
                  >
                    <BrandMark className="w-5 h-5" />
                  </div>
                </div>
              )}
            </div>

            {/* 9-Segment Progress Bar */}
            <div className="flex-1 flex items-center gap-1.5 max-w-[220px]">
              {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
                const filled = idx + 1 <= step;
                return (
                  <div
                    key={idx}
                    className="h-1.5 flex-1 rounded-full transition-colors duration-200"
                    style={{
                      backgroundColor: filled ? 'var(--accent)' : 'var(--border-strong)',
                    }}
                  />
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-1.5 min-w-[64px]">
              <div className="lg:hidden">
                <LanguageSwitcher compact align="right" />
              </div>
              {step === 7 && (
                <button
                  type="button"
                  onClick={next}
                  className="min-h-[38px] px-3 rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] surface-subtle transition-colors whitespace-nowrap"
                >
                  {t('nav.skip')}
                </button>
              )}
              {step === 9 && (
                <button
                  type="button"
                  onClick={() => completeOnboarding(false, 'free')}
                  className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] surface-subtle transition-colors"
                  aria-label={t('nav.close')}
                  title={t('nav.close')}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Step Content Container */}
        <div className="flex-1 flex flex-col justify-center px-4 sm:px-8 py-6 pb-10">
          <div className="w-full max-w-lg mx-auto">
            {/* STEP 1: Motion & Fitness Permission */}
            {step === 1 && (
              <div className="space-y-8">
                <div className="text-center space-y-2">
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    {t('ob.s1Eyebrow')}
                  </p>
                  <h2 className="font-display text-3xl font-bold tracking-tight [text-wrap:balance]">
                    {t('ob.s1Heading')}
                  </h2>
                </div>

                {/* Tactile Permission Prompt Card */}
                <div className="surface-card rounded-3xl p-6 sm:p-7 shadow-sm space-y-5">
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center text-white"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <Activity className="w-7 h-7" />
                      </div>
                      <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-lg bg-[var(--text-primary)] text-[var(--bg-surface)] flex items-center justify-center border-2 border-[var(--bg-surface)]">
                        <Shield className="w-3.5 h-3.5" />
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        {t('ob.s1CardEyebrow')}
                      </p>
                      <h3 className="font-display text-lg font-bold leading-snug">
                        {t('ob.s1CardTitle')}
                      </h3>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    {t('ob.s1CardDesc')}
                  </p>

                  {motionDeniedHint && (
                    <div className="p-3 rounded-xl surface-subtle text-xs text-[var(--text-secondary)]">
                      {t('ob.s1Denied')}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        updateSettings({ motionPermissionGranted: false });
                        if (motionDeniedHint) {
                          next();
                        } else {
                          setMotionDeniedHint(true);
                        }
                      }}
                      className="min-h-[48px] rounded-xl surface-subtle text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                    >
                      {motionDeniedHint ? t('ob.s1ContinueWithout') : t('health.deny')}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const DM = DeviceMotionEvent as unknown as {
                            requestPermission?: () => Promise<'granted' | 'denied'>;
                          };
                          if (typeof DM !== 'undefined' && typeof DM.requestPermission === 'function') {
                            await DM.requestPermission();
                          }
                        } catch {
                          // Continue smoothly in browsers without iOS permission gate
                        }
                        updateSettings({ motionPermissionGranted: true });
                        showToast(`${t('ob.step1Title')} · ${t('ob.active')}`);
                        next();
                      }}
                      className="min-h-[48px] rounded-xl text-sm font-semibold transition-transform active:scale-[0.98]"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                    >
                      {t('ob.s1Allow')}
                    </button>
                  </div>
                </div>

                {/* Subtle Directional Callout */}
                <div className="grid grid-cols-2 gap-3 px-6">
                  <div />
                  <div className="flex flex-col items-center gap-1 text-[var(--text-secondary)]">
                    <ChevronUp className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                    <span className="text-xs font-medium">{t('ob.s1TapHere')}</span>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Health Access */}
            {step === 2 && (
              <HealthAccessPanel
                onDeny={() => {
                  updateSettings({ healthSyncEnabled: false });
                  next();
                }}
                onConfirm={() => {
                  updateSettings({ healthSyncEnabled: true });
                  syncFromHealthApp({ silent: true });
                  showToast(`${t('health.sourceName')} · ${t('set.connected')}`);
                  next();
                }}
                compact
              />
            )}

            {/* STEP 3: Body Setup */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <h2 className="font-display text-3xl font-bold tracking-tight">
                    {t('ob.s3Heading')}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] [text-wrap:balance]">
                    {t('ob.s3Desc')}
                  </p>
                </div>

                {/* Health Sync Toggle Card */}
                <div className="space-y-2">
                  <div className="surface-card rounded-2xl p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center">
                        <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{t('ob.s3HealthSync')}</p>
                        <p className="text-xs text-[var(--text-muted)]">{t('ob.s3HealthCenter')}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      dir="ltr"
                      aria-checked={settings.healthSyncEnabled}
                      onClick={() =>
                        updateSettings({ healthSyncEnabled: !settings.healthSyncEnabled })
                      }
                      className={`relative w-12 h-7 rounded-full transition-colors ${
                        settings.healthSyncEnabled ? '' : 'bg-[var(--border-strong)]'
                      }`}
                      style={
                        settings.healthSyncEnabled ? { backgroundColor: 'var(--accent)' } : undefined
                      }
                    >
                      <span
                        className={`block w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-150 ${
                          settings.healthSyncEnabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] px-1">{t('ob.s3HealthNote')}</p>
                </div>

                {/* Body Metrics Rows */}
                <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {/* Gender */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveBodyField(activeBodyField === 'gender' ? null : 'gender')
                      }
                      className="w-full px-4 min-h-[58px] flex items-center justify-between hover:bg-[var(--bg-subtle)]/50 transition-colors"
                    >
                      <span className="flex items-center gap-3 text-sm font-semibold">
                        <User className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                        <span>{t('ob.gender')}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-sm text-[var(--text-secondary)]">
                        <span>
                          {profile.gender ? translateGender(lang, profile.gender) : t('ob.select')}
                        </span>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </span>
                    </button>
                    {activeBodyField === 'gender' && (
                      <div className="px-4 pb-4 pt-1 grid grid-cols-3 gap-2">
                        {(['Erkek', 'Kadın', 'Belirtmek İstemiyorum'] as const).map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => {
                              updateProfile({ gender: g });
                              setActiveBodyField(null);
                            }}
                            className={`py-2.5 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                              profile.gender === g
                                ? 'text-white border-transparent'
                                : 'surface-subtle border-[var(--border-hairline)] text-[var(--text-primary)]'
                            }`}
                            style={
                              profile.gender === g
                                ? { backgroundColor: 'var(--accent)' }
                                : undefined
                            }
                          >
                            {translateGender(lang, g)}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Birth year */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveBodyField(activeBodyField === 'birthYear' ? null : 'birthYear')
                      }
                      className="w-full px-4 min-h-[58px] flex items-center justify-between hover:bg-[var(--bg-subtle)]/50 transition-colors"
                    >
                      <span className="flex items-center gap-3 text-sm font-semibold">
                        <Calendar className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                        <span>{t('ob.birthYear')}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-sm font-mono-num text-[var(--text-secondary)]">
                        <span>{profile.birthYear}</span>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </span>
                    </button>
                    {activeBodyField === 'birthYear' && (
                      <div className="px-4 pb-4 pt-2 space-y-2">
                        <input
                          type="range"
                          min={1950}
                          max={2012}
                          value={profile.birthYear}
                          onChange={(e) => updateProfile({ birthYear: Number(e.target.value) })}
                          className="w-full accent-[var(--accent)]"
                        />
                        <div className="flex justify-between text-xs font-mono-num text-[var(--text-muted)]">
                          <span>1950</span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {profile.birthYear}
                          </span>
                          <span>2012</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Weight */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveBodyField(activeBodyField === 'weight' ? null : 'weight')
                      }
                      className="w-full px-4 min-h-[58px] flex items-center justify-between hover:bg-[var(--bg-subtle)]/50 transition-colors"
                    >
                      <span className="flex items-center gap-3 text-sm font-semibold">
                        <Scale className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                        <span>{t('home.weight')}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-sm font-mono-num text-[var(--text-secondary)]">
                        <span>{profile.weightKg} kg</span>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </span>
                    </button>
                    {activeBodyField === 'weight' && (
                      <div className="px-4 pb-4 pt-2 space-y-2">
                        <input
                          type="range"
                          min={40}
                          max={160}
                          value={profile.weightKg}
                          onChange={(e) => updateProfile({ weightKg: Number(e.target.value) })}
                          className="w-full accent-[var(--accent)]"
                        />
                        <div className="flex justify-between text-xs font-mono-num text-[var(--text-muted)]">
                          <span>40 kg</span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {profile.weightKg} kg · {t('nav.bmi')} {formatNum(bmi, 1)}
                          </span>
                          <span>160 kg</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Height */}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveBodyField(activeBodyField === 'height' ? null : 'height')
                      }
                      className="w-full px-4 min-h-[58px] flex items-center justify-between hover:bg-[var(--bg-subtle)]/50 transition-colors"
                    >
                      <span className="flex items-center gap-3 text-sm font-semibold">
                        <Ruler className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                        <span>{t('ob.height')}</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-sm font-mono-num text-[var(--text-secondary)]">
                        <span>{profile.heightCm} cm</span>
                        <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                      </span>
                    </button>
                    {activeBodyField === 'height' && (
                      <div className="px-4 pb-4 pt-2 space-y-2">
                        <input
                          type="range"
                          min={135}
                          max={215}
                          value={profile.heightCm}
                          onChange={(e) => updateProfile({ heightCm: Number(e.target.value) })}
                          className="w-full accent-[var(--accent)]"
                        />
                        <div className="flex justify-between text-xs font-mono-num text-[var(--text-muted)]">
                          <span>135 cm</span>
                          <span className="font-semibold text-[var(--text-primary)]">
                            {profile.heightCm} cm · {t('ob.strideLength')} {strideCm} cm
                          </span>
                          <span>215 cm</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={next}
                  className="min-h-[52px] w-full rounded-2xl text-sm font-semibold transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {t('nav.next')}
                </button>
              </div>
            )}

            {/* STEP 4: Primary Goal */}
            {step === 4 && (
              <div className="space-y-6">
                <div className="text-center space-y-1.5">
                  <h2 className="font-display text-3xl font-bold tracking-tight">
                    {t('ob.s4Heading')}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">{t('ob.s4Desc')}</p>
                </div>

                <div className="space-y-2.5">
                  {GOAL_OPTIONS.map((option) => {
                    const Icon = option.icon;
                    const selected = profile.primaryGoal === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => updateProfile({ primaryGoal: option.id })}
                        className="w-full min-h-[56px] px-4 rounded-2xl flex items-center justify-between gap-3 text-start transition-all border"
                        style={{
                          backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                          borderColor: selected ? 'var(--accent)' : 'var(--border-hairline)',
                        }}
                      >
                        <span className="flex items-center gap-3.5">
                          <span
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: selected ? 'var(--accent)' : 'var(--bg-subtle)',
                              color: selected ? '#fff' : 'var(--text-secondary)',
                            }}
                          >
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {translatePrimaryGoal(lang, option.id)}
                          </span>
                        </span>
                        {selected && (
                          <span
                            className="w-6 h-6 rounded-full flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={next}
                  className="min-h-[52px] w-full rounded-2xl text-sm font-semibold transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {t('nav.continue')}
                </button>
              </div>
            )}

            {/* STEP 5: Daily Step Goal */}
            {step === 5 && (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <h2 className="font-display text-3xl font-bold tracking-tight [text-wrap:balance]">
                    {t('ob.s5Heading')}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">{t('ob.s5Desc')}</p>
                </div>

                <div className="space-y-3">
                  {/* Recommended Option */}
                  <button
                    type="button"
                    onClick={() => {
                      updateProfile({ dailyStepGoal: 3000 });
                      setCustomGoalOpen(false);
                    }}
                    className="w-full p-5 rounded-2xl border text-start flex items-center justify-between transition-all"
                    style={{
                      backgroundColor:
                        profile.dailyStepGoal === 3000 && !customGoalOpen
                          ? 'var(--accent-soft)'
                          : 'var(--bg-surface)',
                      borderColor:
                        profile.dailyStepGoal === 3000 && !customGoalOpen
                          ? 'var(--accent)'
                          : 'var(--border-hairline)',
                    }}
                  >
                    <div>
                      <p className="font-display text-xl font-bold tabular-nums">
                        {formatNum(3000)} {t('nav.stepsCap')}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">{t('ob.s5Approx')}</p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      {t('ob.s5Recommended')}
                    </span>
                  </button>

                  {/* Custom Goal Card */}
                  <div
                    className="rounded-2xl border overflow-hidden transition-all"
                    style={{
                      backgroundColor: customGoalOpen ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: customGoalOpen ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setCustomGoalOpen(!customGoalOpen)}
                      className="w-full p-5 flex items-center justify-between text-start"
                    >
                      <div>
                        <p className="font-display text-lg font-bold">{t('ob.s5Custom')}</p>
                        {profile.dailyStepGoal !== 3000 && (
                          <p className="text-xs font-mono-num text-[var(--text-secondary)] mt-0.5">
                            {t('ob.s5Selected', { steps: formatNum(profile.dailyStepGoal) })}
                          </p>
                        )}
                      </div>
                      <ChevronRight
                        className={`w-5 h-5 text-[var(--text-muted)] transition-transform ${
                          customGoalOpen ? 'rotate-90' : ''
                        }`}
                      />
                    </button>

                    {customGoalOpen && (
                      <div className="px-5 pb-5 space-y-4">
                        <div className="text-center py-2">
                          <span className="font-mono-num text-4xl font-bold">
                            {formatNum(profile.dailyStepGoal)}
                          </span>
                          <span className="text-sm text-[var(--text-secondary)] ms-2">
                            {t('nav.stepUnit')}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1000}
                          max={20000}
                          step={500}
                          value={profile.dailyStepGoal}
                          onChange={(e) =>
                            updateProfile({ dailyStepGoal: Number(e.target.value) })
                          }
                          className="w-full accent-[var(--accent)]"
                        />
                        <div className="grid grid-cols-4 gap-2">
                          {[3000, 5000, 8000, 10000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => updateProfile({ dailyStepGoal: preset })}
                              className={`py-2 rounded-xl text-xs font-mono-num font-semibold border transition-colors ${
                                profile.dailyStepGoal === preset
                                  ? 'text-white border-transparent'
                                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                              }`}
                              style={
                                profile.dailyStepGoal === preset
                                  ? { backgroundColor: 'var(--accent)' }
                                  : undefined
                              }
                            >
                              {formatNum(preset)}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={next}
                  className="min-h-[52px] w-full rounded-2xl text-sm font-semibold transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {t('nav.continue')}
                </button>
              </div>
            )}

            {/* STEP 6: Smart Notifications */}
            {step === 6 && (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <div
                    className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center text-white mb-2"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Bell className="w-6 h-6" />
                  </div>
                  <h2 className="font-display text-3xl font-bold tracking-tight [text-wrap:balance]">
                    {t('ob.s6Heading')}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">{t('ob.s6Desc')}</p>
                </div>

                <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)]">
                  {[
                    {
                      key: 'morningReminder' as const,
                      title: t('ob.s6Morning'),
                      desc: t('ob.s6MorningDesc'),
                    },
                    {
                      key: 'eveningCheck' as const,
                      title: t('ob.s6Evening'),
                      desc: t('ob.s6EveningDesc'),
                    },
                    {
                      key: 'streakAlert' as const,
                      title: t('ob.s6Streak'),
                      desc: t('ob.s6StreakDesc'),
                    },
                  ].map((item) => {
                    const checked = settings.notifications[item.key];
                    return (
                      <div
                        key={item.key}
                        className="p-4 flex items-center justify-between gap-4"
                      >
                        <div>
                          <p className="text-sm font-semibold">{item.title}</p>
                          <p className="text-xs text-[var(--text-muted)]">{item.desc}</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          dir="ltr"
                          aria-checked={checked}
                          onClick={() =>
                            updateSettings({
                              notifications: {
                                ...settings.notifications,
                                [item.key]: !checked,
                              },
                            })
                          }
                          className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                            checked ? '' : 'bg-[var(--border-strong)]'
                          }`}
                          style={checked ? { backgroundColor: 'var(--accent)' } : undefined}
                        >
                          <span
                            className={`block w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-150 ${
                              checked ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        if ('Notification' in window && Notification.permission === 'default') {
                          await Notification.requestPermission();
                        }
                      } catch {
                        // Graceful fallback inside restricted iframe
                      }
                      updateSettings({
                        notifications: { ...settings.notifications, enabled: true },
                      });
                      showToast(`${t('set.notifications')} · ${t('ob.active')}`);
                      next();
                    }}
                    className="w-full min-h-[52px] rounded-2xl text-sm font-semibold transition-transform active:scale-[0.98]"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    {t('ob.s6AllowBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateSettings({
                        notifications: { ...settings.notifications, enabled: false },
                      });
                      next();
                    }}
                    className="w-full min-h-[44px] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {t('ob.s6NotNow')}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 7: Pick One Person */}
            {step === 7 && (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <div className="w-16 h-16 rounded-2xl surface-subtle mx-auto flex items-center justify-center mb-2">
                    <UserPlus className="w-7 h-7" style={{ color: 'var(--accent)' }} />
                  </div>
                  <h2 className="font-display text-3xl font-bold tracking-tight">
                    {t('ob.s7Heading')}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)] max-w-xs mx-auto [text-wrap:balance]">
                    {t('ob.s7Desc')}
                  </p>
                </div>

                <div className="surface-card rounded-2xl divide-y divide-[var(--border-hairline)] overflow-hidden">
                  {/* Current User Row */}
                  <div className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-full surface-subtle font-display font-bold text-sm flex items-center justify-center">
                        {profile.initials}
                      </div>
                      <div>
                        <p className="text-sm font-semibold">{profile.name}</p>
                        <p className="text-xs text-[var(--text-muted)]">{t('nav.you')}</p>
                      </div>
                    </div>
                    <span className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                      <Check className="w-4 h-4" />
                    </span>
                  </div>

                  {/* Invited Friends */}
                  {invitedFriends.map((fr) => (
                    <div key={fr.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div
                          className="w-11 h-11 rounded-full font-display font-bold text-sm text-white flex items-center justify-center"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          {fr.initials}
                        </div>
                        <div>
                          <p className="text-sm font-semibold">{fr.name}</p>
                          <p className="text-xs text-emerald-600 dark:text-emerald-400">
                            {t('ob.s7InvitedJoined')}
                          </p>
                        </div>
                      </div>
                      <span className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-4 h-4" />
                      </span>
                    </div>
                  ))}

                  {/* Friend Invite Row */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-full border border-dashed border-[var(--border-strong)] flex items-center justify-center text-[var(--text-muted)]">
                          <User className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold">
                            {t('ob.s7FriendN', { n: invitedFriends.length + 1 })}
                          </p>
                          <p className="text-xs text-[var(--text-muted)]">{t('ob.s7NotInvited')}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setInviteOpen(!inviteOpen)}
                        className="min-h-[38px] px-4 rounded-xl text-xs font-semibold transition-transform active:scale-[0.98]"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                      >
                        {t('ob.s7InviteBtn')}
                      </button>
                    </div>

                    {inviteOpen && (
                      <form onSubmit={handleInviteSubmit} className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={inviteName}
                          onChange={(e) => setInviteName(e.target.value)}
                          placeholder={t('ob.s7FriendPlaceholder')}
                          className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-hairline)] text-sm focus:outline-none focus:border-[var(--accent)]"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="min-h-[44px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap"
                          style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                        >
                          {t('nav.add')}
                        </button>
                      </form>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (invitedFriends.length === 0 && !inviteOpen) {
                      setInviteOpen(true);
                    } else {
                      next();
                    }
                  }}
                  className="w-full min-h-[52px] rounded-2xl text-sm font-semibold transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {invitedFriends.length > 0 ? t('nav.continue') : t('ob.s7PickInvite')}
                </button>
              </div>
            )}

            {/* STEP 8: Readiness Calibration Summary */}
            {step === 8 && (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <div
                    className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center text-white mb-2"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    <Award className="w-7 h-7" />
                  </div>
                  <h2 className="font-display text-3xl font-bold tracking-tight">
                    {t('ob.s8Heading')}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">{t('ob.s8Desc')}</p>
                </div>

                <div className="surface-card rounded-2xl p-5 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-0.5">
                      <p className="text-xs text-[var(--text-muted)]">{t('ob.s8DailyGoal')}</p>
                      <p className="font-mono-num text-2xl font-bold">
                        {formatNum(profile.dailyStepGoal)}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs text-[var(--text-muted)]">{t('ob.s8CalcBmi')}</p>
                      <p className="font-mono-num text-2xl font-bold">{formatNum(bmi, 1)}</p>
                    </div>
                  </div>
                  <div className="border-t border-[var(--border-hairline)] pt-4 space-y-2.5 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">{t('ob.primaryFocus')}</span>
                      <span className="font-semibold">
                        {translatePrimaryGoal(lang, profile.primaryGoal)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">{t('ob.s8EstStride')}</span>
                      <span className="font-mono-num font-semibold">{strideCm} cm</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">{t('ob.s8HealthPerms')}</span>
                      <span className="font-mono-num font-semibold">
                        {t('ob.s8EnabledCount', {
                          count: state.healthPermissions.filter((p) => p.enabled).length,
                        })}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={next}
                  className="w-full min-h-[52px] rounded-2xl text-sm font-semibold transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                >
                  {t('nav.continue')}
                </button>
              </div>
            )}

            {/* STEP 9: Pro Paywall & Trial */}
            {step === 9 && (
              <div className="space-y-5">
                <div className="text-center space-y-1.5">
                  <h2 className="font-display text-3xl font-bold tracking-tight [text-wrap:balance]">
                    {t('ob.s9Heading')}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">{t('ob.s9Desc')}</p>
                </div>

                {/* Benefits */}
                <div className="surface-card rounded-2xl p-5 space-y-3">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    {t('ob.s9Benefits')}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PRO_BENEFITS.map((b) => {
                      const Icon = b.icon;
                      return (
                        <div key={b.key} className="flex items-center gap-2.5 text-sm">
                          <Icon
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--accent)' }}
                          />
                          <span className="font-medium text-[var(--text-primary)]">{t(b.key)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Choose Plan */}
                <div className="surface-card rounded-2xl p-5 space-y-3">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    {t('ob.s9ChoosePlan')}
                  </p>

                  {/* 12-Month Plan */}
                  <button
                    type="button"
                    onClick={() => setSelectedPlan('yearly')}
                    className="w-full p-4 rounded-2xl border text-start flex items-center justify-between gap-3 transition-all"
                    style={{
                      backgroundColor:
                        selectedPlan === 'yearly' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      borderColor:
                        selectedPlan === 'yearly' ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="space-y-0.5">
                      <p className="font-display font-bold text-base">{t('ob.s9Plan12')}</p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        <span className="font-mono-num">₺{formatNum(899.99, 2)}</span> ·{' '}
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {t('ob.s9Save50')}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-num font-bold text-sm">
                        ₺{formatNum(75, 2)}
                        {t('ob.s9PerMonth')}
                      </span>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                          selectedPlan === 'yearly'
                            ? 'text-white border-transparent'
                            : 'border-[var(--border-strong)]'
                        }`}
                        style={
                          selectedPlan === 'yearly'
                            ? { backgroundColor: 'var(--accent)' }
                            : undefined
                        }
                      >
                        {selectedPlan === 'yearly' && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </div>
                  </button>

                  {/* 1-Month Plan */}
                  <button
                    type="button"
                    onClick={() => setSelectedPlan('monthly')}
                    className="w-full p-4 rounded-2xl border text-start flex items-center justify-between gap-3 transition-all"
                    style={{
                      backgroundColor:
                        selectedPlan === 'monthly' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                      borderColor:
                        selectedPlan === 'monthly' ? 'var(--accent)' : 'var(--border-hairline)',
                    }}
                  >
                    <p className="font-display font-bold text-base">{t('ob.s9Plan1')}</p>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono-num font-semibold text-sm text-[var(--text-secondary)]">
                        ₺{formatNum(149.99, 2)}
                        {t('ob.s9PerMonth')}
                      </span>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                          selectedPlan === 'monthly'
                            ? 'text-white border-transparent'
                            : 'border-[var(--border-strong)]'
                        }`}
                        style={
                          selectedPlan === 'monthly'
                            ? { backgroundColor: 'var(--accent)' }
                            : undefined
                        }
                      >
                        {selectedPlan === 'monthly' && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </div>
                  </button>
                </div>

                {/* Social Proof Block */}
                <div className="surface-card rounded-2xl p-4 text-center space-y-1.5">
                  <p className="text-sm font-semibold">{t('ob.s9Trusted')}</p>
                  <div className="flex items-center justify-center gap-2 text-sm">
                    <span className="font-mono-num font-bold">{formatNum(4.8, 1)}</span>
                    <span className="flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-amber-500" />
                      ))}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">· {t('ob.s9Reviews')}</span>
                  </div>
                </div>

                {/* Legal Links & CTA */}
                <div className="space-y-3">
                  <div className="flex items-center justify-center gap-3 text-xs text-[var(--text-muted)]">
                    <button
                      type="button"
                      onClick={() => setLegalModal('privacy')}
                      className="underline underline-offset-2 hover:text-[var(--text-primary)]"
                    >
                      {t('ob.s9Privacy')}
                    </button>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => setLegalModal('terms')}
                      className="underline underline-offset-2 hover:text-[var(--text-primary)]"
                    >
                      {t('ob.s9Terms')}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      completeOnboarding(true, selectedPlan);
                      showToast(`StepStamp Pro · ${t('set.youArePro')}`);
                    }}
                    className="w-full min-h-[54px] rounded-2xl text-base font-semibold transition-transform active:scale-[0.98]"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                  >
                    {t('ob.s9TryFree')}
                  </button>

                  <p className="text-center text-xs text-[var(--text-muted)]">
                    {t('ob.s9CancelAnytime')}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Legal Policy Modal */}
      {legalModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLegalModal(null)}
        >
          <div
            className="surface-card rounded-3xl max-w-md w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold flex items-center gap-2">
                <Lock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                {legalModal === 'privacy' ? t('ob.s9Privacy') : t('ob.s9Terms')}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="w-9 h-9 rounded-xl surface-subtle flex items-center justify-center"
                aria-label={t('nav.close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {legalModal === 'privacy' ? t('ob.legalPrivacyText') : t('ob.legalTermsText')}
            </p>
            <button
              type="button"
              onClick={() => setLegalModal(null)}
              className="w-full min-h-[44px] rounded-xl text-sm font-semibold"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
            >
              {t('nav.understood')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
