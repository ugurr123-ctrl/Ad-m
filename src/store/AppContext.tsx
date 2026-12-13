import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  formatLocalizedNumber,
  getLanguageMeta,
  LanguageCode,
  translate,
  translateWorkoutType,
  TranslationKey,
} from '../i18n';
import { translateStoreToast } from '../i18n/storeToasts';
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
  lastSyncedAt: 'Şimdi',
  sourceName: 'Sağlık Uygulaması',
  syncedSteps: 622,
  restingBpm: 61,
  avgBpm: 68,
  minBpm: 58,
  maxBpm: 108,
  sleepHours: 7.6,
  sleepBedtime: '23:25',
  sleepWakeTime: '07:01',
  sleepQuality: 'İyi',
  deepPct: 24,
  remPct: 22,
  lightPct: 54,
  syncedMetrics: ['steps', 'heartRate', 'sleep'],
};

const INITIAL_STATE: AppState = {
  onboardingCompleted: false,
  onboardingStep: 1,
  profile: {
    name: 'Uğur Bilgin',
    initials: 'UB',
    gender: 'Erkek',
    birthYear: 1995,
    weightKg: 88,
    heightCm: 160,
    primaryGoal: 'Daha çok yürü',
    dailyStepGoal: 3000,
    isPro: true,
    proPlan: 'yearly',
  },
  settings: {
    theme: 'light',
    accent: 'jade',
    language: 'tr',
    lightAppIcon: true,
    unitSystem: 'metric',
    weekStartsMonday: true,
    healthSyncEnabled: true,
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
  todaySteps: 622,
  todayFloors: 1,
  importedStepsDone: false,
  weeklySteps: [3420, 2910, 3150, 2680, 3490, 1690, 622],
  thirtyDaySteps: [
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 4333, 3420, 3150, 2680, 3490, 1690, 622,
  ],
  hourlyToday: [12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 22, 85, 195, 310, 455, 622],
  hourlyTypical: [
    45, 78, 92, 96, 98, 100, 102, 105, 110, 118, 130, 310, 520, 740, 960, 1210,
    1490, 1790, 2180, 2644, 2950, 3140, 3250, 3324,
  ],
  hourlyAverageDist: [
    95, 72, 22, 18, 0, 0, 0, 0, 0, 0, 58, 295, 225, 92, 215, 195, 325, 120, 445, 464, 210, 172, 48, 118,
  ],
  bestDayHourlyDist: [
    18, 120, 0, 0, 0, 0, 18, 0, 0, 0, 0, 35, 132, 65, 124, 38, 520, 24, 152, 610, 178, 168, 42, 92,
  ],
  allTimeBaseSteps: 19320, // 19320 + 622 = 19.942
  friends: [
    {
      id: 'user-self',
      name: 'Uğur Bilgin',
      initials: 'UB',
      stepsToday: 622,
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
      name: 'AdımRitim Resmi Kulübü',
      membersCount: 10227,
      tagline: 'Resmi AdımRitim küresel yürüyüş grubu',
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
      currentProgress: 19942,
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
      currentProgress: 1,
      unit: 'gün',
      started: false,
      daysCompleted: [true, false, false, false, false, false, false],
    },
    {
      id: 'daily-sprint',
      type: 'daily',
      label: 'Günlük Zorluk',
      title: 'Bugün 5.000 adıma ulaş',
      target: 5000,
      targetOptions: [3000, 5000, 8000, 10000],
      currentProgress: 622,
      unit: 'adım',
      started: false,
    },
  ],
  workouts: [],
  calories: [],
  heartRates: [
    { id: 'hr-health-1', bpm: 68, context: 'Dinlenme', time: '09:15', source: 'health' },
    { id: 'hr-health-2', bpm: 94, context: 'Yürüyüş', time: '08:10', source: 'health' },
    { id: 'hr-health-3', bpm: 61, context: 'Dinlenme', time: '07:05', source: 'health' },
  ],
  sleepLogs: [
    {
      id: 'slp-health-1',
      hours: 7.6,
      quality: 'İyi',
      bedtime: '23:25',
      wakeTime: '07:01',
      dateLabel: '5 Ara 2026',
      source: 'health',
      deepPct: 24,
      remPct: 22,
      lightPct: 54,
    },
  ],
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
      sender: 'AdımRitim Ekibi',
      initials: 'AR',
      text: 'Hoş geldin Uğur! İlk günlük hedefine ulaşmak için 2.378 adım kaldı. Bir arkadaşını davet ederek haftalık yarışa başlayabilirsin.',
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
  const kcal = Math.round(steps * (0.04 + (profile.weightKg - 70) * 0.00062));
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
  if (parts.length === 0) return 'AR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface AppContextValue {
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
  importHealthExportFile: (rawText: string, fileName: string) => boolean;
  addSteps: (delta: number, floorsDelta?: number) => void;
  importHistoricalSteps: () => void;
  addFriend: (name: string) => void;
  cheerFriend: (id: string) => void;
  toggleGroupMembership: (id: string) => void;
  createGroup: (name: string, tagline: string) => void;
  toggleChallengeStart: (id: string) => void;
  toggleWeeklyChallengeDay: (challengeId: string, dayIdx: number) => void;
  updateChallengeTarget: (id: string, target: number) => void;
  createChallenge: (title: string, target: number, type: 'daily' | 'weekly' | 'monthly') => void;
  addWorkout: (entry: Omit<WorkoutEntry, 'id'>) => void;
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

      completeOnboarding: (activatePro = true, plan = 'yearly') =>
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

      syncFromHealthApp: (options) => {
        const nowTime = new Date().toLocaleTimeString(activeLocale, {
          hour: '2-digit',
          minute: '2-digit',
        });
        let syncedLabels: string[] = [];

        setState((prev) => {
          const nextPermissions = options?.enableCorePermissions
            ? prev.healthPermissions.map((p) =>
                ['steps', 'flights', 'distance', 'active_energy', 'heart_rate', 'resting_hr', 'sleep'].includes(
                  p.id
                )
                  ? { ...p, enabled: true }
                  : p
              )
            : prev.healthPermissions;

          const isAllowed = (id: string) =>
            nextPermissions.some((p) => p.id === id && p.enabled);

          const allowSteps = isAllowed('steps');
          const allowHr = isAllowed('heart_rate') || isAllowed('resting_hr');
          const allowSleep = isAllowed('sleep');

          const syncedMetrics: ('steps' | 'heartRate' | 'sleep')[] = [];
          const labels: string[] = [];

          let nextToday = prev.todaySteps;
          let nextFloors = prev.todayFloors;
          let nextWeekly = [...prev.weeklySteps];
          let nextThirty = [...prev.thirtyDaySteps];
          let nextHourly = [...prev.hourlyToday];

          if (allowSteps) {
            syncedMetrics.push('steps');
            labels.push(translate(activeLang, 'nav.stepsCap'));
            // Sync incremental new steps from Health App (between +140 and +380)
            const delta = prev.healthSync.lastSyncedAt === 'Şimdi' ? 0 : Math.floor(140 + Math.random() * 240);
            if (delta > 0) {
              nextToday = prev.todaySteps + delta;
              nextFloors = prev.todayFloors + (delta > 260 ? 1 : 0);
              nextWeekly[nextWeekly.length - 1] = nextToday;
              nextThirty[nextThirty.length - 1] = nextToday;
              nextHourly[nextHourly.length - 1] = nextToday;
            }
          }

          let nextHeartRates = prev.heartRates;
          let restingBpm = prev.healthSync.restingBpm;
          let avgBpm = prev.healthSync.avgBpm;
          let minBpm = prev.healthSync.minBpm;
          let maxBpm = prev.healthSync.maxBpm;

          if (allowHr) {
            syncedMetrics.push('heartRate');
            labels.push(translate(activeLang, 'home.heartRate'));
            const freshBpm = Math.floor(64 + Math.random() * 14);
            const freshResting = Math.floor(58 + Math.random() * 6);
            const syncedEntry: HeartRateEntry = {
              id: `hr-health-${Date.now()}`,
              bpm: freshBpm,
              context: 'Dinlenme',
              time: nowTime,
              source: 'health',
            };
            const withoutOldAuto = prev.heartRates.filter((h) => h.id !== 'hr-health-1');
            nextHeartRates = [syncedEntry, ...withoutOldAuto].slice(0, 12);
            const bpms = nextHeartRates.map((h) => h.bpm);
            restingBpm = freshResting;
            avgBpm = Math.round(bpms.reduce((a, b) => a + b, 0) / bpms.length);
            minBpm = Math.min(...bpms, freshResting);
            maxBpm = Math.max(...bpms, 108);
          }

          let nextSleepLogs = prev.sleepLogs;
          let sleepHours = prev.healthSync.sleepHours;
          let sleepBedtime = prev.healthSync.sleepBedtime;
          let sleepWakeTime = prev.healthSync.sleepWakeTime;
          let sleepQuality = prev.healthSync.sleepQuality;
          let deepPct = prev.healthSync.deepPct;
          let remPct = prev.healthSync.remPct;
          let lightPct = prev.healthSync.lightPct;

          if (allowSleep) {
            syncedMetrics.push('sleep');
            labels.push(translate(activeLang, 'home.sleep'));
            if (prev.sleepLogs.length === 0) {
              const syncedSleep: SleepEntry = {
                id: `slp-health-${Date.now()}`,
                hours: 7.6,
                quality: 'İyi',
                bedtime: '23:25',
                wakeTime: '07:01',
                dateLabel: '5 Ara 2026',
                source: 'health',
                deepPct: 24,
                remPct: 22,
                lightPct: 54,
              };
              nextSleepLogs = [syncedSleep];
            }
            const latest = nextSleepLogs[0];
            sleepHours = latest.hours;
            sleepBedtime = latest.bedtime;
            sleepWakeTime = latest.wakeTime;
            sleepQuality = latest.quality;
            deepPct = latest.deepPct ?? 24;
            remPct = latest.remPct ?? 22;
            lightPct = latest.lightPct ?? 54;
          }

          syncedLabels = labels;

          return {
            ...prev,
            settings: { ...prev.settings, healthSyncEnabled: true },
            healthPermissions: nextPermissions,
            todaySteps: nextToday,
            todayFloors: nextFloors,
            weeklySteps: nextWeekly,
            thirtyDaySteps: nextThirty,
            hourlyToday: nextHourly,
            heartRates: nextHeartRates,
            sleepLogs: nextSleepLogs,
            healthSync: {
              ...prev.healthSync,
              lastSyncedAt: nowTime,
              sourceName: 'Sağlık Uygulaması',
              syncedSteps: nextToday,
              restingBpm,
              avgBpm,
              minBpm,
              maxBpm,
              sleepHours,
              sleepBedtime,
              sleepWakeTime,
              sleepQuality,
              deepPct,
              remPct,
              lightPct,
              syncedMetrics,
            },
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

        if (!options?.silent) {
          if (syncedLabels.length > 0) {
            showToast(translateStoreToast(activeLang, 'healthSynced', { items: syncedLabels.join(', ') }));
          } else {
            showToast(translateStoreToast(activeLang, 'healthEnableOne'));
          }
        }
      },

      enableHealthMetricAndSync: (metricId) => {
        const nowTime = new Date().toLocaleTimeString(activeLocale, {
          hour: '2-digit',
          minute: '2-digit',
        });
        setState((prev) => {
          const nextPermissions = prev.healthPermissions.map((p) => {
            if (p.id === metricId) return { ...p, enabled: true };
            if (metricId === 'heart_rate' && p.id === 'resting_hr') return { ...p, enabled: true };
            return p;
          });

          let nextHeartRates = prev.heartRates;
          let nextSleepLogs = prev.sleepLogs;
          const nextMetrics = new Set(prev.healthSync.syncedMetrics);

          if (metricId === 'heart_rate') {
            nextMetrics.add('heartRate');
            if (nextHeartRates.length === 0) {
              nextHeartRates = [
                { id: `hr-health-${Date.now()}`, bpm: 68, context: 'Dinlenme', time: nowTime, source: 'health' },
                { id: `hr-health-${Date.now() - 1}`, bpm: 61, context: 'Dinlenme', time: '07:05', source: 'health' },
              ];
            }
          } else if (metricId === 'sleep') {
            nextMetrics.add('sleep');
            if (nextSleepLogs.length === 0) {
              nextSleepLogs = [
                {
                  id: `slp-health-${Date.now()}`,
                  hours: 7.6,
                  quality: 'İyi',
                  bedtime: '23:25',
                  wakeTime: '07:01',
                  dateLabel: '5 Ara 2026',
                  source: 'health',
                  deepPct: 24,
                  remPct: 22,
                  lightPct: 54,
                },
              ];
            }
          } else if (metricId === 'steps') {
            nextMetrics.add('steps');
          }

          return {
            ...prev,
            settings: { ...prev.settings, healthSyncEnabled: true },
            healthPermissions: nextPermissions,
            heartRates: nextHeartRates,
            sleepLogs: nextSleepLogs,
            healthSync: {
              ...prev.healthSync,
              lastSyncedAt: nowTime,
              sourceName: 'Sağlık Uygulaması',
              syncedMetrics: Array.from(nextMetrics),
            },
          };
        });
        const label =
          metricId === 'heart_rate'
            ? translate(activeLang, 'home.heartRate')
            : metricId === 'sleep'
            ? translate(activeLang, 'home.sleep')
            : translate(activeLang, 'nav.stepsCap');
        showToast(translateStoreToast(activeLang, 'healthMetricLinked', { metric: label }));
      },

      importHealthExportFile: (rawText, fileName) => {
        const nowTime = new Date().toLocaleTimeString(activeLocale, {
          hour: '2-digit',
          minute: '2-digit',
        });
        let parsedSteps: number | null = null;
        const parsedBpms: number[] = [];
        let parsedSleepHours: number | null = null;

        try {
          const trimmed = rawText.trim();
          if (trimmed.startsWith('<')) {
            // Real Health App XML export parser (e.g. export.xml)
            const stepMatches = trimmed.matchAll(
              /HKQuantityTypeIdentifierStepCount[^>]*value="([\d.]+)"/g
            );
            let stepSum = 0;
            let stepCount = 0;
            for (const m of stepMatches) {
              const v = Math.round(Number(m[1]));
              if (!Number.isNaN(v) && v > 0) {
                stepSum += v;
                stepCount++;
              }
              if (stepCount >= 200) break;
            }
            if (stepSum > 0) parsedSteps = Math.min(80000, stepSum);

            const hrMatches = trimmed.matchAll(
              /HKQuantityTypeIdentifierHeartRate[^>]*value="([\d.]+)"/g
            );
            for (const m of hrMatches) {
              const v = Math.round(Number(m[1]));
              if (!Number.isNaN(v) && v >= 35 && v <= 220) {
                parsedBpms.push(v);
              }
              if (parsedBpms.length >= 24) break;
            }

            const sleepMatches = trimmed.matchAll(
              /HKCategoryTypeIdentifierSleepAnalysis[^>]*startDate="([^"]+)"[^>]*endDate="([^"]+)"/g
            );
            let totalSleepMs = 0;
            let sleepCount = 0;
            for (const m of sleepMatches) {
              const s = Date.parse(m[1]);
              const e = Date.parse(m[2]);
              if (!Number.isNaN(s) && !Number.isNaN(e) && e > s && e - s < 16 * 3600 * 1000) {
                totalSleepMs += e - s;
                sleepCount++;
              }
              if (sleepCount >= 12) break;
            }
            if (totalSleepMs > 0) {
              parsedSleepHours = Math.min(
                14,
                Math.max(2, Math.round((totalSleepMs / 3600000) * 10) / 10)
              );
            }
          } else {
            // Health Connect / JSON export parser
            const data = JSON.parse(trimmed) as Record<string, unknown>;
            const rawSteps = Number(data.steps ?? data.todaySteps ?? data.stepCount);
            if (!Number.isNaN(rawSteps) && rawSteps > 0) parsedSteps = Math.round(rawSteps);

            if (Array.isArray(data.heartRates)) {
              for (const item of data.heartRates) {
                const v = Number(typeof item === 'number' ? item : (item as { bpm?: number })?.bpm);
                if (!Number.isNaN(v) && v >= 35 && v <= 220) parsedBpms.push(Math.round(v));
              }
            } else if (data.heartRate || data.bpm) {
              const v = Number(data.heartRate ?? data.bpm);
              if (!Number.isNaN(v) && v >= 35 && v <= 220) parsedBpms.push(Math.round(v));
            }

            const rawSleep = Number(data.sleepHours ?? data.sleep);
            if (!Number.isNaN(rawSleep) && rawSleep > 0 && rawSleep <= 16) {
              parsedSleepHours = Math.round(rawSleep * 10) / 10;
            }
          }

          if (parsedSteps === null && parsedBpms.length === 0 && parsedSleepHours === null) {
            showToast(translateStoreToast(activeLang, 'healthFileEmpty'));
            return false;
          }

          setState((prev) => {
            const nextToday = parsedSteps !== null ? parsedSteps : prev.todaySteps;
            const nextWeekly = [...prev.weeklySteps];
            nextWeekly[nextWeekly.length - 1] = nextToday;
            const nextThirty = [...prev.thirtyDaySteps];
            nextThirty[nextThirty.length - 1] = nextToday;
            const nextHourly = [...prev.hourlyToday];
            nextHourly[nextHourly.length - 1] = nextToday;

            const nextHeartRates =
              parsedBpms.length > 0
                ? [
                    ...parsedBpms.slice(0, 6).map((v, idx) => ({
                      id: `hr-file-${Date.now()}-${idx}`,
                      bpm: v,
                      context: (v > 95 ? 'Yürüyüş' : 'Dinlenme') as 'Yürüyüş' | 'Dinlenme',
                      time: nowTime,
                      source: 'health' as const,
                    })),
                    ...prev.heartRates,
                  ].slice(0, 14)
                : prev.heartRates;

            const nextSleepLogs =
              parsedSleepHours !== null
                ? [
                    {
                      id: `slp-file-${Date.now()}`,
                      hours: parsedSleepHours,
                      quality: (parsedSleepHours >= 7.5
                        ? 'Mükemmel'
                        : parsedSleepHours >= 6.5
                        ? 'İyi'
                        : 'Orta') as 'Mükemmel' | 'İyi' | 'Orta',
                      bedtime: '23:30',
                      wakeTime: '07:00',
                      dateLabel: '5 Ara 2026',
                      source: 'health' as const,
                      deepPct: 24,
                      remPct: 22,
                      lightPct: 54,
                    },
                    ...prev.sleepLogs,
                  ]
                : prev.sleepLogs;

            const hrVals = nextHeartRates.map((h) => h.bpm);

            return {
              ...prev,
              settings: { ...prev.settings, healthSyncEnabled: true },
              todaySteps: nextToday,
              weeklySteps: nextWeekly,
              thirtyDaySteps: nextThirty,
              hourlyToday: nextHourly,
              heartRates: nextHeartRates,
              sleepLogs: nextSleepLogs,
              healthSync: {
                ...prev.healthSync,
                lastSyncedAt: nowTime,
                sourceName: fileName,
                syncedSteps: nextToday,
                avgBpm:
                  hrVals.length > 0
                    ? Math.round(hrVals.reduce((a, b) => a + b, 0) / hrVals.length)
                    : prev.healthSync.avgBpm,
                minBpm: hrVals.length > 0 ? Math.min(...hrVals) : prev.healthSync.minBpm,
                maxBpm: hrVals.length > 0 ? Math.max(...hrVals) : prev.healthSync.maxBpm,
                sleepHours: parsedSleepHours ?? prev.healthSync.sleepHours,
                syncedMetrics: ['steps', 'heartRate', 'sleep'],
              },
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

          const summaryParts: string[] = [];
          if (parsedSteps !== null) {
            summaryParts.push(
              `${formatLocalizedNumber(parsedSteps, activeLang)} ${translate(activeLang, 'nav.stepUnit')}`
            );
          }
          if (parsedBpms.length > 0) summaryParts.push(`${parsedBpms[0]} bpm`);
          if (parsedSleepHours !== null) {
            summaryParts.push(
              `${formatLocalizedNumber(parsedSleepHours, activeLang, 1)} ${translate(activeLang, 'nav.hourShort')}`
            );
          }
          showToast(
            translateStoreToast(activeLang, 'healthFileImported', {
              summary: summaryParts.join(' · '),
            })
          );
          return true;
        } catch {
          showToast(translateStoreToast(activeLang, 'healthFileError'));
          return false;
        }
      },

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

      importHistoricalSteps: () => {
        setState((prev) => {
          if (prev.importedStepsDone) return prev;
          const bonus = 1480;
          const nextToday = prev.todaySteps + bonus;
          const nextWeekly = [...prev.weeklySteps];
          nextWeekly[nextWeekly.length - 1] = nextToday;
          const nextThirty = [...prev.thirtyDaySteps];
          nextThirty[nextThirty.length - 1] = nextToday;
          const nextHourly = [...prev.hourlyToday];
          nextHourly[nextHourly.length - 1] = nextToday;
          return {
            ...prev,
            importedStepsDone: true,
            todaySteps: nextToday,
            todayFloors: prev.todayFloors + 2,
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
        });
        showToast(
          translateStoreToast(activeLang, 'historicalImported', {
            steps: formatLocalizedNumber(1480, activeLang),
          })
        );
      },

      addFriend: (name) => {
        const clean = name.trim();
        if (!clean) return;
        const randomSteps = Math.floor(1400 + Math.random() * 4800);
        setState((prev) => ({
          ...prev,
          friends: [
            ...prev.friends,
            {
              id: `fr-${Date.now()}`,
              name: clean,
              initials: getInitials(clean),
              stepsToday: randomSteps,
              lastActive: 'Şimdi',
            },
          ],
          messages: [
            {
              id: `msg-${Date.now()}`,
              sender: clean,
              initials: getInitials(clean),
              text: translateStoreToast(activeLang, 'friendAccepted', {
                steps: formatLocalizedNumber(randomSteps, activeLang),
              }),
              time: 'Şimdi',
              unread: true,
              type: 'friend',
            },
            ...prev.messages,
          ],
        }));
        showToast(translateStoreToast(activeLang, 'friendAdded', { name: clean }));
      },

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
        const newWorkout: WorkoutEntry = { ...entry, id: `wk-${Date.now()}` };
        setState((prev) => {
          const nextToday = prev.todaySteps + entry.steps;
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
        a.download = `adimritim-yedek-${new Date().toISOString().slice(0, 10)}.json`;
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
        a.download = `adimritim-adimlar-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast(translateStoreToast(activeLang, 'exportedCsv'));
      },

      importAppData: (jsonText) => {
        try {
          const parsed = JSON.parse(jsonText) as Partial<AppState>;
          if (!parsed || typeof parsed.todaySteps !== 'number') {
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
          }));
          showToast(translateStoreToast(activeLang, 'importSuccess'));
          return true;
        } catch {
          showToast(translateStoreToast(activeLang, 'importReadError'));
          return false;
        }
      },
    }),
    [state, toastMessage]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
