import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';

export const PREMIUM_IDS = {
  month: 'com.ugurbilgin.stepstamp.pro.monthly',
  year: 'com.ugurbilgin.stepstamp.pro.yearly',
} as const;
export type PremiumProductId = typeof PREMIUM_IDS[keyof typeof PREMIUM_IDS];
export interface PremiumProduct {
  id: PremiumProductId;
  period: 'month' | 'year';
  displayName: string;
  displayPrice: string;
  trialDays?: 7;
}
export type PremiumStatus = 'loading' | 'ready' | 'unavailable' | 'error';
export type PremiumOutcome = 'success' | 'pending' | 'cancelled' | 'unverified' | 'unavailable' | 'error' | 'busy';
export interface PremiumSnapshot {
  entitled: boolean;
  status: PremiumStatus;
  products: PremiumProduct[];
}
export interface PremiumBridge {
  snapshot(): Promise<unknown>;
  purchase(options: { productId: PremiumProductId; expectTrial?: true }): Promise<unknown>;
  restore(): Promise<unknown>;
  addListener(eventName: 'storeChanged', handler: () => void): Promise<PluginListenerHandle>;
}
const plugin = registerPlugin<PremiumBridge>('StepStampStore');
export const nativeStoreAvailable = () => Capacitor.isNativePlatform() &&
  Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('StepStampStore');
const empty = (status: PremiumStatus): PremiumSnapshot => ({ entitled: false, status, products: [] });
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
export function cleanPremiumSnapshot(value: unknown): PremiumSnapshot {
  if (!record(value) || !['ready', 'error', 'unavailable'].includes(String(value.status))) return empty('error');
  if (value.status === 'unavailable') return empty('unavailable');
  const products = new Map<PremiumProductId, PremiumProduct>();
  if (value.status === 'ready' && Array.isArray(value.products)) for (const product of value.products) {
    if (!record(product) || (product.period !== 'month' && product.period !== 'year')) continue;
    const id = PREMIUM_IDS[product.period];
    if (product.id !== id) continue;
    if (typeof product.displayName !== 'string' || !product.displayName.trim() ||
        typeof product.displayPrice !== 'string' || !product.displayPrice.trim()) continue;
    products.set(id, { id, period: product.period,
      displayName: product.displayName.trim(), displayPrice: product.displayPrice.trim(),
      ...(product.trialDays === 7 ? {trialDays: 7 as const} : {}) });
  }
  return {
    status: value.status as PremiumStatus,
    // Only this native-bridge snapshot can authorize features.
    entitled: value.entitled === true,
    products: [...products.values()].sort((a, b) => a.period === b.period ? 0 : a.period === 'month' ? -1 : 1),
  };
}
function cleanOutcome(value: unknown): PremiumOutcome {
  if (!record(value) || !['success','pending','cancelled','unverified','unavailable','error','busy'].includes(String(value.outcome))) return 'error';
  return value.outcome as PremiumOutcome;
}
/** Supplying a bridge enables deterministic native-contract tests without an App Store purchase. */
export function createPremiumClient(bridge: PremiumBridge, supported: () => boolean) {
  return {
    async snapshot() {
      if (!supported()) return empty('unavailable');
      try { return cleanPremiumSnapshot(await bridge.snapshot()); } catch { return empty('error'); }
    },
    async purchase(productId: PremiumProductId, expectTrial = false): Promise<PremiumOutcome> {
      if (!supported()) return 'unavailable';
      if (!Object.values(PREMIUM_IDS).includes(productId)) return 'error';
      try { return cleanOutcome(await bridge.purchase({ productId, ...(expectTrial ? {expectTrial: true as const} : {}) })); } catch { return 'error'; }
    },
    async restore(): Promise<PremiumOutcome> {
      if (!supported()) return 'unavailable';
      try { return cleanOutcome(await bridge.restore()); } catch { return 'error'; }
    },
    listen(fn: () => void): Promise<PluginListenerHandle | null> {
      return supported() ? bridge.addListener('storeChanged', fn).catch(() => null) : Promise.resolve(null);
    },
  };
}
const client = createPremiumClient(plugin, nativeStoreAvailable);
export interface StepPremium extends PremiumSnapshot {
  action: 'purchase' | 'restore' | null;
  message: 'purchased' | 'restored' | 'noActive' | 'pending' | 'cancelled' | 'unverified' | 'unavailable' | 'error' | 'busy' | null;
  refresh: () => Promise<PremiumSnapshot>;
  purchase: (id: PremiumProductId, expectTrial?: boolean) => Promise<void>;
  restore: () => Promise<void>;
}
export function useStepPremium(): StepPremium {
  const [data, setData] = useState<PremiumSnapshot>(() => empty('loading'));
  const [action, setAction] = useState<StepPremium['action']>(null);
  const [message, setMessage] = useState<StepPremium['message']>(null);
  const running = useRef(false);
  const request = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++request.current;
    const snapshot = await client.snapshot();
    if (id === request.current) setData(snapshot);
    return snapshot;
  }, []);
  useEffect(() => {
    let disposed = false;
    let handle: PluginListenerHandle | null = null;
    void refresh();
    void client.listen(() => { if (!disposed) void refresh(); }).then(h => {
      if (disposed) void h?.remove(); else handle = h;
    });
    const foreground = () => { if (document.visibilityState !== 'hidden') void refresh(); };
    document.addEventListener('visibilitychange', foreground);
    // Expiration, renewal, and account changes must not permanently preserve an old unlock.
    const timer = nativeStoreAvailable() ? window.setInterval(foreground, 60_000) : null;
    return () => {
      disposed = true; request.current++;
      document.removeEventListener('visibilitychange', foreground);
      if (timer !== null) window.clearInterval(timer);
      void handle?.remove();
    };
  }, [refresh]);
  const perform = useCallback(async (kind: 'purchase' | 'restore', id?: PremiumProductId, expectTrial = false) => {
    if (running.current) return;
    running.current = true;
    setAction(kind); setMessage(null);
    try {
      const outcome = kind === 'restore' ? await client.restore() :
        id ? await client.purchase(id, expectTrial) : 'error';
      const updated = await refresh();
      if (outcome !== 'success') setMessage(outcome);
      else if (updated.entitled) setMessage(kind === 'restore' ? 'restored' : 'purchased');
      else setMessage(kind === 'restore' ? 'noActive' : 'unverified');
    } catch { setMessage('error'); }
    finally { running.current = false; setAction(null); }
  }, [refresh]);
  const purchase = useCallback(async (id: PremiumProductId, expectTrial = false) => { await perform('purchase', id, expectTrial); }, [perform]);
  const restore = useCallback(async () => { await perform('restore'); }, [perform]);
  return {...data, action, message, refresh, purchase, restore};
}
