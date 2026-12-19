import test from 'node:test';
import assert from 'node:assert/strict';
import {schedule,prayers,rollCounters,counterSnapshot} from '../schedule.js';
import {daysFor} from '../stats.js';
import {totals} from '../adhkar.js';

const at=instant=>schedule(new Date(instant));
const day='2026-12-19',prev='2026-12-18';
const {fajr,asr}=prayers(day);

test('Giza times change with date and the switch is inclusive',()=>{
  assert.equal(fajr,Date.parse('2026-12-19T03:13:00Z'));
  assert.equal(asr,Date.parse('2026-12-19T12:40:00Z'));
  assert.equal(prayers('2026-07-01').asr,Date.parse('2026-07-01T13:35:00Z'));
  assert.deepEqual(at(fajr-1),{calendarDay:day,day:prev,pmDay:prev,period:'evening',next:fajr});
  assert.deepEqual(at(fajr),{calendarDay:day,day,pmDay:prev,period:'morning',next:asr});
  assert.equal(at(asr-1).period,'morning');
  assert.deepEqual(at(asr),{calendarDay:day,day,pmDay:day,period:'evening',next:prayers('2026-12-20').fajr});
});

test('midnight keeps the Friday evening session and Al-Kahf until Saturday Fajr',()=>{
  const state={...at('2026-12-18T21:59:59Z'),morning:4,evening:7,completed:0,dirty:true,pmRev:1,offline:[]};
  const night=at('2026-12-18T22:00:00Z');
  assert.equal(rollCounters(state,night),false);
  state.calendarDay=night.calendarDay;
  state.quran={start:60,pages:0,goal:8,usual:8,rev:0};
  state.kahf={pages:7,rev:7};
  assert.equal(counterSnapshot(state).day,prev);
  assert.equal(daysFor(state,[],7)[0].date,prev);
  const row=daysFor(state,[],7,true)[0];
  assert.equal(row.date,prev);
  assert.equal(row.quran.kahf,true);
  assert.equal(row.quran.pages,7);
  assert.equal(rollCounters(state,at(fajr)),true);
  assert.equal(state.day,day);
  assert.equal(state.kahf,null);
  assert.equal(state.quran.start,60);
  assert.equal(state.quran.goal,8);
  assert.equal(state.offline[0].evening,7);
  assert.equal(state.offline[0].morning,0);
  assert.equal(state.morning,0);
  assert.equal(state.evening,7);
});

test('both readers keep their evening results with the correct date',()=>{
  const state={...at(fajr-1),morning:3,evening:totals.evening,completed:2,amRev:0,pmRev:0,
    friend:{morning:'reading',evening:'done'},offline:[],dirty:false};
  rollCounters(state,at(fajr));
  const rows=daysFor(state,[{date:prev,friend:{evening:'done'}}],30);
  for(const who of ['me','friend']){
    assert.equal(rows[0][who].evening,'upcoming');
    assert.equal(rows[1][who].evening,'done');
  }
  state.morning=8;state.dirty=true;
  rollCounters(state,at(asr));
  assert.equal(state.offline[0].morning,8);
  assert.equal(state.offline[0].evening,0);
  assert.equal(state.friend.evening,'waiting');
  assert.equal(state.morning,8);
  assert.equal(state.evening,0);
  assert.equal(state.completed,0);
});

test('the temporary shared goal and each bookmark survive midnight, then roll over at Fajr',()=>{
  const night=at('2026-12-19T22:00:00Z');
  const next=prayers('2026-12-20').fajr;
  for(const [start,pages,usual] of [[60,2,5],[604,1,10]]){
    const quran={start,pages,usual,goal:8,rev:4};
    const state={...at(asr-1),quran,friend:{quran:'reading'},offline:[]};
    rollCounters(state,at(asr));
    assert.equal(rollCounters(state,night),false);
    assert.equal(rollCounters(state,at(next-1)),false);
    assert.equal(state.quran,quran);
    assert.equal(state.friend.quran,'reading');
    assert.equal(daysFor(state,[],30,true)[0].date,day);
    assert.equal(rollCounters(state,at(next)),true);
    assert.deepEqual(state.quran,{start:(start-1+pages)%604+1,pages:0,goal:usual,usual,rev:0});
    assert.equal(state.friend.quran,'waiting');
    assert.equal(rollCounters(state,at(next+1)),false);
  }
});

test('Thursday pages count until Friday Fajr, then Al-Kahf replaces the goal for one Fajr day',()=>{
  const start=prayers('2026-12-25').fajr;
  const state={...at(start-1),quran:{start:55,pages:3,goal:8,usual:5,rev:4},offline:[]};
  assert.equal(daysFor(state,[],7,true)[0].date,'2026-12-24');
  rollCounters(state,at(start));
  assert.equal(daysFor(state,[],7,true)[0].quran.kahf,true);
  rollCounters(state,at(prayers('2026-12-26').fajr));
  assert.deepEqual(state.quran,{start:58,pages:0,goal:5,usual:5,rev:0});
});
