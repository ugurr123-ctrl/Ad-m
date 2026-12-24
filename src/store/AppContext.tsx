import { useStepPremium, type StepPremium } from '../native/storeKit';
import { useStepWidgetSync } from '../native/stepWidget';
import { healthKitSupported, readHealthKit, type HealthKitResult } from '../native/healthKit';
import { useDeviceSteps, type DeviceSteps } from '../native/useDeviceSteps';
import { isAppBackup } from './validateBackup';
import React, { createContext, useContext, useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  formatLocalizedNumber,
  getLanguageMeta,
  LanguageCode,
  translate,
  translateWorkoutType,
  TranslationKey,
} from '../i18n';
import { translateStoreToast } from '../i18n/storeToasts';
import { localDate } from '../workout/metrics';
import {
  AccentId,
  AppSettings,
  AppState,
  CalorieEntry,
  ChallengeItem,
  GroupItem,
  HealthPermissionItem,
  HealthSyncSnapshot,
  HeartRateEntry,
  SleepEntry,
  ThemeMode,
  UserProfile,
  WorkoutEntry,
} from '../types';

const STORAGE_KEY = 'adimritim_app_state_v3';

export const ACCENT_SWATCHES: { id: AccentId; name: string; hex: string }[] = [
  { id: 'jade', name: 'Kıyı Turkuazı', hex: '#14827B' },
  { id: 'gold', name: 'Sıcak Kehribar', hex: '#C98A4B' },
  { id: 'sakura', name: 'Mercan Gülü', hex: '#D4726A' },
  { id: 'lagoon', name: 'Derin Mavi', hex: '#1E6FA0' },
  { id: 'sage', name: 'Adaçayı', hex: '#278552' },
  { id: 'plum', name: 'Lavanta', hex: '#6A49BF' },
];

export const DEFAULT_HEALTH_PERMISSIONS: HealthPermissionItem[] = [
  { id: 'steps', label: 'Adım', category: 'activity', enabled: true },
  { id: 'active_energy', label: 'Aktif Enerji', category: 'activity', enabled: true },
  { id: 'flights', label: 'Çıkılan Kat', category: 'activity', enabled: true },
  { id: 'exercise_minutes', label: 'Egzersiz Dakikaları', category: 'activity', enabled: true },
  { id: 'distance', label: 'Yürüme + Koşma Mesafesi', category: 'activity', enabled: true },
  { id: 'birth_date', label: 'Doğum Tarihi', category: 'details', enabled: false },
  { id: 'gender', label: 'Biyolojik Cinsiyet', category: 'details', enabled: false },
  { id: 'height', label: 'Boy', category: 'details', enabled: false },
  { id: 'weight', label: 'Vücut Kütlesi', category: 'details', enabled: false },
  { id: 'heart_rate', label: 'Kalp Atış Hızı', category: 'details', enabled: true },
  { id: 'resting_hr', label: 'Dinlenme Kalp Atış Hızı', category: 'details', enabled: true },
  { id: 'sleep', label: 'Uyku Analizi', category: 'details', enabled: true },
  { id: 'nutrition', label: 'Beslenme Enerjisi', category: 'details', enabled: false },
];

const INITIAL_HEALTH_SYNC: HealthSyncSnapshot = {
  lastSyncedAt:null, sourceName:'', syncedSteps:0,
  restingBpm:null, avgBpm:null, minBpm:null, maxBpm:null,
  sleepHours:null, sleepBedtime:null, sleepWakeTime:null, sleepQuality:null,
  deepPct:0, remPct:0, lightPct:0, syncedMetrics:[],
};

const INITIAL_STATE: AppState = {
  onboardingCompleted: false,
  onboardingStep: 1,
  profile: {
    name: '',
    initials: 'SS',
    gender: '',
    birthYear: 0,
    weightKg: 0,
    heightCm: 0,
    primaryGoal: 'Daha çok yürü',
    dailyStepGoal: 3000,
    isPro: false,
    proPlan: 'free',
  },
  settings: {
    theme: 'light',
    accent: 'jade',
    language: 'tr',
    lightAppIcon: true,
    unitSystem: 'metric',
    weekStartsMonday: true,
    healthSyncEnabled: false,
    motionPermissionGranted: false,
    watchConnected: false,
    notifications: {
      enabled: true,
      morningReminder: true,
      eveningCheck: true,
      streakAlert: true,
      friendActivity: true,
    },
  },
  healthPermissions: DEFAULT_HEALTH_PERMISSIONS,
  todaySteps:0, todayFloors:0, importedStepsDone:false,
  weeklySteps:Array(7).fill(0), thirtyDaySteps:Array(30).fill(0),
  hourlyToday:Array(24).fill(0), hourlyTypical:Array(24).fill(0),
  hourlyAverageDist:Array(24).fill(0), bestDayHourlyDist:Array(24).fill(0), allTimeBaseSteps:0,
  friends: [
    {
      id: 'user-self',
      name: '',
      initials: 'SS',
      stepsToday: 0,
      lastActive: 'Şimdi',
      isUser: true,
    },
  ],
  groups: [
    {
      id: 'tr-yuruyusculeri',
      name: 'Türkiye Yürüyüşçüleri',
      membersCount: 328,
      tagline: 'Türkiye Yürüyüşçüleri topluluğuna hoş geldin.',
      description: 'Her gün birlikte yürüyen, haftalık hedeflerde birbirini motive eden ulusal yürüyüş kulübü.',
      badgeText: 'TR',
      joined: false,
    },
    {
      id: 'adimritim-official',
      name: 'StepStamp Resmi Kulübü',
      membersCount: 10227,
      tagline: 'Resmi StepStamp küresel yürüyüş grubu',
      description: 'Dünya çapındaki üyelerle aylık toplam adım sıralamasında yarışın ve yeni rotalar keşfedin.',
      badgeText: 'AR',
      joined: false,
    },
    {
      id: 'yerisen',
      name: 'Yerisen',
      membersCount: 43,
      tagline: 'En az 1.000 adım günlük alışkanlık grubu',
      description: 'Her gün en az 1.000 adım atarak istikrarlı bir yürüyüş ritmi oluşturan küçük destek grubu.',
      badgeText: 'Y',
      joined: false,
      minStepsNote: 'En az 1.000 adım',
    },
    {
      id: 'istanbul-sahil',
      name: 'İstanbul Sahil Yürüyüşü',
      membersCount: 1412,
      tagline: 'Sabah ve akşam boğaz yürüyüşçüleri',
      description: 'Hafta içi ve hafta sonu tempolu sahil yürüyüşlerini takip eden aktif şehir topluluğu.',
      badgeText: 'İS',
      joined: false,
    },
  ],
  challenges: [
    {
      id: 'monthly-dec',
      type: 'monthly',
      label: 'Aylık Zorluk',
      title: 'Aralık içinde 310.000 adım',
      target: 310000,
      targetOptions: [150000, 250000, 310000, 500000],
      currentProgress: 0,
      unit: 'adım',
      started: false,
    },
    {
      id: 'weekly-10k',
      type: 'weekly',
      label: 'Haftalık Zorluk',
      title: '7 gün boyunca 10.000 adım',
      target: 10000,
      targetOptions: [3000, 5000, 7500, 10000, 15000],
      currentProgress: 0,
      unit: 'gün',
      started: false,
      daysCompleted: [false, false, false, false, false, false, false],
    },
    {
      id: 'daily-sprint',
      type: 'daily',
      label: 'Günlük Zorluk',
      title: 'Bugün 5.000 adıma ulaş',
      target: 5000,
      targetOptions: [3000, 5000, 8000, 10000],
      currentProgress: 0,
      unit: 'adım',
      started: false,
    },
  ],
  workouts: [],
  calories: [],
  heartRates: [],
  sleepLogs: [],
  healthSync: INITIAL_HEALTH_SYNC,
  weightPlan: {
    active: false,
    targetWeightKg: 80,
    weeklyPaceKg: 0.5,
    dailyExtraSteps: 2500,
    completedSessions: 0,
    totalSessions: 12,
  },
  messages: [
    {
      id: 'welcome-msg',
      sender: 'StepStamp Ekibi',
      initials: 'SS',
      text: 'StepStamp’e hoş geldin. İlk antrenmanını kaydetmeye hazır mısın?',
      time: '15:31',
      unread: true,
      type: 'system',
    },
  ],
};

// Formatters in Turkish locale (e.g. 3.000, 34,4)
export function formatTR(value: number, decimals = 0): string {
  return value.toLocaleString('tr-TR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function computeBmi(weightKg: number, heightCm: number): number {
  const hM = heightCm / 100;
  if (hM <= 0) return 0;
  return weightKg / (hM * hM);
}

export function computeStrideMeters(heightCm: number, gender: UserProfile['gender']): number {
  const factor = gender === 'Kadın' ? 0.413 : 0.415;
  return (heightCm * factor) / 100;
}

export function computeDerivedMetrics(
  steps: number,
  profile: UserProfile,
  unitSystem: AppSettings['unitSystem'],
  lang: LanguageCode = 'tr'
) {
  const stride = computeStrideMeters(profile.heightCm, profile.gender);
  const meters = Math.round(steps * stride);
  const kcal = profile.weightKg > 0 ? Math.max(0, Math.round(steps * (0.04 + (profile.weightKg - 70) * 0.00062))) : 0;
  const minutes = Math.max(steps > 0 ? 1 : 0, Math.round(steps / 124));

  let distanceDisplay: string;
  let distanceUnit: string;
  if (unitSystem === 'imperial') {
    const miles = meters / 1609.34;
    distanceDisplay = formatLocalizedNumber(miles, lang, 2);
    distanceUnit = lang === 'tr' ? 'mil' : 'mi';
  } else if (meters >= 1000) {
    distanceDisplay = formatLocalizedNumber(meters / 1000, lang, 2);
    distanceUnit = 'km';
  } else {
    distanceDisplay = formatLocalizedNumber(meters, lang);
    distanceUnit = 'm';
  }

  return {
    meters,
    kcal: Math.max(0, kcal),
    minutes,
    distanceDisplay,
    distanceUnit,
  };
}

export function formatWeight(
  weightKg: number,
  unitSystem: AppSettings['unitSystem'],
  lang: LanguageCode = 'tr'
): string {
  if (unitSystem === 'imperial') {
    return `${formatLocalizedNumber(Math.round(weightKg * 2.20462), lang)} lb`;
  }
  return `${formatLocalizedNumber(weightKg, lang)} kg`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface AppContextValue {
  deviceSteps: DeviceSteps;
  premium: StepPremium;
  health: HealthKitResult | null;
  healthStatus: 'idle' | 'loading' | HealthKitResult['status'];
  healthOptIn: boolean;
  connectHealth: () => Promise<void>;
  refreshHealth: () => Promise<void>;
  disconnectHealth: () => void;
  state: AppState;
  lang: LanguageCode;
  locale: string;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  formatNum: (value: number, decimals?: number) => string;
  setLanguage: (lang: LanguageCode) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  setOnboardingStep: (step: number) => void;
  completeOnboarding: (activatePro?: boolean, plan?: 'yearly' | 'monthly' | 'free') => void;
  resetOnboarding: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleHealthPermission: (id: string) => void;
  toggleAllHealthPermissions: (value: boolean) => void;
  syncFromHealthApp: (options?: { enableCorePermissions?: boolean; silent?: boolean }) => void;
  enableHealthMetricAndSync: (metricId: 'steps' | 'heart_rate' | 'sleep') => void;
  addSteps: (delta: number, floorsDelta?: number) => void;
  importHistoricalSteps: () => void;
  cheerFriend: (id: string) => void;
  toggleGroupMembership: (id: string) => void;
  createGroup: (name: string, tagline: string) => void;
  toggleChallengeStart: (id: string) => void;
  toggleWeeklyChallengeDay: (challengeId: string, dayIdx: number) => void;
  updateChallengeTarget: (id: string, target: number) => void;
  createChallenge: (title: string, target: number, type: 'daily' | 'weekly' | 'monthly') => void;
  addWorkout: (entry: Omit<WorkoutEntry, 'id'> & { id?:string }) => void;
  removeWorkout: (id: string) => void;
  addCalorieEntry: (entry: Omit<CalorieEntry, 'id'>) => void;
  removeCalorieEntry: (id: string) => void;
  addHeartRateEntry: (entry: Omit<HeartRateEntry, 'id'>) => void;
  removeHeartRateEntry: (id: string) => void;
  addSleepEntry: (entry: Omit<SleepEntry, 'id'>) => void;
  removeSleepEntry: (id: string) => void;
  activateWeightPlan: (targetWeightKg: number, weeklyPaceKg: number) => void;
  completeWeightPlanSession: () => void;
  markMessagesRead: () => void;
  addSocialMessage: (text: string) => void;
  exportAppData: () => void;
  exportCsvData: () => void;
  importAppData: (jsonText: string) => boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<AppState>;
        return {
          ...INITIAL_STATE,
          ...parsed,
          profile: { ...INITIAL_STATE.profile, ...(parsed.profile || {}) },
          settings: {
            ...INITIAL_STATE.settings,
            ...(parsed.settings || {}),
            notifications: {
              ...INITIAL_STATE.settings.notifications,
              ...(parsed.settings?.notifications || {}),
            },
          },
          healthSync: {
            ...INITIAL_HEALTH_SYNC,
            ...(parsed.healthSync || {}),
          },
          weightPlan: {
            ...INITIAL_STATE.weightPlan,
            ...(parsed.weightPlan || {}),
          },
        };
      }
    } catch {
      // Fall back to clean initial state
    }
    return INITIAL_STATE;
  });

  const deviceSteps = useDeviceSteps();
  const premium = useStepPremium();
  useStepWidgetSync(deviceSteps,state.profile.dailyStepGoal);

  // A separate opt-in flag prevents old file-import settings from being mistaken
  // for native HealthKit consent. Health measurements never enter AppState/storage.
  const [healthOptIn, setHealthOptIn] = useState(() => {
    try { return localStorage.getItem('stepstamp_healthkit_optin_v1') === 'yes'; } catch { return false; }
  });
  const [health, setHealth] = useState<HealthKitResult | null>(null);
  const [healthStatus, setHealthStatus] = useState<AppContextValue['healthStatus']>('idle');
  const requestGeneration = useRef(0);
  const healthBusy = useRef(false);
  const optedInRef = useRef(healthOptIn);
  const disconnectHealth = useCallback(() => {
    ++requestGeneration.current;
    healthBusy.current = false;
    optedInRef.current = false;
    setHealthOptIn(false);
    setHealth(null);
    setHealthStatus('idle');
    try { localStorage.removeItem('stepstamp_healthkit_optin_v1'); } catch {}
    setState(p => ({ ...p, settings: { ...p.settings, healthSyncEnabled: false } }));
  }, []);
  const loadHealth = useCallback(async (request: boolean) => {
    if (healthBusy.current || (!request && !optedInRef.current)) return;
    if (!healthKitSupported()) { setHealth(null); setHealthStatus('unavailable'); return; }
    healthBusy.current = true;
    const generation = ++requestGeneration.current;
    setHealthStatus('loading');
    // Remove stale data before a read: revoked access must not display cached results.
    setHealth(null);
    try {
      const result = await readHealthKit(request);
      if (generation !== requestGeneration.current) return;
      setHealthStatus(result.status);
      if (result.status === 'ready') {
        setHealth(result);
        if (request) {
          optedInRef.current = true;
          setHealthOptIn(true);
          try { localStorage.setItem('stepstamp_healthkit_optin_v1', 'yes'); } catch {}
          setState(p => ({ ...p, settings: { ...p.settings, healthSyncEnabled: true } }));
        }
      }
    } catch {
      if (generation === requestGeneration.current) setHealthStatus('error');
    } finally {
      if (generation === requestGeneration.current) healthBusy.current = false;
    }
  }, []);
  const connectHealth = useCallback(() => loadHealth(true), [loadHealth]);
  const refreshHealth = useCallback(() => loadHealth(false), [loadHealth]);
  useEffect(() => {
    if (!healthOptIn) return;
    // Refresh on initial app launch, foreground return and while visible.
    // Never request authorization except through the user's explicit connect button.
    if (!healthBusy.current && !health) void refreshHealth();
    const visible = () => { if (!document.hidden) void refreshHealth(); };
    document.addEventListener('visibilitychange', visible);
    const timer = window.setInterval(visible, 120000);
    return () => { document.removeEventListener('visibilitychange', visible); clearInterval(timer); };
  }, [healthOptIn, refreshHealth]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  // Apply theme & accent dynamically on documentElement
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-accent', state.settings.accent);

    const applyTheme = (mode: ThemeMode) => {
      if (mode === 'dark') {
        root.classList.add('dark');
      } else if (mode === 'light') {
        root.classList.remove('dark');
      } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.classList.toggle('dark', prefersDark);
      }
    };

    applyTheme(state.settings.theme);

    if (state.settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyTheme('system');
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, [state.settings.theme, state.settings.accent]);

  // Sync HTML lang and RTL/LTR direction whenever language changes
  useEffect(() => {
    const meta = getLanguageMeta(state.settings.language);
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
  }, [state.settings.language]);

  const activeLang: LanguageCode = state.settings.language || 'tr';
  const activeLocale = getLanguageMeta(activeLang).locale;

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      deviceSteps, premium,
      health, healthStatus, healthOptIn, connectHealth, refreshHealth, disconnectHealth,
      lang: activeLang,
      locale: activeLocale,
      t: (key, params) => translate(activeLang, key, params),
      formatNum: (val, decimals = 0) => formatLocalizedNumber(val, activeLang, decimals),
      setLanguage: (nextLang) => {
        setState((prev) => ({
          ...prev,
          settings: { ...prev.settings, language: nextLang },
        }));
        const meta = getLanguageMeta(nextLang);
        showToast(translate(nextLang, 'set.langChanged', { lang: meta.nativeName }));
      },
      toastMessage,
      showToast,

      setOnboardingStep: (step) =>
        setState((prev) => ({ ...prev, onboardingStep: step })),

      completeOnboarding: (activatePro = false, plan = 'free') =>
        setState((prev) => ({
          ...prev,
          onboardingCompleted: true,
          profile: {
            ...prev.profile,
            isPro: activatePro,
            proPlan: activatePro ? plan : 'free',
          },
        })),

      resetOnboarding: () =>
        setState((prev) => ({
          ...prev,
          onboardingCompleted: false,
          onboardingStep: 1,
        })),

      updateProfile: (patch) =>
        setState((prev) => {
          const nextName = patch.name ?? prev.profile.name;
          const nextInitials = patch.name ? getInitials(patch.name) : prev.profile.initials;
          return {
            ...prev,
            profile: { ...prev.profile, ...patch, name: nextName, initials: nextInitials },
            friends: prev.friends.map((f) =>
              f.isUser ? { ...f, name: nextName, initials: nextInitials } : f
            ),
          };
        }),

      updateSettings: (patch) =>
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            ...patch,
            notifications: patch.notifications
              ? { ...prev.settings.notifications, ...patch.notifications }
              : prev.settings.notifications,
          },
        })),

      toggleHealthPermission: (id) =>
        setState((prev) => ({
          ...prev,
          healthPermissions: prev.healthPermissions.map((item) =>
            item.id === id ? { ...item, enabled: !item.enabled } : item
          ),
        })),

      toggleAllHealthPermissions: (val) =>
        setState((prev) => ({
          ...prev,
          healthPermissions: prev.healthPermissions.map((item) => ({ ...item, enabled: val })),
        })),

      syncFromHealthApp: () => { void (healthOptIn && healthStatus !== 'notDetermined' ? refreshHealth() : connectHealth()); },
      enableHealthMetricAndSync: () => { void connectHealth(); },

      addSteps: (delta, floorsDelta = 0) =>
        setState((prev) => {
          const nextToday = Math.max(0, prev.todaySteps + delta);
          const nextWeekly = [...prev.weeklySteps];
          nextWeekly[nextWeekly.length - 1] = nextToday;
          const nextThirty = [...prev.thirtyDaySteps];
          nextThirty[nextThirty.length - 1] = nextToday;
          const nextHourly = [...prev.hourlyToday];
          nextHourly[nextHourly.length - 1] = nextToday;

          return {
            ...prev,
            todaySteps: nextToday,
            todayFloors: Math.max(0, prev.todayFloors + floorsDelta),
            weeklySteps: nextWeekly,
            thirtyDaySteps: nextThirty,
            hourlyToday: nextHourly,
            friends: prev.friends.map((f) =>
              f.isUser ? { ...f, stepsToday: nextToday, lastActive: 'Şimdi' } : f
            ),
            challenges: prev.challenges.map((c) => {
              if (c.type === 'daily') return { ...c, currentProgress: nextToday };
              if (c.type === 'monthly') return { ...c, currentProgress: prev.allTimeBaseSteps + nextToday };
              return c;
            }),
          };
        }),

      importHistoricalSteps: () => { void (healthOptIn && healthStatus !== 'notDetermined' ? refreshHealth() : connectHealth()); },

      cheerFriend: (id) => {
        setState((prev) => ({
          ...prev,
          friends: prev.friends.map((f) => (f.id === id ? { ...f, cheered: !f.cheered } : f)),
        }));
        showToast(translateStoreToast(activeLang, 'cheerSent'));
      },

      toggleGroupMembership: (id) => {
        setState((prev) => ({
          ...prev,
          groups: prev.groups.map((g) =>
            g.id === id
              ? {
                  ...g,
                  joined: !g.joined,
                  membersCount: g.joined ? g.membersCount - 1 : g.membersCount + 1,
                }
              : g
          ),
        }));
      },

      createGroup: (name, tagline) => {
        const clean = name.trim();
        if (!clean) return;
        const newGroup: GroupItem = {
          id: `grp-${Date.now()}`,
          name: clean,
          membersCount: 1,
          tagline: tagline.trim() || 'Özel yürüyüş topluluğu',
          description: tagline.trim() || 'Arkadaşlarınla günlük adım hedeflerinde yarış.',
          badgeText: getInitials(clean),
          joined: true,
        };
        setState((prev) => ({
          ...prev,
          groups: [newGroup, ...prev.groups],
        }));
        showToast(`"${clean}" grubu oluşturuldu.`);
      },

      toggleChallengeStart: (id) => {
        setState((prev) => ({
          ...prev,
          challenges: prev.challenges.map((c) =>
            c.id === id ? { ...c, started: !c.started } : c
          ),
        }));
      },

      toggleWeeklyChallengeDay: (challengeId, dayIdx) => {
        setState((prev) => ({
          ...prev,
          challenges: prev.challenges.map((c) => {
            if (c.id !== challengeId || !c.daysCompleted) return c;
            const nextDays = [...c.daysCompleted];
            nextDays[dayIdx] = !nextDays[dayIdx];
            const doneCount = nextDays.filter(Boolean).length;
            return { ...c, daysCompleted: nextDays, currentProgress: doneCount, started: true };
          }),
        }));
      },

      updateChallengeTarget: (id, target) => {
        setState((prev) => ({
          ...prev,
          challenges: prev.challenges.map((c) => {
            if (c.id !== id) return c;
            const title =
              c.type === 'monthly'
                ? `Aralık içinde ${formatTR(target)} adım`
                : c.type === 'weekly'
                ? `7 gün boyunca ${formatTR(target)} adım`
                : `Bugün ${formatTR(target)} adıma ulaş`;
            return { ...c, target, title };
          }),
        }));
      },

      createChallenge: (title, target, type) => {
        const newChallenge: ChallengeItem = {
          id: `chl-${Date.now()}`,
          type,
          label: type === 'daily' ? 'Günlük Zorluk' : type === 'weekly' ? 'Haftalık Zorluk' : 'Aylık Zorluk',
          title: title.trim() || `${formatTR(target)} adım zorluğu`,
          target,
          targetOptions: [target],
          currentProgress: type === 'daily' ? state.todaySteps : 0,
          unit: 'adım',
          started: true,
        };
        setState((prev) => ({
          ...prev,
          challenges: [newChallenge, ...prev.challenges],
        }));
        showToast(translateStoreToast(activeLang, 'challengeCreated'));
      },

      addWorkout: (entry) => {
        const newWorkout: WorkoutEntry = { ...entry, id: entry.id ?? `wk-${Date.now()}` };
        setState((prev) => {
          const nextToday = prev.todaySteps + (entry.dateISO && entry.dateISO!==localDate(new Date()) ? 0 : entry.steps);
          const nextWeekly = [...prev.weeklySteps];
          nextWeekly[nextWeekly.length - 1] = nextToday;
          const nextThirty = [...prev.thirtyDaySteps];
          nextThirty[nextThirty.length - 1] = nextToday;
          const nextHourly = [...prev.hourlyToday];
          nextHourly[nextHourly.length - 1] = nextToday;

          return {
            ...prev,
            todaySteps: nextToday,
            weeklySteps: nextWeekly,
            thirtyDaySteps: nextThirty,
            hourlyToday: nextHourly,
            workouts: [newWorkout, ...prev.workouts],
            friends: prev.friends.map((f) =>
              f.isUser ? { ...f, stepsToday: nextToday, lastActive: 'Şimdi' } : f
            ),
            challenges: prev.challenges.map((c) => {
              if (c.type === 'daily') return { ...c, currentProgress: nextToday };
              if (c.type === 'monthly') return { ...c, currentProgress: prev.allTimeBaseSteps + nextToday };
              return c;
            }),
          };
        });
        showToast(
          translateStoreToast(activeLang, 'workoutSaved', {
            type: translateWorkoutType(activeLang, entry.type),
            steps: formatLocalizedNumber(entry.steps, activeLang),
          })
        );
      },

      removeWorkout: (id) => {
        setState((prev) => ({
          ...prev,
          workouts: prev.workouts.filter((w) => w.id !== id),
        }));
        showToast(translateStoreToast(activeLang, 'workoutDeleted'));
      },

      addCalorieEntry: (entry) => {
        setState((prev) => ({
          ...prev,
          calories: [{ ...entry, id: `cal-${Date.now()}` }, ...prev.calories],
        }));
        showToast(
          translateStoreToast(activeLang, 'calorieAdded', {
            title: entry.title,
            kcal: formatLocalizedNumber(entry.kcal, activeLang),
          })
        );
      },

      removeCalorieEntry: (id) => {
        setState((prev) => ({
          ...prev,
          calories: prev.calories.filter((c) => c.id !== id),
        }));
        showToast(translateStoreToast(activeLang, 'calorieDeleted'));
      },

      addHeartRateEntry: (entry) => {
        setState((prev) => ({
          ...prev,
          heartRates: [{ ...entry, id: `hr-${Date.now()}` }, ...prev.heartRates],
        }));
        showToast(translateStoreToast(activeLang, 'hrSaved', { bpm: entry.bpm }));
      },

      removeHeartRateEntry: (id) => {
        setState((prev) => ({
          ...prev,
          heartRates: prev.heartRates.filter((h) => h.id !== id),
        }));
        showToast(translateStoreToast(activeLang, 'hrDeleted'));
      },

      addSleepEntry: (entry) => {
        setState((prev) => ({
          ...prev,
          sleepLogs: [{ ...entry, id: `slp-${Date.now()}` }, ...prev.sleepLogs],
        }));
        showToast(
          translateStoreToast(activeLang, 'sleepSaved', {
            hours: formatLocalizedNumber(entry.hours, activeLang, 1),
          })
        );
      },

      removeSleepEntry: (id) => {
        setState((prev) => ({
          ...prev,
          sleepLogs: prev.sleepLogs.filter((s) => s.id !== id),
        }));
        showToast(translateStoreToast(activeLang, 'sleepDeleted'));
      },

      activateWeightPlan: (targetWeightKg, weeklyPaceKg) => {
        const dailyExtraSteps = Math.round((weeklyPaceKg * 7700) / 7 / 0.045);
        setState((prev) => ({
          ...prev,
          weightPlan: {
            active: true,
            targetWeightKg,
            weeklyPaceKg,
            dailyExtraSteps: Math.min(8000, Math.max(1500, Math.round(dailyExtraSteps / 100) * 100)),
            completedSessions: prev.weightPlan.completedSessions,
            totalSessions: 12,
          },
        }));
        showToast(translateStoreToast(activeLang, 'weightPlanStarted'));
      },

      completeWeightPlanSession: () => {
        setState((prev) => ({
          ...prev,
          weightPlan: {
            ...prev.weightPlan,
            completedSessions: Math.min(
              prev.weightPlan.totalSessions,
              prev.weightPlan.completedSessions + 1
            ),
          },
        }));
        showToast(translateStoreToast(activeLang, 'weightPlanSessionDone'));
      },

      markMessagesRead: () => {
        setState((prev) => {
          if (!prev.messages.some((m) => m.unread)) return prev;
          return {
            ...prev,
            messages: prev.messages.map((m) => (m.unread ? { ...m, unread: false } : m)),
          };
        });
      },

      addSocialMessage: (text) => {
        const clean = text.trim();
        if (!clean) return;
        setState((prev) => ({
          ...prev,
          messages: [
            {
              id: `note-${Date.now()}`,
              sender: prev.profile.name,
              initials: prev.profile.initials,
              text: clean,
              time: 'Şimdi',
              unread: false,
              type: 'friend',
            },
            ...prev.messages,
          ],
        }));
      },

      exportAppData: () => {
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stepstamp-yedek-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(translateStoreToast(activeLang, 'exportedJson'));
      },

      exportCsvData: () => {
        const headers = ['Gun', 'Adim', 'Tahmini_Mesafe_m', 'Tahmini_Kalori_kcal'];
        const rows = state.thirtyDaySteps.map((steps, i) => {
          const derived = computeDerivedMetrics(steps, state.profile, 'metric', activeLang);
          return [`Gun_${i + 1}`, steps, derived.meters, derived.kcal].join(',');
        });
        const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `stepstamp-adimlar-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(translateStoreToast(activeLang, 'exportedCsv'));
      },

      importAppData: (jsonText) => {
        try {
          const parsed: unknown = JSON.parse(jsonText);
          if (!isAppBackup(parsed)) {
            showToast(translateStoreToast(activeLang, 'importInvalid'));
            return false;
          }
          setState((prev) => ({
            ...prev,
            ...parsed,
            profile: { ...prev.profile, ...(parsed.profile || {}) },
            settings: {
              ...prev.settings,
              ...(parsed.settings || {}),
              notifications: {
                ...prev.settings.notifications,
                ...(parsed.settings?.notifications || {}),
              },
            },
            weightPlan: { ...prev.weightPlan, ...(parsed.weightPlan || {}) },
            healthSync: { ...prev.healthSync, ...(parsed.healthSync || {}) },
          }));
          showToast(translateStoreToast(activeLang, 'importSuccess'));
          return true;
        } catch {
          showToast(translateStoreToast(activeLang, 'importReadError'));
          return false;
        }
      },
    }),
    [state, toastMessage, deviceSteps, premium, health, healthStatus, healthOptIn, connectHealth, refreshHealth, disconnectHealth]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
