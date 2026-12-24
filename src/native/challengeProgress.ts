import type { ChallengeItem } from '../types';
import type { HealthKitResult } from './healthKit';
import type { StepReading } from './deviceSteps';
import { dayKeys } from './deviceSteps';
import { measuredSteps } from './healthPresentation';

export function measuredChallengeProgress(challenge: ChallengeItem, health:HealthKitResult|null, device:StepReading[], now=new Date(), monday=true) {
  const count=challenge.type==='daily'?1:challenge.type==='monthly'?now.getDate():7;
  const end=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
  if(challenge.type==='weekly') { const offset=(end.getDay()+(monday?6:0))%7; end.setDate(end.getDate()+6-offset); }
  const dates=dayKeys(count,end);
  const today=dayKeys(1,now)[0];
  const readings=dates.map(day=>day<=today?measuredSteps(health,device,day):null);
  const known=readings.filter(r=>r!==null).length;
  const perDay=challenge.type==='weekly' && challenge.unit==='gün';
  const checks=readings.map(r=>r===null?null:r.steps>=challenge.target);
  const progress=known===0?null:perDay?checks.filter(x=>x===true).length:readings.reduce((n,r)=>n+(r?.steps??0),0);
  const goal=perDay?7:challenge.target;
  return {dates,readings,checks,known,progress,goal,pct:progress===null?null:Math.min(100,Math.round(progress/Math.max(1,goal)*100)),perDay};
}
