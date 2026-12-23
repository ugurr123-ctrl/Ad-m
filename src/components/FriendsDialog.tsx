import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Clipboard, Link2, RefreshCw, Share2, UserPlus, Users, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { FriendError, friendsApi, getRetainedInvite, inviteHref, pastedFriendToken, retainInvite, type FriendInvite, type FriendProfile, type FriendState, type InvitePreview, type OutgoingShare, type SocialFriend } from '../friends/api';
import { friendCopy, type FriendCopy } from '../friends/copy';
import { approximateCurrentLocation, LocationError, mapHref, recordedDaySteps, type DaySteps, type DeviceStepSource } from '../friends/share';

const safetyCopy = {
  "tr": [
    "Engelle",
    "Engeli kaldır",
    "Engellenenler",
    "Bildir",
    "Taciz",
    "İstenmeyen ileti",
    "Diğer",
    "Bağlantı ve paylaşımlar kapanır.",
    "Rapor kaydedildi."
  ],
  "en": [
    "Block",
    "Unblock",
    "Blocked people",
    "Report",
    "Harassment",
    "Spam",
    "Other",
    "This removes the friendship and all shares.",
    "Report recorded."
  ],
  "de": [
    "Blockieren",
    "Entsperren",
    "Blockierte Personen",
    "Melden",
    "Belästigung",
    "Spam",
    "Sonstiges",
    "Die Freundschaft und Freigaben enden.",
    "Meldung gespeichert."
  ],
  "fr": [
    "Bloquer",
    "Débloquer",
    "Personnes bloquées",
    "Signaler",
    "Harcèlement",
    "Spam",
    "Autre",
    "Cela met fin à l’amitié et aux partages.",
    "Signalement enregistré."
  ],
  "es": [
    "Bloquear",
    "Desbloquear",
    "Personas bloqueadas",
    "Denunciar",
    "Acoso",
    "Spam",
    "Otro",
    "Se eliminan la amistad y los datos compartidos.",
    "Denuncia registrada."
  ],
  "it": [
    "Blocca",
    "Sblocca",
    "Persone bloccate",
    "Segnala",
    "Molestie",
    "Spam",
    "Altro",
    "L’amicizia e le condivisioni vengono rimosse.",
    "Segnalazione registrata."
  ],
  "ru": [
    "Заблокировать",
    "Разблокировать",
    "Заблокированные",
    "Пожаловаться",
    "Домогательства",
    "Спам",
    "Другое",
    "Дружба и обмен будут прекращены.",
    "Жалоба сохранена."
  ],
  "ar": [
    "حظر",
    "إلغاء الحظر",
    "الأشخاص المحظورون",
    "إبلاغ",
    "مضايقة",
    "رسائل مزعجة",
    "أخرى",
    "يؤدي هذا إلى إلغاء الصداقة والمشاركة.",
    "تم تسجيل البلاغ."
  ]
};

const button = 'min-h-[44px] rounded-xl px-3.5 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
const secondary = button + ' surface-subtle border border-[var(--border-hairline)] hover:border-[var(--border-strong)]';
const field = 'w-full min-w-0 min-h-[46px] rounded-xl surface-subtle border border-[var(--border-hairline)] px-3 text-base sm:text-sm';
const primaryStyle = { backgroundColor:'var(--accent)', color:'var(--accent-contrast)' };
const empty: FriendState = {profile:null,friends:[]};
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;

function explain(error: unknown, c: FriendCopy, invitation = false): string {
  if (error instanceof LocationError) {
    const messages = {denied:c.gpsDenied,timeout:c.gpsTimeout,accuracy:c.gpsAccuracy,unsupported:c.gpsUnsupported,unavailable:c.gpsUnavailable};
    return messages[error.reason];
  }
  if (!(error instanceof FriendError)) return c.notReady;
  switch (error.code) {
    case 'invite_invalid': return c.expired;
    case 'self_invite': return c.sent;
    case 'already_friends': return c.connected;
    case 'profile_required': return c.session;
    case 'handle_invalid': return c.handleInfo;
    case 'password_invalid': return c.passwordInfo;
    case 'credentials_invalid': return c.credentials;
    case 'handle_unavailable': return c.handleTaken;
    case 'native_unavailable': return c.nativeUnavailable;
    case 'name_invalid': return c.badName;
    case 'friend_limit': return c.friendLimit;
    case 'friend_not_found': return c.friendUnavailable;
    case 'day_invalid':
    case 'steps_invalid': return c.stepsInvalid;
    case 'location_invalid': return c.gpsAccuracy;
    case 'invite_limit':
    case 'rate_limited': return c.rate;
    case 'unavailable': return c.notReady;
  }
  if (error.status === 429) return c.rate;
  if (error.status >= 500) return c.notReady;
  if (invitation && error.status === 404) return c.expired;
  if (invitation && error.status === 410) return c.used;
  return c.generic;
}

async function validOwnInvite(invite: FriendInvite, signal?: AbortSignal): Promise<boolean> {
  if (new Date(invite.expiresAt).getTime() <= Date.now()) return false;
  try { await friendsApi.preview(invite.token,signal); return true; }
  catch (e) {
    if (e instanceof FriendError && ['invite_invalid','unavailable'].includes(e.code)) return e.code !== 'invite_invalid';
    // A temporary connection/server problem does not invalidate a saved link.
    return true;
  }
}

export function FriendsDialog({token,onClose,onInvite}: {token:string|null; onClose:()=>void; onInvite:(token:string)=>void}) {
  const { lang, locale, state, formatNum, deviceSteps } = useApp() as ReturnType<typeof useApp> & {deviceSteps?:DeviceStepSource};
  const c = friendCopy(lang);
  const safe = safetyCopy[lang];
  const [safetyAction,setSafetyAction] = useState<{id:string; kind:'block'|'report'}|null>(null);
  const [reportReason,setReportReason] = useState<'harassment'|'spam'|'other'>('harassment');
  const titleId = useId();
  const nameId = useId();
  const linkId = useId();
  const handleId=useId(), passwordId=useId(), deletePasswordId=useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const linkField = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const mutation = useRef(0);
  const mounted = useRef(false);
  const [data,setData] = useState<FriendState>(empty);
  const [busy,setBusy] = useState(false);
  const [loading,setLoading] = useState(true);
  const [loaded,setLoaded] = useState(false);
  const [retry,setRetry] = useState(0);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [paste,setPaste] = useState('');
  const pasteId=useId();
  const [name,setName] = useState('');
  const [mode,setMode] = useState<'register'|'login'|'recover'>('register');
  const [handle,setHandle] = useState('');
  const [password,setPassword] = useState('');
  const [recoveryInput,setRecoveryInput] = useState('');
  const [recoveryCode,setRecoveryCode] = useState('');
  const recoveryId=useId();
  const [deletePassword,setDeletePassword] = useState('');
  const canAuth=handle.trim().length>=3 && password.length>=12 && (mode!=='register'||!!name.trim()) && (mode!=='recover'||tokenPattern.test(recoveryInput.trim()));
  const [ownInvite,setOwnInvite] = useState<FriendInvite|null>(getRetainedInvite);
  const [preview,setPreview] = useState<InvitePreview|null>(null);
  const [inviteError,setInviteError] = useState('');
  const [accepted,setAccepted] = useState<FriendProfile|null>(null);
  const [remove,setRemove] = useState<string|null>(null);
  const [deletePrompt,setDeletePrompt] = useState(false);
  const [clock,setClock] = useState(Date.now);
  const [confirmation,setConfirmation] = useState<
    {id:string;kind:'location'}|{id:string;kind:'steps';record:DaySteps|null}|null
  >(null);

  useEffect(()=>{
    const element = dialog.current;
    mounted.current = true;
    element?.showModal();
    return ()=> { mounted.current = false; if (element?.open) element.close(); };
  },[]);

  useEffect(()=>{
    const request = new AbortController();
    setLoading(true);
    setLoaded(false);
    setError('');
    setInviteError('');
    setPreview(null);
    setAccepted(null);
    setName('');
    setConfirmation(null);
    const loadList = friendsApi.list(request.signal).then(async result => {
      if (request.signal.aborted) return;
      setData(result);
      setLoaded(true);
      const saved = token === null ? getRetainedInvite() : null;
      if (saved && (!result.profile || !await validOwnInvite(saved,request.signal)) && !request.signal.aborted) {
        retainInvite(null);
        setOwnInvite(null);
      }
    }).catch(e => {
      if (!request.signal.aborted) setError(explain(e,c));
    });
    const loadInvite = token === null ? null : !tokenPattern.test(token) ?
      Promise.resolve(setInviteError(c.badLink)) :
      friendsApi.preview(token,request.signal).then(result=>{
        if (!request.signal.aborted) setPreview(result);
      }).catch(e=>{
        if (!request.signal.aborted) setInviteError(explain(e,c,true));
      });
    void Promise.all([loadList,loadInvite]).finally(()=>{
      if (!request.signal.aborted) setLoading(false);
    });
    return ()=>request.abort();
  },[token,retry,c]);

  useEffect(()=>{
    const refreshClock=()=>setClock(Date.now());
    const timer=window.setInterval(refreshClock,1000);
    document.addEventListener('visibilitychange',refreshClock);
    return ()=> { window.clearInterval(timer); document.removeEventListener('visibilitychange',refreshClock); };
  },[]);

  useEffect(()=>{
    if (!loaded || !data.profile || token !== null) return;
    const controller=new AbortController();
    let refreshing=false;
    const sync = async()=>{
      if (document.hidden || pending.current || refreshing) return;
      const version=mutation.current;
      refreshing=true;
      try {
        const next=await friendsApi.list(controller.signal);
        if (!controller.signal.aborted && !pending.current && version===mutation.current) setData(next);
      } catch { /* A transient failure should not blank recent connections. */ }
      finally { refreshing=false; }
    };
    const timer=window.setInterval(()=>void sync(),15000);
    const wake=()=>void sync();
    document.addEventListener('visibilitychange',wake);
    return ()=> { controller.abort(); window.clearInterval(timer); document.removeEventListener('visibilitychange',wake); };
  },[loaded,data.profile?.id,token]);

  async function perform(work:()=>Promise<void>, invitation = false) {
    if (pending.current) return;
    pending.current = true;
    mutation.current += 1;
    setBusy(true);
    setError('');
    setNotice('');
    try { await work(); } catch (e) { setError(explain(e,c,invitation)); }
    finally { pending.current = false; setBusy(false); }
  }

  async function ensureProfile() {
    if (data.profile) return data.profile;
    const result = mode==='register' ? await friendsApi.register(name.trim(),handle,password) : mode==='recover' ? await friendsApi.recover(handle,password,recoveryInput.trim()) : await friendsApi.login(handle,password);
    setRecoveryInput('');
    if(result.recoveryCode) setRecoveryCode(result.recoveryCode);
    setPassword('');
    setData({profile:result.profile,account:result.account,friends:[]});
    const next=await friendsApi.list();
    setData(next);
    return result.profile;
  }

  const submit = (event:FormEvent) => {
    event.preventDefault();
    void perform(async()=>{
      await ensureProfile();
      if (token && preview) {
        const {friend} = await friendsApi.accept(token);
        setAccepted(friend);
        setData(old=>({...old,friends:[...old.friends.filter(entry=>entry.id !== friend.id),friend]}));
      } else setNotice(mode==='recover'?c.recoveryDone:c.profileReady);
    },token !== null);
  };

  const makeInvite = ()=>void perform(async()=>{
    const result = await friendsApi.invite();
    retainInvite(result); setOwnInvite(result);
  });

  const refreshList = ()=>void perform(async()=>{
    const result = await friendsApi.list();
    setData(result);
    if (ownInvite && (!result.profile || !await validOwnInvite(ownInvite))) {
      setOwnInvite(null);
      retainInvite(null);
    }
    setNotice(c.refreshed);
  });

  const shareExpiry = <T extends {expiresAt:string|number},>(share:T|undefined) =>
    share && new Date(share.expiresAt).getTime()>clock ? share : undefined;

  const dateLabel = (day:string) => {
    const date = new Date(day+'T12:00:00');
    return Number.isNaN(date.getTime()) ? day : new Intl.DateTimeFormat(locale,{dateStyle:'medium'}).format(date);
  };

  const patchShare = (id:string, patch:Omit<OutgoingShare,'id'>) => {
    setData(old=>{
      const current=old.outgoing?.find(entry=>entry.id===id);
      return {...old,outgoing:[...(old.outgoing??[]).filter(entry=>entry.id!==id),{...current,id,...patch}]};
    });
  };
  const revokeShare = (id:string,kind:'steps'|'location') => void perform(async()=>{
    await friendsApi.stopShare(id,kind);
    patchShare(id,{[kind]:undefined});
    setConfirmation(null);
    setNotice(kind==='steps'?c.stepsStopped:c.locationStopped);
  });
  const confirmShare = () => {
    if (!confirmation) return;
    const { id, kind } = confirmation;
    if (kind==='steps') {
      const record=confirmation.record;
      const current=recordedDaySteps(state.workouts,new Date(),deviceSteps);
      if (!record || !current || current.day!==record.day || current.steps!==record.steps || current.source!==record.source) {
        setConfirmation({id,kind,record:current});
        setError(c.changedSteps);
        return;
      }
      void perform(async()=>{
        const {steps}=await friendsApi.shareSteps(id,{steps:record.steps,day:record.day});
        patchShare(id,{steps});
        setConfirmation(null);
        setNotice(c.stepsShared);
      });
    } else {
      void perform(async()=>{
        const approx=await approximateCurrentLocation();
        if (!mounted.current) return;
        const {location}=await friendsApi.shareLocation(id,approx);
        patchShare(id,{location});
        setConfirmation(null);
        setNotice(c.locationShared);
      });
    }
  };

  const expiry = (date: string|number) => {
    const d = new Date(date);
    return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(locale, { dateStyle:'medium',timeStyle:'short' }).format(d);
  };

  const link = ownInvite ? inviteHref(ownInvite.token) : '';
  const share = async () => {
    if (!link || typeof navigator.share !== 'function') return;
    try { await navigator.share({title:'StepStamp',url:link}); }
    catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setNotice(c.manual);
    }
  };
  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setNotice(c.copied);
    } catch {
      linkField.current?.focus();
      linkField.current?.select();
      setNotice(c.manual);
    }
  };

  const nameEntry = (
    <div className="space-y-2">
      {mode==='register' && <>
      <label htmlFor={nameId} className="block text-sm font-semibold">{c.name}</label>
      <input id={nameId} required minLength={1} maxLength={48} autoComplete="nickname"
        value={name} onChange={e=>setName(e.target.value)} placeholder={c.namePlaceholder} className={field}/>
      </>}
      <label htmlFor={handleId} className="block text-sm font-semibold">{c.handle}</label>
      <input id={handleId} required minLength={3} maxLength={32} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" value={handle} onChange={e=>setHandle(e.target.value.toLowerCase())} className={field}/>
      <p className="text-xs text-[var(--text-secondary)]">{c.handleInfo}</p>
      <label htmlFor={passwordId} className="block text-sm font-semibold">{c.password}</label>
      <input id={passwordId} type="password" required minLength={12} maxLength={128} autoComplete={mode==='login'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} className={field}/>
      <p className="text-xs text-[var(--text-secondary)]">{c.passwordInfo}</p>
      {mode==='recover' && <>
        <label htmlFor={recoveryId} className="block text-sm font-semibold">{c.recoverCode}</label>
        <input id={recoveryId} className={field} autoComplete="off" spellCheck={false} autoCapitalize="none" value={recoveryInput} onChange={e=>setRecoveryInput(e.target.value)}/>
        <p className="text-xs text-[var(--text-secondary)]">{c.recoverInfo}</p>
      </>}
      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{c.browser}</p>
      <button type="button" className={secondary} disabled={busy} onClick={()=>{setMode(mode==='register'?'login':'register');setPassword('');setRecoveryInput('');setError('');}}>{mode==='register'?c.loginMode:c.registerMode}</button>
      {mode!=='recover' && <button type="button" className={secondary+' ms-2'} disabled={busy} onClick={()=>{setMode('recover');setPassword('');setError('');}}>{c.recover}</button>}
      {mode==='recover' && <button type="button" className={secondary+' ms-2'} disabled={busy} onClick={()=>{setMode('login');setPassword('');setRecoveryInput('');}}>{c.loginMode}</button>}
    </div>
  );

  const personSharing = (friend:SocialFriend) => {
    const incomingSteps=shareExpiry(friend.sharedSteps);
    const incomingLocation=shareExpiry(friend.sharedLocation);
    const own=data.outgoing?.find(entry=>entry.id===friend.id);
    const steps=shareExpiry(own?.steps);
    const location=shareExpiry(own?.location);
    const decision=confirmation?.id===friend.id ? confirmation : null;
    return (
      <div className="mt-3 border-t border-[var(--border-hairline)] pt-3 space-y-3">
        {(incomingSteps || incomingLocation) && (
          <div className="rounded-xl surface-card p-3 text-sm space-y-2">
            {incomingSteps && (
              <p>{c.incomingSteps}: <strong>{formatNum(incomingSteps.steps)} {c.stepUnit}</strong>
                <span className="block text-xs text-[var(--text-secondary)]">{dateLabel(incomingSteps.day)} · {c.until} {expiry(incomingSteps.expiresAt)}</span>
              </p>
            )}
            {incomingLocation && (
              <div className="space-y-1">
                <p className="font-semibold">{c.incomingLocation}</p>
                <p className="text-xs text-[var(--text-secondary)]">{c.until} {expiry(incomingLocation.expiresAt)}</p>
                <button type="button" className={secondary+' inline-flex items-center text-start'}
                  onClick={()=>window.open(mapHref(incomingLocation),'_blank','noopener,noreferrer')}>{c.map}</button>
                <p className="text-xs text-[var(--text-secondary)]">{c.mapExternal}</p>
              </div>
            )}
          </div>
        )}
        <p className="text-xs font-semibold">{c.sharing}</p>
        <div className="space-y-2">
          <div className="space-y-1.5">
            <p className="text-xs text-[var(--text-secondary)]">{steps
              ? `${formatNum(steps.steps)} ${c.stepUnit} · ${dateLabel(steps.day)} · ${c.until} ${expiry(steps.expiresAt)}`
              : c.disabledSteps}</p>
            {steps
              ? <button type="button" className={secondary} disabled={busy} onClick={()=>revokeShare(friend.id,'steps')}>{c.stopSteps}</button>
              : <button type="button" className={secondary} disabled={busy} onClick={()=>{
                setError(''); setNotice(''); setConfirmation({id:friend.id,kind:'steps',record:recordedDaySteps(state.workouts,new Date(),deviceSteps)});
              }}>{c.shareSteps}</button>}
          </div>
          <div className="space-y-1.5">
            <p className="text-xs text-[var(--text-secondary)]">{location
              ? `${c.locationActive} · ${c.until} ${expiry(location.expiresAt)}`
              : c.disabledLocation}</p>
            {location
              ? <button type="button" className={secondary} disabled={busy} onClick={()=>revokeShare(friend.id,'location')}>{c.stopLocation}</button>
              : <button type="button" className={secondary} disabled={busy} onClick={()=>{
                setError(''); setNotice(''); setConfirmation({id:friend.id,kind:'location'});
              }}>{c.shareLocation}</button>}
          </div>
        </div>
        {decision && (
          <div className="rounded-xl surface-card p-3 space-y-2">
            <p className="text-sm break-words">{c.withPerson} <strong>{friend.name}</strong></p>
            {decision.kind==='steps'
              ? decision.record
                ? <>
                    <p className="text-sm"><strong>{formatNum(decision.record.steps)} {c.stepUnit}</strong> · {dateLabel(decision.record.day)}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{decision.record.source==='device'?c.deviceRecord:decision.record.source==='day'?c.dayImport:c.workoutRecord}</p>
                    <p className="text-sm">{c.shareStepsInfo}</p>
                  </>
                : <p role="status" className="text-sm">{deviceSteps?.enabled?c.noDeviceSteps:c.noSteps}</p>
              : <p className="text-sm">{c.shareLocInfo}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={secondary} disabled={busy} onClick={()=>{setConfirmation(null);setError('');}}>{c.dismiss}</button>
              {(decision.kind==='location'||decision.record) && <button type="button" className={button}
                style={primaryStyle} disabled={busy} onClick={confirmShare}>{busy?c.saving:decision.kind==='steps'?c.confirmSteps:c.confirmLocation}</button>}
            </div>
          </div>
        )}
      </div>
    );
  };

  const canDismiss = !busy;
  return (
    <dialog ref={dialog} aria-labelledby={titleId}
      className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none max-h-[min(90dvh,50rem)] overflow-y-auto overscroll-contain rounded-t-3xl border border-[var(--border-hairline)] bg-[var(--bg-surface-solid)] text-[var(--text-primary)] p-0 shadow-2xl backdrop:bg-black/55 sm:inset-0 sm:m-auto sm:w-[min(92vw,32rem)] sm:rounded-3xl"
      onCancel={e=>{e.preventDefault(); if(canDismiss) onClose();}}
      onClick={e=>{if (e.currentTarget === e.target && canDismiss) onClose();}}>
      <div className="space-y-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
        <header className="flex items-center gap-3">
          <span className="w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center" style={primaryStyle}><Users aria-hidden size={21}/></span>
          <h2 id={titleId} className="min-w-0 grow font-display text-xl font-bold">{token === null ? c.title : c.incoming}</h2>
          <button type="button" aria-label={c.close} disabled={!canDismiss} className={secondary+' shrink-0'} onClick={onClose}><X aria-hidden size={18}/></button>
        </header>
        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{c.privacy}</p>
        {loading && <p role="status" className="text-sm text-[var(--text-secondary)]">{c.loading}</p>}
        {error && <p role="alert" className="surface-subtle rounded-xl p-3 text-sm">{error}</p>}
        {notice && <p role="status" className="surface-subtle rounded-xl p-3 text-sm">{notice}</p>}
        {recoveryCode && <section className="surface-card rounded-xl p-3 space-y-2">
          <p className="text-sm font-semibold">{c.recoverCode}</p><p className="text-xs">{c.saveRecovery}</p>
          <input readOnly value={recoveryCode} className={field} aria-label={c.recoverCode} onFocus={e=>e.currentTarget.select()}/>
          <button type="button" className={secondary} onClick={()=>setRecoveryCode('')}>{c.dismiss}</button>
        </section>}

        {!loading && !loaded && <button type="button" className={secondary} onClick={()=>setRetry(v=>v+1)}>{c.retry}</button>}
        {!loading && token !== null && (
          accepted ? (
            <div className="space-y-4">
              <p role="status" className="rounded-xl surface-subtle p-3.5 break-words text-sm">{c.accepted} <strong>{accepted.name}</strong>.</p>
              <button type="button" className={button+' w-full'} style={primaryStyle} onClick={onClose}>{c.dismissInvite}</button>
            </div>
          ) : (
            <div className="space-y-4">
              {inviteError && <p role="alert" className="rounded-xl surface-subtle p-3.5 text-sm">{inviteError}</p>}
              {!inviteError && preview && loaded && (
                <form className="space-y-4" onSubmit={submit}>
                  <div className="rounded-xl surface-subtle p-3.5 space-y-1 break-words">
                    <p className="text-sm"><strong>{preview.name}</strong> {c.incomingText}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{c.expires}: {expiry(preview.expiresAt)}</p>
                  </div>
                  {data.profile ? <p className="text-sm break-words">{c.me} <strong>{data.profile.name}</strong></p> : nameEntry}
                  <button type="submit" className={button+' w-full'} style={primaryStyle} disabled={busy || (!data.profile && !canAuth)}>{busy ? c.saving : data.profile ? c.accept : mode==='register'?c.createAccept:mode==='recover'?c.recover:c.loginAccept}</button>
                </form>
              )}
              <button type="button" className={secondary+' w-full'} disabled={!canDismiss} onClick={onClose}>{c.decline}</button>
            </div>
          )
        )}
        {!loading && loaded && token === null && (
          <>
            <p className="text-sm text-[var(--text-secondary)]">{c.intro}</p>
            <form className="space-y-2" onSubmit={e=>{e.preventDefault(); const code=pastedFriendToken(paste); if(code) onInvite(code); else setError(c.badLink);}}>
              <label htmlFor={pasteId} className="block text-xs font-semibold">{c.pasteInvite}</label>
              <input id={pasteId} className={field} value={paste} onChange={e=>setPaste(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false}/>
              <button type="submit" className={secondary} disabled={busy||!paste.trim()}>{c.openInvite}</button>
            </form>
            {!data.profile ? (
              <form className="space-y-3" onSubmit={submit}>
                {nameEntry}
                <button type="submit" className={button+' w-full'} style={primaryStyle} disabled={busy||!canAuth}>{busy ? c.saving : mode==='register'?c.save:mode==='recover'?c.recover:c.login}</button>
              </form>
            ) : (
              <>
                {ownInvite ? (
                  <section className="space-y-3 rounded-2xl surface-subtle p-3.5" aria-label={c.inviteLabel}>
                    <p className="text-sm">{c.oneUse}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{c.expires}: {expiry(ownInvite.expiresAt)}</p>
                    <label htmlFor={linkId} className="block text-xs font-semibold">{c.inviteLabel}</label>
                    <input ref={linkField} id={linkId} className={field} value={link} readOnly onFocus={e=>e.currentTarget.select()}/>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className={button+' inline-flex items-center gap-2'} style={primaryStyle} onClick={()=>void copy()}><Clipboard aria-hidden size={15}/>{c.copy}</button>
                      {typeof navigator.share === 'function' && <button type="button" className={secondary+' inline-flex items-center gap-2'} onClick={()=>void share()}><Share2 aria-hidden size={15}/>{c.share}</button>}
                      <button type="button" disabled={busy} className={secondary} onClick={()=>void perform(async()=>{
                        try { await friendsApi.revoke(ownInvite.token); }
                        catch(e) { if (!(e instanceof FriendError && [404,410].includes(e.status))) throw e; }
                        setOwnInvite(null); retainInvite(null); setNotice(c.revoked);
                      })}>{c.revoke}</button>
                    </div>
                  </section>
                ) : (
                  <button type="button" disabled={busy} className={button+' w-full inline-flex items-center justify-center gap-2'} style={primaryStyle} onClick={makeInvite}><Link2 aria-hidden size={18}/>{busy ? c.saving : c.invite}</button>
                )}
                <section className="space-y-2 rounded-2xl border border-[var(--border-hairline)] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="min-w-0 font-semibold">{c.list}</h3>
                    <button type="button" aria-label={c.refresh} title={c.refresh} disabled={busy} className={secondary} onClick={refreshList}><RefreshCw aria-hidden size={16}/></button>
                  </div>
                  {!data.friends.length && <p className="text-sm text-[var(--text-secondary)]">{c.empty}</p>}
                  <ul className="space-y-2">
                    {data.friends.map(friend=>(
                      <li key={friend.id} className="rounded-xl surface-subtle p-3">
                        <div className="flex items-center gap-2">
                          <UserPlus className="shrink-0" aria-hidden size={16}/>
                          <strong className="min-w-0 grow break-words text-sm">{friend.name}</strong>
                          {remove !== friend.id && <button type="button" aria-label={c.remove+': '+friend.name} disabled={busy} className={secondary} onClick={()=>setRemove(friend.id)}>{c.remove}</button>}
                        </div>
                        {remove !== friend.id && personSharing(friend)}
                        {data.moderationVersion === 1 && <div className="mt-2 space-y-2">
                          {safetyAction?.id !== friend.id ? <div className="flex flex-wrap gap-2">
                            <button type="button" disabled={busy} className={secondary} onClick={()=>setSafetyAction({id:friend.id,kind:'block'})}>{safe[0]}</button>
                            <button type="button" disabled={busy} className={secondary} onClick={()=>{setReportReason('harassment');setSafetyAction({id:friend.id,kind:'report'});}}>{safe[3]}</button>
                          </div> : <>
                            {safetyAction.kind === 'block' ? <p className="text-sm">{safe[7]}</p> : <select aria-label={safe[3]} className={field} value={reportReason} onChange={e=>setReportReason(e.target.value as typeof reportReason)}>
                              <option value="harassment">{safe[4]}</option>
                              <option value="spam">{safe[5]}</option>
                              <option value="other">{safe[6]}</option>
                            </select>}
                            <div className="flex flex-wrap gap-2">
                              <button type="button" disabled={busy} className={secondary} onClick={()=>setSafetyAction(null)}>{c.dismiss}</button>
                              <button type="button" disabled={busy} className={button} style={primaryStyle} onClick={()=>void perform(async()=>{
                                if (safetyAction.kind === 'block') {
                                  await friendsApi.block(friend.id);
                                  setConfirmation(null);
                                  setData(old=>({...old,friends:old.friends.filter(p=>p.id!==friend.id),outgoing:old.outgoing?.filter(p=>p.id!==friend.id),blockedFriends:[...(old.blockedFriends ?? []),{id:friend.id,name:friend.name}]}));
                                } else {
                                  await friendsApi.report(friend.id,reportReason);
                                  setNotice(safe[8]);
                                }
                                setSafetyAction(null);
                              })}>{safetyAction.kind === 'block' ? safe[0] : safe[3]}</button>
                            </div>
                          </>}
                        </div>}
                        {remove === friend.id && (
                          <div className="mt-2 space-y-2">
                            <p className="text-sm">{c.removeQuestion}</p>
                            <div className="flex flex-wrap gap-2">
                              <button type="button" disabled={busy} className={secondary} onClick={()=>setRemove(null)}>{c.dismiss}</button>
                              <button type="button" disabled={busy} className={button} style={primaryStyle} onClick={()=>void perform(async()=>{
                                await friendsApi.remove(friend.id);
                                setData(old=>({...old,friends:old.friends.filter(item=>item.id!==friend.id)}));
                                setConfirmation(null); setRemove(null); setNotice(c.removed);
                              })}>{c.remove}</button>
                            </div>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
                <details className="rounded-xl surface-subtle p-3.5">
                  <summary className="cursor-pointer text-sm font-semibold">{c.settings}</summary>
                  {data.moderationVersion === 1 && !!data.blockedFriends?.length && <div className="space-y-2 pt-3">
                    <h4 className="font-semibold text-sm">{safe[2]}</h4>
                    {data.blockedFriends.map(person=><div className="flex items-center justify-between gap-2" key={person.id}>
                      <span className="text-sm break-words min-w-0">{person.name}</span>
                      <button type="button" disabled={busy} className={secondary} onClick={()=>void perform(async()=>{
                        await friendsApi.unblock(person.id);
                        setData(old=>({...old,blockedFriends:old.blockedFriends?.filter(p=>p.id!==person.id)}));
                      })}>{safe[1]}</button>
                    </div>)}
                  </div>}
                  <p className="pt-3 text-sm break-words">{c.me} <strong>{data.profile.name}</strong></p>
                  <p className="pt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{c.browser}</p>
                  <p className="pt-2 text-sm">{c.handle}: <strong>{data.account?.handle}</strong></p>
                  <button type="button" disabled={busy} className={secondary+' mt-3 mr-2'} onClick={()=>void perform(async()=>{
                    await friendsApi.logout(); setData(empty); setOwnInvite(null); retainInvite(null); setConfirmation(null); setDeletePrompt(false); setDeletePassword(''); setRecoveryCode(''); setName(''); setPassword(''); setMode('login'); setNotice(c.signedOut);
                  })}>{c.logout}</button>
                  {!deletePrompt ? <button type="button" disabled={busy} className={secondary+' mt-3'} onClick={()=>setDeletePrompt(true)}>{c.removeProfile}</button> : (
                    <div className="pt-3 space-y-2">
                      <p className="text-sm">{c.removeProfileQuestion}</p>
                      <label htmlFor={deletePasswordId} className="block text-sm">{c.password}</label>
                      <input id={deletePasswordId} type="password" autoComplete="current-password" value={deletePassword} onChange={e=>setDeletePassword(e.target.value)} className={field}/>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={busy} className={secondary} onClick={()=>setDeletePrompt(false)}>{c.dismiss}</button>
                        <button type="button" disabled={busy||deletePassword.length<12} className={button} style={primaryStyle} onClick={()=>void perform(async()=>{
                          await friendsApi.deleteProfile(deletePassword); setDeletePassword(''); setRecoveryCode('');
                          setData(empty); setOwnInvite(null); retainInvite(null); setConfirmation(null); setDeletePrompt(false); setName(''); setNotice(c.profileDeleted);
                        })}>{c.removeProfile}</button>
                      </div>
                    </div>
                  )}
                </details>
              </>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
