import React from 'react';
import { Check, Crown, Sparkles } from 'lucide-react';
import type { StepPremium } from '../native/storeKit';
import { premiumText, regularRenewal } from './premiumCopy';

interface StepPremiumPanelProps {
  premium: StepPremium;
  lang: string;
  onPrivacy?: () => void;
  privacyUrl?: string;
}
export function StepPremiumPanel({ premium, lang, onPrivacy, privacyUrl }: StepPremiumPanelProps) {
  const t = (key: Parameters<typeof premiumText>[1]) => premiumText(lang, key);
  const busy = premium.action !== null;
  const hasTrial = !premium.entitled && premium.products.some(product => product.trialDays === 7);
  const messages = premium.message ? t(premium.message) : null;
  return (
    <section className="min-w-0 space-y-4 rounded-3xl surface-card p-4">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl p-3 bg-[var(--accent)] text-[var(--accent-contrast)]"><Crown size={27}/></div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display font-bold text-xl">StepStamp Premium</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {premium.entitled ? t('active') : t('subtitle')}
          </p>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {[t('stories'),
          t('insights')].map(feature =>
          <li key={feature} className="flex items-center gap-2"><Sparkles size={17} className="shrink-0 text-[var(--accent)]"/>{feature}</li>)}
      </ul>
      <p className="text-xs text-[var(--text-secondary)]">{t('freeCore')}</p>
      {premium.entitled ? (
        <div role="status" className="flex items-center gap-2 text-sm rounded-2xl surface-subtle p-3">{<Check size={17}/>}
          {t('verified')}</div>
      ) : premium.status === 'loading' ? (
        <p role="status" className="text-sm">{t('loading')}</p>
      ) : premium.status === 'unavailable' ? (
        <p className="text-sm text-[var(--text-secondary)]">{t('unsupported')}</p>
      ) : premium.products.length ? (
        <div className="space-y-2">
          {premium.products.map(product => <button key={product.id} type="button"
            disabled={busy || (!privacyUrl && !onPrivacy)}
            onClick={() => void premium.purchase(product.id, product.trialDays === 7)}
            className="w-full text-start grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 min-h-[64px] rounded-2xl surface-subtle p-3 disabled:opacity-50">
            <span className="min-w-0">
              <span className="block font-semibold">{product.period === 'month' ? t('monthly') : t('annual')}</span>
              <span className="block text-xs text-[var(--text-secondary)]">{product.period === 'month' ? t('month') : t('year')}</span>
              {product.trialDays === 7 && <span className="block text-sm font-bold text-[var(--accent)]">{t('trial')}</span>}
            </span>
            <span className="text-end min-w-0 max-w-[42vw] break-words">
              {product.trialDays === 7 && <small className="block text-[var(--text-secondary)]">{t('then')}</small>}
              <strong className="block text-sm">{product.displayPrice}</strong>
              {product.trialDays === 7 && <small className="block text-[var(--text-secondary)]">/ {product.period === 'month' ? t('month') : t('year')}</small>}
            </span>
          </button>)}
        </div>
      ) : (
        <p role="status" className="text-sm text-[var(--text-secondary)]">{premium.status === 'error' ?
          t('storeError') :
          t('noPlans')}</p>
      )}
      {busy && <p role="status" className="text-sm">{t('busyAction')}</p>}
      {premium.message && <p role="status" className="text-sm">{messages}</p>}
      <div className="flex flex-wrap gap-2">
        {(premium.status === 'error' || premium.status === 'ready') && <>
          <button type="button" disabled={busy} onClick={() => void premium.restore()} className="flex-1 min-h-[44px] rounded-xl surface-subtle text-sm font-semibold disabled:opacity-50">{t('restore')}</button>
          <button type="button" disabled={busy} onClick={() => void premium.refresh()} className="min-h-[44px] px-3 rounded-xl surface-subtle text-sm font-semibold disabled:opacity-50">{t('refresh')}</button>
        </>}
      </div>
      <p className="text-xs leading-5 text-[var(--text-secondary)]">{hasTrial ? t('renewal') : regularRenewal(lang)}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">
        {privacyUrl ? <a className="underline" href={privacyUrl}>{t('privacy')}</a> :
          onPrivacy && <button type="button" onClick={onPrivacy} className="underline min-h-8">{t('privacy')}</button>}
        <a className="underline" href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener noreferrer">{t('terms')}</a>
      </div>
    </section>
  );
}
