import { Capacitor, registerPlugin } from '@capacitor/core';
import { useEffect } from 'react';
import type { DeviceSteps } from './useDeviceSteps';

interface WidgetStatus { enabled: boolean; motionAuthorized: boolean }
interface WidgetBridge {
  status(): Promise<WidgetStatus>;
  setEnabled(options: { enabled: boolean }): Promise<WidgetStatus>;
  refresh(options: { goal: number }): Promise<void>;
  clear(): Promise<void>;
}
const widget = registerPlugin<WidgetBridge>('StepStampWidget');
const changeEvent = 'stepstamp-widget-consent-changed';
export const widgetSupported = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('StepStampWidget');
export const readWidgetStatus = () => widget.status();
export async function setWidgetEnabled(enabled: boolean) {
  const result = await widget.setEnabled({enabled});
  window.dispatchEvent(new Event(changeEvent));
  return result;
}
export function useStepWidgetSync(motion: DeviceSteps, dailyGoal: number) {
  // Native refresh performs a separate authorized CoreMotion query; no health or location value crosses this bridge.
  const { enabled, status, readings, day } = motion;
  useEffect(() => {
    if (!widgetSupported()) return;
    let active = true;
    const sync = async () => {
      try {
        if (!enabled || status !== 'authorized' || !readings.some(r => r.day === day)) {
          await widget.clear(); return;
        }
        const current = await widget.status();
        if (active && current.enabled && current.motionAuthorized)
          await widget.refresh({goal: Math.min(100000, Math.max(1, Math.round(Number(dailyGoal) || 10000)))});
      } catch { /* Widget unavailable does not block the app. */ }
    };
    void sync();
    window.addEventListener(changeEvent, sync);
    return () => { active = false; window.removeEventListener(changeEvent, sync); };
  }, [enabled, status, readings, day, dailyGoal]);
}
