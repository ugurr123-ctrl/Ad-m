import { Capacitor, registerPlugin } from '@capacitor/core';
export interface FriendProfile {id: string; name: string}
export interface SharedSteps {steps:number; day:string; expiresAt:string | number}
export interface SharedLocation {lat:number; lon:number; expiresAt:string | number}
export interface SocialFriend extends FriendProfile {sharedSteps?:SharedSteps; sharedLocation?:SharedLocation}
export interface OutgoingShare {id:string; steps?:SharedSteps; location?:SharedLocation}
export interface FriendState {profile: FriendProfile | null; friends: SocialFriend[]; outgoing?:OutgoingShare[]; moderationVersion?:1; blockedFriends?:FriendProfile[]; account?:{handle:string}}
export interface FriendInvite {token: string; expiresAt: string | number}
export interface InvitePreview {name: string; expiresAt: string | number}

export class FriendError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}

const base = '/api/friends';
type NativeFriends = {
  status:()=>Promise<{configured:boolean; origin?:string}>;
  request:(options:{path:string;method:string;body?:object})=>Promise<{status:number;body:unknown}>;
};
const isNative=()=> location.protocol==='capacitor:' || Capacitor.isNativePlatform();
const nativeBridge=registerPlugin<NativeFriends>('StepStampFriends');
let nativeOrigin: string|undefined;
const codeOf=(payload:unknown)=>payload && typeof payload==='object' && 'code' in payload && typeof payload.code==='string' ? payload.code : '';
async function nativeCall<T>(path:string,method:string,body?:object,signal?:AbortSignal):Promise<T> {
  if (!Capacitor.isPluginAvailable('StepStampFriends')) throw new FriendError(503,'native_unavailable');
  let status: {configured:boolean;origin?:string};
  try {status=await nativeBridge.status();} catch {throw new FriendError(503,'native_unavailable');}
  if (!status.configured || !status.origin?.startsWith('https://')) throw new FriendError(503,'native_unavailable');
  nativeOrigin=status.origin;
  if (signal?.aborted) throw new DOMException('Aborted','AbortError');
  let response:{status:number;body:unknown};
  try {response=await nativeBridge.request({path,method,...(body?{body}:{})});}
  catch {throw new FriendError(503,'unavailable');}
  if (signal?.aborted) throw new DOMException('Aborted','AbortError');
  if (response.status<200 || response.status>=300) throw new FriendError(response.status,codeOf(response.body));
  return response.body as T;
}

async function call<T>(path = '', method = 'GET', body?: object, signal?: AbortSignal): Promise<T> {
  if (isNative()) return nativeCall<T>(path,method,body,signal);
  const response = await fetch(base + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body ? { 'Content-Type': 'application/json', 'Accept': 'application/json' } : { 'Accept': 'application/json' },
    ...(body ? {body: JSON.stringify(body)} : {}),
    signal,
  });
  if (response.status === 204) return undefined as T;
  const type = response.headers.get('Content-Type')?.toLowerCase() ?? '';
  // A static host may fall back to index.html instead of serving the API.
  if (!type.includes('application/json')) throw new FriendError(response.status, 'unavailable');
  const payload: unknown = await response.json();
  if (!response.ok) {
    const code = payload && typeof payload === 'object' && 'code' in payload && typeof payload.code === 'string' ? payload.code : '';
    throw new FriendError(response.status, code);
  }
  return payload as T;
}

const linkPath = (id:string) => '/links/' + encodeURIComponent(id);

export const friendsApi = {
  list: (signal?: AbortSignal) => call<FriendState>('', 'GET', undefined, signal),
  register: (name:string,handle:string,password:string) => call<{profile:FriendProfile;account:{handle:string};recoveryCode?:string}>('/register','POST',{name,handle,password}),
  login: (handle:string,password:string) => call<{profile:FriendProfile;account:{handle:string};recoveryCode?:string}>('/login','POST',{handle,password}),
  recover: (handle:string,password:string,recoveryCode:string) => call<{profile:FriendProfile;account:{handle:string};recoveryCode:string}>('/recover','POST',{handle,password,recoveryCode}),
  logout: () => call<void>('/logout','POST',{}),
  deleteProfile: (password:string) => call<void>('/profile','DELETE',{password}),
  invite: () => call<FriendInvite>('/invites', 'POST', {}),
  preview: (token: string, signal?: AbortSignal) => call<InvitePreview>('/invites/preview', 'POST', {token}, signal),
  accept: (token: string) => call<{friend: FriendProfile}>('/invites/accept', 'POST', {token}),
  revoke: (token: string) => call<void>('/invites/revoke', 'POST', {token}),
  remove: (id: string) => call<void>(linkPath(id), 'DELETE'),
  block: (id:string) => call<void>(linkPath(id) + '/block', 'POST', {}),
  unblock: (id:string) => call<void>(linkPath(id) + '/block', 'DELETE'),
  report: (id:string, reason:'harassment'|'spam'|'other') => call<void>(linkPath(id) + '/report', 'POST', {reason}),
  shareSteps: (id:string, data:{steps:number; day:string}) => call<{steps:SharedSteps}>(linkPath(id) + '/steps', 'PUT', data),
  shareLocation: (id:string, data:{lat:number; lon:number}) => call<{location:SharedLocation}>(linkPath(id) + '/location', 'PUT', data),
  stopShare: (id:string, kind:'steps'|'location') => call<void>(linkPath(id) + '/' + kind, 'DELETE'),
};

const fragment = 'friend-invite';
export function readFriendToken(hash: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, '')).get(fragment);
}

export function pastedFriendToken(value:string):string|null {
  const raw=value.trim();
  if (/^[A-Za-z0-9_-]{43}$/.test(raw)) return raw;
  try {
    const url=new URL(raw);
    if (url.origin!==(nativeOrigin??location.origin)) return null;
    const token=readFriendToken(url.hash);
    return token&&/^[A-Za-z0-9_-]{43}$/.test(token)?token:null;
  } catch {return null;}
}
export function inviteHref(token: string): string {
  const url = new URL(nativeOrigin ?? window.location.href);
  url.search = '';
  url.hash = new URLSearchParams({[fragment]: token}).toString();
  return url.href;
}

export function clearFriendHash() {
  const url = new URL(window.location.href);
  // Do not alter another app's anchor, or add a history entry for an invite.
  if (readFriendToken(url.hash) === null) return;
  const values = new URLSearchParams(url.hash.slice(1));
  values.delete(fragment);
  url.hash = values.toString();
  history.replaceState(history.state, '', url.href);
}

const inviteKey = 'stepstamp-current-own-friend-invite-v1';
export function retainInvite(invite: FriendInvite | null) {
  try {
    if (invite) sessionStorage.setItem(inviteKey, JSON.stringify(invite));
    else sessionStorage.removeItem(inviteKey);
  } catch { /* Private browser storage can be unavailable. */ }
}
export function getRetainedInvite(): FriendInvite | null {
  try {
    const raw = sessionStorage.getItem(inviteKey);
    if (!raw) return null;
    const parsed: FriendInvite = JSON.parse(raw);
    if (typeof parsed.token === 'string' && new Date(parsed.expiresAt).getTime() > Date.now()) return parsed;
    retainInvite(null);
  } catch { /* Ignore stale or unavailable storage. */ }
  return null;
}
