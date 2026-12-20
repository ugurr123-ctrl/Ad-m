export type RoutePoint = { lat:number; lon:number; accuracy:number; at:number; segment:number };
type Coords = Pick<RoutePoint,'lat'|'lon'>;
export type Activity = 'Yürüyüş' | 'Koşu' | 'Doğa Yürüyüşü' | 'Bisiklet';
export function distanceBetween(a:Coords,b:Coords){
  const d=Math.PI/180, phi=(b.lat-a.lat)*d, lambda=(b.lon-a.lon)*d;
  const h=Math.sin(phi/2)**2+Math.cos(a.lat*d)*Math.cos(b.lat*d)*Math.sin(lambda/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function routeSample(previous:RoutePoint|undefined, point:RoutePoint, kind:Activity){
  if(![point.lat,point.lon,point.accuracy,point.at].every(Number.isFinite)||Math.abs(point.lat)>90||Math.abs(point.lon)>180||point.accuracy<0||point.accuracy>35)return null;
  if(!previous || previous.segment!==point.segment)return {point,meters:0};
  const seconds=(point.at-previous.at)/1000;
  if(seconds<=0)return null;
  if(seconds>55)return {point:{...point,segment:previous.segment+1},meters:0};
  const jump=distanceBetween(previous,point);
  if(jump<Math.max(4,(point.accuracy+previous.accuracy)*0.4))return null;
  const max=kind==='Bisiklet'?24:kind==='Koşu'?10:5;
  if(jump>max*seconds+Math.min(8,point.accuracy))return null;
  return {point,meters:jump};
}
// Active kcal above resting, based on representative 2024 Adult Compendium MET values.
export function activeCalories(kind:Activity,seconds:number,meters:number,kg:number){
  if(!Number.isFinite(kg)||kg<25||kg>300||!Number.isFinite(seconds)||seconds<1||!Number.isFinite(meters)||meters<0)return null;
  const speed=meters*3.6/seconds;
  const met=kind==='Koşu'?(speed>=12.9?12: speed>=9.6?9.8: speed>=8?8.5:7.5):
    kind==='Bisiklet'?(speed>=19?8:6.8):kind==='Doğa Yürüyüşü'?5.3:(speed>=5.6?4.8:speed>=4.5?3.8:3);
  return Math.round((met-1)*3.5*kg*seconds/12000);
}
export const localDate=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export function displayedPace(distance:number,seconds:number,metersPerUnit:number){
 if(distance<50||seconds<=0)return '—';
 const value=Math.round(seconds*metersPerUnit/distance);
 return `${Math.floor(value/60)}:${String(value%60).padStart(2,'0')}`;
}
