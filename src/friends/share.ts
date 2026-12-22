import type { WorkoutEntry } from '../types';

export const weeklyStepsStorage = 'walkapp.weekly-route.v1';

export interface DaySteps {
  day:string;
  steps:number;
  source:'day'|'workouts'|'device';
}

function dayKey(date: Date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function validSteps(v: unknown): v is number {
  return typeof v==='number' && Number.isSafeInteger(v) && v>=0 && v<=100000;
}

export interface DeviceStepSource {enabled:boolean;status:string;day:string;refreshing:boolean;readings:{day:string;steps:number;measuredAt:number}[]}
export function recordedDaySteps(workouts:WorkoutEntry[], now = new Date(), device?:DeviceStepSource): DaySteps|null {
  const day = dayKey(now);
  if(device?.enabled) {
    // Never fall back to an older/manual count when real device steps are selected.
    if(device.status!=='authorized'||device.day!==day||device.refreshing) return null;
    const reading=device.readings.find(r=>r.day===day);
    if(!reading || !validSteps(reading.steps) || !Number.isFinite(reading.measuredAt) ||
       reading.measuredAt>now.getTime()+60000 || now.getTime()-reading.measuredAt>5*60000) return null;
    return {day,steps:reading.steps,source:'device'};
  }
  try {
    const imported: unknown = JSON.parse(localStorage.getItem(weeklyStepsStorage) ?? 'null');
    if (imported && typeof imported === 'object' && 'steps' in imported && imported.steps && typeof imported.steps === 'object') {
      const value:unknown = Reflect.get(imported.steps,day);
      if (validSteps(value)) return {day,steps:value,source:'day'};
    }
  } catch { /* Workout records can still be used if the dated import is unavailable. */ }
  const dated = workouts.filter(w=>w.dateISO===day && validSteps(w.steps) && w.steps>0);
  if (!dated.length) return null;
  // A dated total takes precedence above; including both would double count.
  const steps = dated.reduce((sum,w)=>sum+w.steps,0);
  return validSteps(steps) ? {day,steps,source:'workouts'} : null;
}

export type LocationProblem = 'unsupported'|'denied'|'timeout'|'unavailable'|'accuracy';
export class LocationError extends Error {
  constructor(readonly reason:LocationProblem) { super(reason); }
}

export function approximateCurrentLocation(): Promise<{lat:number;lon:number}> {
  if (!window.isSecureContext || !navigator.geolocation) return Promise.reject(new LocationError('unsupported'));
  return new Promise((resolve,reject)=>{
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude) || !Number.isFinite(coords.accuracy) ||
          Math.abs(coords.latitude)>90 || Math.abs(coords.longitude)>180 || coords.accuracy>1000 || coords.accuracy<0) {
        reject(new LocationError('accuracy'));
        return;
      }
      // Discard the original point at the callback boundary. Only this grid point can reach the API.
      resolve({lat:Number(coords.latitude.toFixed(2)),lon:Number(coords.longitude.toFixed(2))});
    },error=>reject(new LocationError(error.code===1?'denied':error.code===3?'timeout':'unavailable')),
    {enableHighAccuracy:false,timeout:12000,maximumAge:0});
  });
}

export function mapHref({lat,lon}:{lat:number;lon:number}) {
  const url = new URL('https://www.openstreetmap.org/');
  url.search = new URLSearchParams({mlat:String(lat),mlon:String(lon)}).toString();
  url.hash = `map=13/${lat}/${lon}`;
  return url.href;
}
