import {readingFor} from "./friday.js?v=7";
import {icon} from './icons.js?v=3';
import {shift,phase} from './adhkar.js?v=3';

const num=n=>n.toLocaleString('ar-EG');
const modes=['morning','evening'];
const dayNames=new Intl.DateTimeFormat('ar-EG',{weekday:'long',timeZone:'UTC'});
const dateNames=new Intl.DateTimeFormat('ar-EG',{day:'numeric',month:'short',timeZone:'UTC'});
const labels={done:'مكتمل',reading:'جزئي',waiting:'لم يبدأ',empty:'لا سجل'};
const icons={done:'tick',reading:'half',waiting:'empty',empty:'dash'};
function mark(code='empty',legend=false) {
  if(code==='upcoming')return '<span class="upcoming" title="يبدأ مع العصر">مع العصر</span>';
  const label=labels[code];
  return `<span class="flag ${code}" role="img" aria-label="${label}" title="${label}">${icon(icons[code])}</span>${legend?label:''}`;
}
function metric(value, label) {
  return `<div class="metric"><strong>${num(value)}</strong><span>${label}</span></div>`;
}
const full=entry=>modes.every(p=>entry?.[p]==='done');
export function daysFor(state,history,range,qReport=false) {
  const items=new Map(history.map(row=>[row.date,row]));
  const anchor=state.day;
  return Array.from({length:range},(_,i)=>{
    const date=shift(anchor,-i), known=items.get(date);
    if(qReport)return {date,quran:i===0?readingFor(state):known?.quran,
      friend:state.friend?(i===0?state.friend:known?.friend):null};
    const me={...known?.me};
    const friend=state.friend?{...known?.friend}:null;
    // More than one session for a date can be waiting for a connection.
    for(const saved of state.offline||[]){
      if(saved.day!==date)continue;
      for(const p of (saved.period?[saved.period]:modes)){
        const status=phase({...saved,completed:saved.legacy||saved.completed},p);
        if(!me[p]||status==='done'||(status==='reading'&&me[p]==='waiting'))me[p]=status;
      }
    }
    if(date===state.day){
      me.morning=phase(state,'morning');
      if(friend)friend.morning=state.friend.morning;
      if(date!==state.pmDay){
        me.evening='upcoming';
        if(friend)friend.evening='upcoming';
      }
    }
    if(date===state.pmDay){
      if(!i||state.evening||me.evening)me.evening=phase(state,'evening');
      if(friend&&(!i||known?.friend))friend.evening=state.friend.evening;
    }
    return {date,me,friend};
  });
}
function dayLabel(rowDate,calendarDay,first){
  if(first)return rowDate===calendarDay?'اليوم':'الليلة';
  return rowDate===shift(calendarDay,-1)?'أمس':dayNames.format(new Date(rowDate+'T12:00:00Z'));
}
function renderQuran(rows,side,calendarDay){
  const phase=q=>!q?'empty':q.pages>=q.goal?'done':q.pages?'reading':'waiting';
  const done=rows.filter(row=>phase(row.quran)==='done');
  const total=rows.reduce((sum,row)=>sum+(row.quran?.pages||0)+(row.quran?.regularPages||0),0);
  const jointly=done.filter(row=>row.friend?.quran==='done').length;
  document.querySelector('#summary').innerHTML=metric(total,'صفحات قرأتها')+metric(done.length,'أيام أتممتها')+
    (side?metric(jointly,'أيام أتممناها معًا'):metric(rows.filter(r=>r.quran?.pages||r.quran?.regularPages).length,'أيام قرأت فيها'));
  const lines=rows.map(({date,quran,friend},i)=>{
    const d=new Date(date+'T12:00:00Z');
    const title=dayLabel(date,calendarDay,i===0);
    return `<tr class="${i===0?'current-day':''}"><th scope="row"><b>${title}</b><time datetime="${date}">${dateNames.format(d)}</time></th>
      <td>${quran?.kahf?'<span class="kahf-stat">سورة الكهف</span>':''}${quran?num(quran.pages)+' من '+num(quran.goal):'—'}${quran?.regularPages?'<small class="early-pages">ومن الختمة '+num(quran.regularPages)+'</small>':''}</td><td>${mark(phase(quran))}</td>${side?'<td>'+mark(friend?.quran)+'</td>':''}</tr>`;
  }).join('');
  document.querySelector('#grid').innerHTML=`<table class="q-table" aria-label="سجل قراءة القرآن"><thead><tr><th scope="col">اليوم</th><th scope="col">صفحاتي</th><th scope="col">حالتي</th>${side?'<th scope="col"><bdi id="otherName"></bdi></th>':''}</tr></thead><tbody>${lines}</tbody></table>`;
}
export function renderStats(state,history,range,failed,qReport=false){
  const side=state.friend;
  const rows=daysFor(state,history,range,qReport);
  document.querySelector('.zone').textContent=qReport?'يتجدّد ورد القرآن مع فجر الجيزة. تُحسب القراءة بعد منتصف الليل ضمن ورد اليوم السابق حتى الفجر.':'يبدأ الصباح مع الفجر والمساء مع العصر بتوقيت الجيزة. تُسجّل قراءة المساء بعد منتصف الليل في يوم بدايته.';
  document.querySelector('[data-act="qStats"]').setAttribute('aria-pressed',String(qReport));
  document.querySelector('[data-act="azStats"]').setAttribute('aria-pressed',String(!qReport));
  if(qReport)renderQuran(rows,side,state.calendarDay);
  else{
  const count=(who,p)=>rows.filter(r=>r[who]?.[p]==='done').length;
  const totalFor=who=>count(who,'morning')+count(who,'evening');
  const summary=side?
    metric(totalFor('me'),'أورادي المكتملة')+metric(totalFor('friend'),'أوراد رفيقي المكتملة')+metric(rows.filter(r=>full(r.me)&&full(r.friend)).length,'أيام أتممناها معًا'):
    metric(count('me','morning'),'صباح مكتمل')+metric(count('me','evening'),'مساء مكتمل')+metric(rows.filter(r=>full(r.me)).length,'أيام مكتملة');
  const group=`<th scope="col" class="morning">${icon('sun')}الصباح</th><th scope="col" class="evening">${icon('moon')}المساء</th>`;
  const cells=person=>modes.map(mode=>`<td>${mark(person?.[mode])}</td>`).join('');
  const trs=rows.map((row,i)=>{
    const d=new Date(row.date+'T12:00:00Z');
    const title=dayLabel(row.date,state.calendarDay,i===0);
    return `<tr class="${i===0?'current-day':''}"><th scope="row"><b>${title}</b><time datetime="${row.date}">${dateNames.format(d)}</time></th>${cells(row.me)}${side?cells(row.friend):''}</tr>`;
  }).join('');
  document.querySelector('#summary').innerHTML=summary;
  document.querySelector('#grid').innerHTML=`<table class="${side?'paired':'solo'}" aria-label="متابعة آخر ${num(range)} أيام"><thead><tr><th scope="col" rowspan="2">اليوم</th><th colspan="2" scope="colgroup">أنا</th>${side?'<th colspan="2" scope="colgroup"><bdi id="otherName"></bdi></th>':''}</tr>
    <tr>${group}${side?group:''}</tr></thead><tbody>${trs}</tbody></table>`;
  }
  if(side)document.querySelector('#otherName').textContent=side.name||'رفيقي';
  document.querySelector('#key').innerHTML=Object.keys(labels).map(p=>`<span>${mark(p,true)}</span>`).join('');
  document.querySelectorAll('[data-days]').forEach(button=>button.setAttribute('aria-pressed',String(+button.dataset.days===range)));
  document.querySelector('#statsNote').textContent=failed?'تعذّرت المزامنة. تظهر البيانات المتاحة على الجهاز.':!history.length?'جارٍ تحديث السجل…':side?
   'يظهر سجل رفيقك من يوم الربط أو بدء تسجيل الإحصائيات، أيهما أحدث.':'تظهر بيانات رفيقك هنا بعد قبول الدعوة.';
}

