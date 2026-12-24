import React,{useState} from 'react';
import {Mail,Copy} from 'lucide-react';
import {useApp} from '../store/AppContext';
import {openSupportMail,SUPPORT_EMAIL,type SupportResult} from '../native/supportMail';
export function StepSupportPanel(){
 const {lang,t}=useApp(),tr=lang==='tr';
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState<SupportResult|'copied'|null>(null);
 const messages:Record<SupportResult|'copied',string>={
  sent:tr?'Mail uygulaması mesajı gönderildi olarak işaretledi.':'Mail marked the message as sent.',
  saved:tr?'Taslak Mail uygulamasına kaydedildi.':'Draft saved in Mail.',
  cancelled:tr?'Mesaj gönderilmedi.':'Message was not sent.',
  opened:tr?'E-posta uygulamasında mesajı kontrol et ve Gönder’e dokun.':'Review the message in your email app and tap Send.',
  unavailable:tr?'E-posta uygulaması açılamadı. Taslağı kopyalayabilirsin.':'Mail is unavailable. You can copy the draft.',
  failed:tr?'İşlem tamamlanmadı. Taslağın korunuyor.':'Could not complete the action. Your draft is preserved.',
  busy:tr?'Başka bir işlem açık.':'Another action is open.',
  copied:tr?'Taslak kopyalandı, gönderilmedi.':'Draft copied, not sent.'
 };
 return <form onSubmit={async(e)=>{e.preventDefault();if(!message.trim()||busy)return;setBusy(true);try{const r=await openSupportMail(message);setStatus(r);if(r==='sent')setMessage('');}finally{setBusy(false);}}} className="surface-card rounded-2xl p-4 space-y-3">
  <div className="flex items-center gap-2"><Mail className="text-[var(--accent)]"/><h3 className="font-bold">{tr?'Destek ekibine ulaş':'Contact support'}</h3></div>
  <p className="text-xs text-[var(--text-muted)] break-all">{SUPPORT_EMAIL}</p>
  <p className="text-xs text-[var(--text-secondary)]">{tr?'Sadece yazdığın mesaj mail taslağına eklenir. Sağlık ölçümleri, konum veya hesap bilgileri otomatik eklenmez. Son gönderimi sen onaylarsın.':'Only your typed message goes into the email draft. No health, location or account data is attached. You confirm the final send.'}</p>
  <label className="block text-sm font-semibold">{tr?'Mesajın':'Your message'}<textarea value={message} onChange={e=>{setMessage(e.target.value);setStatus(null)}} maxLength={3000} rows={4} className="block w-full p-3 surface-subtle rounded-xl text-base mt-1 resize-y" placeholder={t('set.supportPlaceholder')}/></label>
  <button disabled={busy||!message.trim()} className="min-h-11 w-full bg-[var(--accent)] text-[var(--accent-contrast)] rounded-xl font-semibold disabled:opacity-50" type="submit">{tr?'Mail ile gönder':'Open email to send'}</button>
  <button type="button" disabled={!message.trim()||busy} className="surface-subtle rounded-xl w-full min-h-11 font-semibold disabled:opacity-50" onClick={async()=>{try{await navigator.clipboard.writeText(message);setStatus('copied')}catch{setStatus('failed')}}}><Copy size={16} className="inline mr-2"/>{tr?'Taslağı kopyala':'Copy draft'}</button>
  {status&&<p role="status" className="text-xs">{messages[status]}</p>}
 </form>;
}
