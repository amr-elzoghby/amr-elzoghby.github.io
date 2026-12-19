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
  assert.deepEqual(at(fajr-1),{day,azDay:prev,pmDay:prev,period:'evening',next:fajr});
  assert.deepEqual(at(fajr),{day,azDay:day,pmDay:prev,period:'morning',next:asr});
  assert.equal(at(asr-1).period,'morning');
  assert.deepEqual(at(asr),{day,azDay:day,pmDay:day,period:'evening',next:prayers('2026-12-20').fajr});
});

test('midnight keeps the Friday evening session while Quran advances to Saturday',()=>{
  const state={...at('2026-12-18T21:59:59Z'),morning:4,evening:7,completed:0,dirty:true,pmRev:1,offline:[]};
  const night=at('2026-12-18T22:00:00Z');
  assert.equal(rollCounters(state,night),false);
  state.day=night.day;
  assert.equal(counterSnapshot(state).day,prev);
  assert.equal(daysFor(state,[],7)[0].date,prev);
  assert.equal(daysFor(state,[],7,true)[0].date,day);
  assert.equal(rollCounters(state,at(fajr)),true);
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
