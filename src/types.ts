import type { RoutePoint } from './workout/metrics';
import type { LanguageCode } from './i18n/types';
export type { LanguageCode };

export type ThemeMode = 'system' | 'dark' | 'light';
export type AccentId = 'jade' | 'gold' | 'sakura' | 'lagoon' | 'sage' | 'plum';
export type UnitSystem = 'metric' | 'imperial';
export type MainTab = 'home' | 'explore' | 'social' | 'insights';
export type PeriodTab = 'G' | 'H' | 'A';
export type InsightMetric = 'steps' | 'distance' | 'calories';

export interface HealthPermissionItem {
  id: string;
  label: string;
  category: 'activity' | 'details';
  enabled: boolean;
}

export interface UserProfile {
  name: string;
  initials: string;
  gender: 'Erkek' | 'Kadın' | 'Belirtmek İstemiyorum' | '';
  birthYear: number;
  weightKg: number;
  heightCm: number;
  primaryGoal: string;
  dailyStepGoal: number;
  isPro: boolean;
  proPlan: 'yearly' | 'monthly' | 'free';
}

export interface FriendEntry {
  id: string;
  name: string;
  initials: string;
  stepsToday: number;
  lastActive: string;
  isUser?: boolean;
  cheered?: boolean;
}

export interface GroupItem {
  id: string;
  name: string;
  membersCount: number;
  tagline: string;
  description: string;
  badgeText: string;
  joined: boolean;
  minStepsNote?: string;
}

export interface ChallengeItem {
  id: string;
  type: 'monthly' | 'weekly' | 'daily' | 'custom';
  label: string;
  title: string;
  target: number;
  targetOptions: number[];
  currentProgress: number;
  unit: string;
  started: boolean;
  daysCompleted?: boolean[];
}

export interface WorkoutEntry {
  id: string;
  type: 'Yürüyüş' | 'Koşu' | 'Doğa Yürüyüşü' | 'Bisiklet';
  dateDay: number; // Legacy date fallback
  dateISO?: string;
  durationSec?: number;
  route?: RoutePoint[];
  distanceSource?: 'gps' | 'manual' | 'none';
  caloriesEstimated?: boolean;
  durationMin: number;
  distanceM: number;
  calories: number;
  steps: number;
  timeLabel: string;
}

export interface CalorieEntry {
  id: string;
  title: string;
  kcal: number;
  time: string;
}

export interface HeartRateEntry {
  id: string;
  bpm: number;
  context: 'Dinlenme' | 'Yürüyüş' | 'Antrenman';
  time: string;
  source?: 'health' | 'manual' | 'bluetooth';
}

export interface SleepEntry {
  id: string;
  hours: number;
  quality: 'Mükemmel' | 'İyi' | 'Orta';
  bedtime: string;
  wakeTime: string;
  dateLabel: string;
  source?: 'health' | 'manual';
  deepPct?: number;
  remPct?: number;
  lightPct?: number;
}

export interface HealthSyncSnapshot {
  lastSyncedAt: string | null;
  sourceName: string;
  syncedSteps: number;
  restingBpm: number | null;
  avgBpm: number | null;
  minBpm: number | null;
  maxBpm: number | null;
  sleepHours: number | null;
  sleepBedtime: string | null;
  sleepWakeTime: string | null;
  sleepQuality: 'Mükemmel' | 'İyi' | 'Orta' | null;
  deepPct: number;
  remPct: number;
  lightPct: number;
  syncedMetrics: ('steps' | 'heartRate' | 'sleep')[];
}

export interface WeightLossPlanState {
  active: boolean;
  targetWeightKg: number;
  weeklyPaceKg: number;
  dailyExtraSteps: number;
  completedSessions: number;
  totalSessions: number;
}

export interface SocialMessage {
  id: string;
  sender: string;
  initials: string;
  text: string;
  time: string;
  unread: boolean;
  type: 'system' | 'friend' | 'challenge';
}

export interface NotificationSettings {
  enabled: boolean;
  morningReminder: boolean;
  eveningCheck: boolean;
  streakAlert: boolean;
  friendActivity: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentId;
  language: LanguageCode;
  lightAppIcon: boolean;
  unitSystem: UnitSystem;
  weekStartsMonday: boolean;
  healthSyncEnabled: boolean;
  motionPermissionGranted: boolean;
  watchConnected: boolean;
  notifications: NotificationSettings;
}

export type QuickActionType =
  | 'calories'
  | 'workout'
  | 'sleep'
  | 'heartRate'
  | 'weight'
  | 'weightPlan'
  | 'createChallenge'
  | 'inviteFriend'
  | 'editGoal'
  | null;

export interface AppState {
  onboardingCompleted: boolean;
  onboardingStep: number;
  profile: UserProfile;
  settings: AppSettings;
  healthPermissions: HealthPermissionItem[];
  todaySteps: number;
  todayFloors: number;
  importedStepsDone: boolean;
  weeklySteps: number[]; // P, P, S, Ç, P, C, C (index 6 is today)
  thirtyDaySteps: number[]; // Last 30 days
  hourlyToday: number[]; // 24 hours cumulative up to 15:34
  hourlyTypical: number[]; // 24 hours typical cumulative
  hourlyAverageDist: number[]; // 24 hours bar distribution (avg day)
  bestDayHourlyDist: number[]; // 24 hours bar distribution (29 Kas 2026)
  allTimeBaseSteps: number; // Base steps before today's additions
  friends: FriendEntry[];
  groups: GroupItem[];
  challenges: ChallengeItem[];
  workouts: WorkoutEntry[];
  calories: CalorieEntry[];
  heartRates: HeartRateEntry[];
  sleepLogs: SleepEntry[];
  healthSync: HealthSyncSnapshot;
  stepImports?: import("./store/insightsHistory").StepImport[];
  weightPlan: WeightLossPlanState;
  messages: SocialMessage[];
}
