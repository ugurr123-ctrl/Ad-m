import {Capacitor,registerPlugin} from '@capacitor/core';
export const SUPPORT_EMAIL='partyboxsup@gmail.com';
export type SupportResult='sent'|'saved'|'cancelled'|'opened'|'unavailable'|'failed'|'busy';
interface SupportBridge { compose(options:{message:string}):Promise<{result:SupportResult}> }
const plugin=registerPlugin<SupportBridge>('StepStampSupport');
export function supportDraft(message:string) {
  const clean=message.trim();
  if(!clean||clean.length>3000) return null;
  return 'mailto:'+SUPPORT_EMAIL+'?subject='+encodeURIComponent('StepStamp Support')+'&body='+encodeURIComponent(clean);
}
export async function openSupportMail(message:string):Promise<SupportResult> {
 const url=supportDraft(message);
 if(!url)return 'failed';
 if(Capacitor.isNativePlatform()&&Capacitor.getPlatform()==='ios'&&Capacitor.isPluginAvailable('StepStampSupport')) {
  try {const {result}=await plugin.compose({message:message.trim()});return ['sent','saved','cancelled','opened','unavailable','failed','busy'].includes(result)?result:'failed';}catch{return 'failed';}
 }
 // User-initiated email composer only, never claim a message was delivered.
 window.location.href=url;
 return 'opened';
}
