import { localDate } from '../workout/metrics';

function instant(value: string): number {
  const normalized = value.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})$/, '$1T$2$3:$4');
  return /(?:Z|[+-]\d{2}:\d{2})$/.test(normalized) ? Date.parse(normalized) : Number.NaN;
}
function count(value: unknown): number | null {
  const n = typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : value;
  return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 100_000 ? n : null;
}

export function importTodaySteps(contents: string, now = new Date()): number | null {
  const data = contents.trim();
  if (data.length > 30_000_000) return null;
  const day = localDate(now);
  if (!data.startsWith('<')) {
    const payload: unknown = JSON.parse(data);
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
    const record = payload as Record<string, unknown>;
    return record.date === day ? count(record.steps ?? record.todaySteps ?? record.stepCount) : null;
  }
  if (!/<HealthData(?:\s|>)/.test(data)) return null;
  const parsed = new Map<string, { start: number; end: number; amount: number; source: string }>();
  for (const match of data.matchAll(/<Record\b[^>]*?\/?>/g)) {
    const attrs = Object.fromEntries(Array.from(match[0].matchAll(/\b([a-zA-Z]\w*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g), m => [m[1], m[2] ?? m[3]]));
    if (attrs.type !== 'HKQuantityTypeIdentifierStepCount' || attrs.unit !== 'count' || !attrs.sourceName) continue;
    const start = instant(attrs.startDate ?? ''), end = instant(attrs.endDate ?? '');
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end || end > now.getTime() || localDate(new Date(start)) !== day || localDate(new Date(end)) !== day) continue;
    const amount = count(attrs.value);
    if (amount === null) continue;
    const source = attrs.sourceName + '\0' + (attrs.device ?? '');
    parsed.set(JSON.stringify([start, end, amount, source]), { start, end, amount, source });
  }
  const steps = [...parsed.values()].sort((a, b) => a.start - b.start);
  if (!steps.length || new Set(steps.map(row => row.source)).size !== 1) return null;
  let last = 0, total = 0;
  for (const row of steps) {
    if (row.start < last) return null;
    last = row.end;
    total += row.amount;
  }
  return count(total);
}
