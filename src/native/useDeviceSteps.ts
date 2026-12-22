import { useCallback, useEffect, useRef, useState } from 'react';
import { cleanReadings, dayKeys, motionSupported, readDeviceSteps, type MotionStatus, type StepReading } from './deviceSteps';

const ENABLED = 'stepstamp.native-motion.enabled';
const READINGS = 'stepstamp.native-motion.readings';
function stored(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string | null) {
  try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch {}
}
export function useDeviceSteps() {
  const supported = motionSupported();
  const [enabled, setEnabled] = useState(() => supported && stored(ENABLED) === 'true');
  const [status, setStatus] = useState<MotionStatus>(supported ? 'notDetermined' : 'unavailable');
  const [readings, setReadings] = useState<StepReading[]>(() => {
    if (!supported || stored(ENABLED) !== 'true') return [];
    try { return cleanReadings(JSON.parse(stored(READINGS) || '[]')); } catch { return []; }
  });
  const [day, setDay] = useState(() => dayKeys(1)[0]);
  const [refreshing, setRefreshing] = useState(false);
  const token = useRef(0);
  const busy = useRef(false);
  const disable = useCallback(() => {
    token.current++;
    busy.current = false;
    setEnabled(false);
    setReadings([]);
    setRefreshing(false);
    setStatus('notDetermined');
    write(ENABLED, null);
    write(READINGS, null);
  }, []);
  const load = useCallback(async (request = false) => {
    setDay(dayKeys(1)[0]);
    if (busy.current) return false;
    busy.current = true;
    const id = ++token.current;
    setRefreshing(true);
    const result = await readDeviceSteps(request);
    if (id !== token.current) return false;
    busy.current = false;
    setRefreshing(false);
    setStatus(result.status);
    setDay(dayKeys(1)[0]);
    if (result.status === 'authorized') {
      setEnabled(true);
      write(ENABLED, 'true');
      setReadings(previous => {
        const next = cleanReadings([...previous, ...result.readings]);
        write(READINGS, JSON.stringify(next));
        return next;
      });
      return true;
    }
    if (['denied','restricted','notDetermined','unavailable'].includes(result.status)) {
      setEnabled(false);
      setReadings([]);
      write(ENABLED, null);
      write(READINGS, null);
    }
    return false;
  }, []);
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => { if (!document.hidden) void load(); };
    void load();
    const timer = setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [enabled, load]);
  return { supported, enabled, status, readings, day, refreshing, enable: () => load(true), refresh: () => load(false), disable };
}
export type DeviceSteps = ReturnType<typeof useDeviceSteps>;
