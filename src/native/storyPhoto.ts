import { Capacitor, registerPlugin } from '@capacitor/core';
interface StoryBridge {
  capture(): Promise<{cancelled:boolean;base64?:string}>;
  savePhoto(options:{base64:string}): Promise<{saved:boolean}>;
  sharePhoto(options:{base64:string}): Promise<{completed:boolean}>;
}
const bridge = registerPlugin<StoryBridge>('StepStampStory');
export function nativeStorySupported() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform()==='ios' && Capacitor.isPluginAvailable('StepStampStory');
}
export async function takeStoryPhoto():Promise<File|null> {
  const result = await bridge.capture();
  if(result.cancelled) return null;
  if(!result.base64 || result.base64.length>12_000_000) throw Error('Invalid camera image');
  const bytes=Uint8Array.from(atob(result.base64), c=>c.charCodeAt(0));
  return new File([bytes],'camera.jpg',{type:'image/jpeg'});
}
const encode = (image:Blob):Promise<string> => new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onerror=()=>reject(Error('Photo read failed'));
  reader.onload=()=>resolve(String(reader.result).split(',')[1]??'');
  reader.readAsDataURL(image);
});
export async function saveStoryToPhotos(file:File) {
  return bridge.savePhoto({base64:await encode(file)});
}
export async function shareStoryNative(file:File) {
  return bridge.sharePhoto({base64:await encode(file)});
}
