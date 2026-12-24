import { Capacitor, registerPlugin } from '@capacitor/core';

export type ReminderSlot = 'morning' | 'evening';
export type ReminderTime = { hour: number; minute: number };
export type NotificationState = {
  permission: 'notDetermined' | 'denied' | 'authorized' | 'provisional' | 'unknown' | 'unavailable' | 'error';
  alertsEnabled: boolean;
  daily: Partial<Record<ReminderSlot, ReminderTime>>;
  testPending: boolean;
};
export interface NotificationBridge {
  status(): Promise<unknown>;
  requestPermission(): Promise<unknown>;
  scheduleDaily(options: ReminderTime & {slot: ReminderSlot; language: string}): Promise<unknown>;
  scheduleTest(options: {language: string}): Promise<unknown>;
  cancel(options: {slot: ReminderSlot | 'test'}): Promise<unknown>;
  openSettings(): Promise<{opened: boolean}>;
}
const plugin = registerPlugin<NotificationBridge>('StepStampNotifications');
export const DEFAULT_REMINDER_TIMES = { morning: '09:00', evening: '19:00' };
const key = 'stepstamp_reminder_times_v1';
const empty = (permission: NotificationState['permission']): NotificationState =>
  ({permission, alertsEnabled: false, daily: {}, testPending: false});
export function canSchedule(state: NotificationState) {
  return state.permission === 'authorized' || state.permission === 'provisional';
}
export function parseReminderTime(time: string): ReminderTime | null {
  if (!/^\d{2}:\d{2}$/.test(time)) return null;
  const [hour, minute] = time.split(':').map(Number);
  return hour < 24 && minute < 60 ? { hour, minute } : null;
}
export function formatReminderTime(time: ReminderTime) {
  return [time.hour, time.minute].map(v => String(v).padStart(2, '0')).join(':');
}
export function normalizeNotificationState(input: unknown): NotificationState {
  if (!input || typeof input !== 'object') return empty('error');
  const data = input as Partial<NotificationState>;
  if (!['notDetermined','denied','authorized','provisional','unknown','unavailable','error'].includes(data.permission ?? '')) return empty('error');
  const state = empty(data.permission!);
  state.alertsEnabled = data.alertsEnabled === true;
  for (const slot of ['morning','evening'] as const) {
    const val = data.daily?.[slot];
    if (val && Number.isInteger(val.hour) && Number.isInteger(val.minute) &&
       val.hour >= 0 && val.hour < 24 && val.minute >= 0 && val.minute < 60) state.daily[slot] = {hour: val.hour, minute: val.minute};
  }
  state.testPending = data.testPending === true;
  return state;
}
export function loadReminderTimes(storage: Pick<Storage,'getItem'> = localStorage) {
  try {
    const raw = JSON.parse(storage.getItem(key) || '{}');
    return {
      morning: typeof raw?.morning === 'string' && parseReminderTime(raw.morning) ? raw.morning : DEFAULT_REMINDER_TIMES.morning,
      evening: typeof raw?.evening === 'string' && parseReminderTime(raw.evening) ? raw.evening : DEFAULT_REMINDER_TIMES.evening
    };
  } catch { return {...DEFAULT_REMINDER_TIMES}; }
}
export function saveReminderTimes(times: Record<ReminderSlot,string>, storage: Pick<Storage,'setItem'> = localStorage) {
  try { storage.setItem(key, JSON.stringify(times)); } catch { /* preferences are optional */ }
}
export function createNotificationClient(bridge: NotificationBridge | null) {
  const read = async (action: () => Promise<unknown>) => {
    if (!bridge) return empty('unavailable');
    try { return normalizeNotificationState(await action()); }
    catch { return empty('error'); }
  };
  return {
    status: () => read(() => bridge!.status()),
    requestPermission: () => read(() => bridge!.requestPermission()),
    scheduleDaily: (slot: ReminderSlot, time: string, language: string) => {
      const parsed = parseReminderTime(time);
      return parsed ? read(() => bridge!.scheduleDaily({slot, ...parsed, language})) : Promise.resolve(empty('error'));
    },
    scheduleTest: (language: string) => read(() => bridge!.scheduleTest({language})),
    cancel: (slot: ReminderSlot | 'test') => read(() => bridge!.cancel({slot})),
    openSettings: async () => { try { return !!(await bridge?.openSettings())?.opened; } catch { return false; } }
  };
}
export const notificationClient = createNotificationClient(
  Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios' ? plugin : null
);
