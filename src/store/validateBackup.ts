import type { AppState } from '../types';

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export function isAppBackup(value: unknown): value is Partial<AppState> {
  if (!record(value) || !finite(value.todaySteps) || value.todaySteps < 0) return false;
  const numericLists = ['weeklySteps', 'thirtyDaySteps', 'hourlyToday', 'hourlyTypical',
    'hourlyAverageDist', 'bestDayHourlyDist'];
  const entryLists = ['healthPermissions', 'friends', 'groups', 'challenges', 'workouts',
    'calories', 'heartRates', 'sleepLogs', 'messages'];
  for (const key of numericLists) {
    if (key in value && !(Array.isArray(value[key]) && value[key].every(finite))) return false;
  }
  for (const key of entryLists) {
    if (key in value && !(Array.isArray(value[key]) && value[key].every(
      entry => record(entry) && typeof entry.id === 'string'
    ))) return false;
  }
  for (const key of ['profile', 'settings', 'healthSync', 'weightPlan']) {
    if (key in value && !record(value[key])) return false;
  }
  if (record(value.settings) && 'notifications' in value.settings && !record(value.settings.notifications)) return false;
  if (record(value.healthSync) && 'syncedMetrics' in value.healthSync && !Array.isArray(value.healthSync.syncedMetrics)) return false;
  if (Array.isArray(value.challenges) && value.challenges.some(
    entry => !Array.isArray(entry.targetOptions) || ('daysCompleted' in entry && !Array.isArray(entry.daysCompleted))
  )) return false;
  if (Array.isArray(value.workouts) && value.workouts.some(entry =>
    !finite(entry.distanceM) || !finite(entry.durationMin) ||
    ('route' in entry && (!Array.isArray(entry.route) || entry.route.some((point: unknown) =>
      !record(point) || !['lat','lon','at','accuracy','segment'].every(key => finite(point[key]))
    )))
  )) return false;
  return true;
}
