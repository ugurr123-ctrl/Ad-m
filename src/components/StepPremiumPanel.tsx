import React from 'react';
import { Check, Crown, Sparkles } from 'lucide-react';
import type { StepPremium } from '../native/storeKit';

interface StepPremiumPanelProps {
  premium: StepPremium;
  lang: string;
  onPrivacy?: () => void;
  privacyUrl?: string;
}
export function StepPremiumPanel({ premium, lang, onPrivacy, privacyUrl }: StepPremiumPanelProps) {
  const l = (tr: string, en: string) => lang === 'tr' ? tr : en;
  const busy = premium.action !== null;
  const messages: Record<NonNullable<StepPremium['message']>, string> = {
    purchased: l('Premium aboneliğin doğrulandı.', 'Your Premium subscription is verified.'),
    restored: l('Premium aboneliğin geri yüklendi.', 'Your Premium subscription was restored.'),
    noActive: l('Bu Apple hesabında etkin abonelik bulunamadı.', 'No active subscription was found for this Apple account.'),
    pending: l('Satın alma Apple onayı bekliyor. Onaylandığında Premium otomatik açılır.', 'Your purchase is pending Apple approval. Premium unlocks once verified.'),
    cancelled: l('Satın alma iptal edildi. Ücret alınmadı.', 'Purchase cancelled. No charge was made.'),
    unverified: l('Abonelik henüz doğrulanamadı. Daha sonra tekrar kontrol et.', 'Subscription could not be verified yet. Check again later.'),
    unavailable: l('Bu işlem şu anda App Store’dan yapılamıyor.', 'This action is currently unavailable from the App Store.'),
    error: l('İşlem tamamlanamadı. Tekrar deneyebilirsin.', 'The action could not be completed. You can try again.'),
    busy: l('Başka bir mağaza işlemi devam ediyor.', 'Another store action is in progress.'),
  };
  return (
    <section className="min-w-0 space-y-4 rounded-3xl surface-card p-4">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl p-3 bg-[var(--accent)] text-[var(--accent-contrast)]"><Crown size={27}/></div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display font-bold text-xl">StepStamp Premium</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {premium.entitled ? l('Abonelik etkin','Subscription active') : l('Adımlarınla daha fazlasını keşfet','Discover more with every step')}
          </p>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {[l('Özel koşu ve yürüyüş hikâyesi tasarımları', 'Exclusive walk and run story designs'),
          l('Gelişmiş aktivite istatistikleri', 'Advanced activity insights')].map(feature =>
          <li key={feature} className="flex items-center gap-2"><Sparkles size={17} className="shrink-0 text-[var(--accent)]"/>{feature}</li>)}
      </ul>
      <p className="text-xs text-[var(--text-secondary)]">{l(
        'Temel adım takibi, Apple Sağlık bağlantısı ve standart paylaşım ücretsiz kalır.',
        'Core step tracking, Apple Health connection and standard sharing remain free.')}</p>
      {premium.entitled ? (
        <div role="status" className="flex items-center gap-2 text-sm rounded-2xl surface-subtle p-3">{<Check size={17}/>}
          {l('App Store ile doğrulandı.', 'Verified with the App Store.')}</div>
      ) : premium.status === 'loading' ? (
        <p role="status" className="text-sm">{l('App Store planları yükleniyor…','Loading App Store plans…')}</p>
      ) : premium.status === 'unavailable' ? (
        <p className="text-sm text-[var(--text-secondary)]">{l('Abonelik yalnızca desteklenen iPhone uygulamasında satın alınabilir.','Subscriptions are only available in the supported iPhone app.')}</p>
      ) : premium.products.length ? (
        <div className="space-y-2">
          {premium.products.map(product => <button key={product.id} type="button"
            disabled={busy || (!privacyUrl && !onPrivacy)}
            onClick={() => void premium.purchase(product.id)}
            className="w-full text-left flex items-center justify-between gap-3 min-h-[60px] rounded-2xl surface-subtle p-3 disabled:opacity-50">
            <span className="min-w-0">
              <span className="block font-semibold">{product.period === 'month' ? l('Aylık abonelik','Monthly subscription') : l('Yıllık abonelik','Yearly subscription')}</span>
              <span className="text-xs text-[var(--text-secondary)]">{product.period === 'month' ? l('1 ay','1 month') : l('1 yıl','1 year')}</span>
            </span>
            <span className="text-right font-bold break-words min-w-0">{product.displayPrice}</span>
          </button>)}
        </div>
      ) : (
        <p role="status" className="text-sm text-[var(--text-secondary)]">{premium.status === 'error' ?
          l('Mağazaya ulaşılamadı. Tekrar deneyebilirsin.', 'Could not reach the store. You can try again.') :
          l('Şu anda satın alınabilir plan bulunmuyor.','There are no plans available for purchase right now.')}</p>
      )}
      {busy && <p role="status" className="text-sm">{l('App Store işlemi sürüyor…','App Store action in progress…')}</p>}
      {premium.message && <p role="status" className="text-sm">{messages[premium.message]}</p>}
      <div className="flex flex-wrap gap-2">
        {(premium.status === 'error' || premium.status === 'ready') && <>
          <button type="button" disabled={busy} onClick={() => void premium.restore()} className="flex-1 min-h-[44px] rounded-xl surface-subtle text-sm font-semibold disabled:opacity-50">{l('Satın alımları geri yükle','Restore purchases')}</button>
          <button type="button" disabled={busy} onClick={() => void premium.refresh()} className="min-h-[44px] px-3 rounded-xl surface-subtle text-sm font-semibold disabled:opacity-50">{l('Yenile','Refresh')}</button>
        </>}
      </div>
      <p className="text-xs leading-5 text-[var(--text-secondary)]">{l(
        'Ödeme Apple hesabına yansır. Abonelik, dönem bitiminden en az 24 saat önce iptal edilmezse otomatik yenilenir. Yenilemeyi iPhone Ayarlar > Apple Hesabı > Abonelikler bölümünden yönetebilirsin.',
        'Payment is charged to your Apple Account. Your subscription renews automatically unless cancelled at least 24 hours before the period ends. Manage renewal under Settings > Apple Account > Subscriptions.')}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">
        {privacyUrl ? <a className="underline" href={privacyUrl}>{l('Gizlilik Politikası','Privacy Policy')}</a> :
          onPrivacy && <button type="button" onClick={onPrivacy} className="underline min-h-8">{l('Gizlilik Politikası','Privacy Policy')}</button>}
        <a className="underline" href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener noreferrer">{l('Kullanım Koşulları (EULA)','Terms of Use (EULA)')}</a>
      </div>
    </section>
  );
}
