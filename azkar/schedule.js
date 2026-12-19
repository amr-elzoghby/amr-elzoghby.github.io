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
  const time=now.getTime(),calendarDay=today(now),{fajr,asr}=prayers(calendarDay);
  const yesterday=shift(calendarDay,-1);
  // Daily Quran, Al-Kahf and morning adhkar all use the most recent Fajr.
  // The civil date is only used to display the calendar and find prayer times.
  const day=time<fajr?yesterday:calendarDay;
  const pmDay=time<asr?yesterday:calendarDay;
  const period=time>=fajr&&time<asr?'morning':'evening';
  return {calendarDay,day,pmDay,period,next:time<fajr?fajr:time<asr?asr:prayers(shift(calendarDay,1)).fajr};
}
export function followingDay(q){
  const usual=q?.usual??5;
  return {pages:0,goal:usual,usual,start:q?(q.start-1+q.pages)%604+1:1,rev:0};
}
export const counterDay=(s,p)=>p==='evening'?s.pmDay:s.day;
export function counterSnapshot(s,p=s.period){
  const am=p==='morning';
  return {period:p,day:counterDay(s,p),morning:am?s.morning:0,evening:am?0:s.evening,
    amRev:am?s.amRev:0,pmRev:am?0:s.pmRev,tahlil:am?s.tahlil:0,istighfar:am?s.istighfar:0,
    legacy:s.completed&(am?1:2)};
}
export function rollCounters(state,clock){
  const before=state.period;
  const changed=state.day!==clock.day||state.pmDay!==clock.pmDay||before!==clock.period;
  if(!changed)return false;
  if(before && state.dirty){
    const saved=counterSnapshot(state,before);
    if(saved.day>=shift(clock.day,-29))state.offline.push(saved);
  }
  if(state.day!==clock.day){
    Object.assign(state,{quran:followingDay(state.quran),kahf:null,morning:0,amRev:0,tahlil:0,istighfar:0,completed:state.completed&2});
    if(state.friend)Object.assign(state.friend,{morning:'waiting',quran:'waiting'});
  }
  if(state.pmDay!==clock.pmDay){
    Object.assign(state,{evening:0,pmRev:0,completed:state.completed&1});
    if(state.friend)state.friend.evening='waiting';
  }
  Object.assign(state,{day:clock.day,pmDay:clock.pmDay,period:clock.period,dirty:false});
  state.offline=state.offline.filter(r=>r.day>=shift(clock.day,-29));
  return true;
}
