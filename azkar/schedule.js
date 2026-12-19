import {Coordinates,CalculationMethod,Madhab,PrayerTimes} from './vendor/adhan-4.4.6.js';
import {today,shift} from './adhkar.js';

// Use Giza for both readers. The library takes a local calendar date, then
// returns absolute instants. Never add a fixed offset for Egyptian summer time.
const giza=new Coordinates(30.01,31.19);
const method=CalculationMethod.Egyptian();
method.madhab=Madhab.Shafi;
const cache=new Map();
export function prayers(day){
  if(!cache.has(day)){
    const [y,m,d]=day.split('-').map(Number);
    const times=new PrayerTimes(giza,new Date(y,m-1,d,12),method);
    if(cache.size>6)cache.clear();
    cache.set(day,{fajr:times.fajr.getTime(),asr:times.asr.getTime()});
  }
  return cache.get(day);
}
export function schedule(now=new Date()){
  const time=now.getTime(),day=today(now),{fajr,asr}=prayers(day);
  const yesterday=shift(day,-1);
  const azDay=time<fajr?yesterday:day;
  const pmDay=time<asr?yesterday:day;
  const period=time>=fajr&&time<asr?'morning':'evening';
  // Calendar day belongs to Quran. Each adhkar counter belongs to the date
  // of its most recent opening prayer, including after midnight.
  return {day,azDay,pmDay,period,next:time<fajr?fajr:time<asr?asr:prayers(shift(day,1)).fajr};
}
export const counterDay=(s,p)=>p==='evening'?s.pmDay:s.azDay;
export function counterSnapshot(s,p=s.period){
  const am=p==='morning';
  return {period:p,day:counterDay(s,p),morning:am?s.morning:0,evening:am?0:s.evening,
    amRev:am?s.amRev:0,pmRev:am?0:s.pmRev,tahlil:am?s.tahlil:0,istighfar:am?s.istighfar:0,
    legacy:s.completed&(am?1:2)};
}
export function rollCounters(state,clock){
  const before=state.period;
  const changed=state.azDay!==clock.azDay||state.pmDay!==clock.pmDay||before!==clock.period;
  if(!changed)return false;
  if(before && state.dirty){
    const saved=counterSnapshot(state,before);
    if(saved.day>=shift(clock.azDay,-29))state.offline.push(saved);
  }
  if(state.azDay!==clock.azDay){
    Object.assign(state,{morning:0,amRev:0,tahlil:0,istighfar:0,completed:state.completed&2});
    if(state.friend)state.friend.morning='waiting';
  }
  if(state.pmDay!==clock.pmDay){
    Object.assign(state,{evening:0,pmRev:0,completed:state.completed&1});
    if(state.friend)state.friend.evening='waiting';
  }
  Object.assign(state,{azDay:clock.azDay,pmDay:clock.pmDay,period:clock.period,dirty:false});
  state.offline=state.offline.filter(r=>r.day>=shift(clock.azDay,-29));
  return true;
}
