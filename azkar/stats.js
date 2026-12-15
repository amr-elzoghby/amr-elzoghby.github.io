import {icon} from './icons.js?v=2';
import {shift,phase} from './adhkar.js?v=2';

const num=n=>n.toLocaleString('ar-EG');
const modes=['morning','evening'];
const dayNames=new Intl.DateTimeFormat('ar-EG',{weekday:'long',timeZone:'UTC'});
const dateNames=new Intl.DateTimeFormat('ar-EG',{day:'numeric',month:'short',timeZone:'UTC'});
const labels={done:'مكتمل',reading:'جزئي',waiting:'لم يبدأ',empty:'لا سجل'};
const icons={done:'tick',reading:'half',waiting:'empty',empty:'dash'};
function mark(code='empty',legend=false) {
  const label=labels[code];
  return `<span class="flag ${code}" role="img" aria-label="${label}" title="${label}">${icon(icons[code])}</span>${legend?label:''}`;
}
function metric(value, label) {
  return `<div class="metric"><strong>${num(value)}</strong><span>${label}</span></div>`;
}
const dailyStatus=item=>({morning:phase(item,'morning'),evening:phase(item,'evening')});
const full=entry=>modes.every(p=>entry?.[p]==='done');
function union(a,b) {
  const ranks=['waiting','reading','done'];
  return Object.fromEntries(modes.map(p=>[p,ranks[Math.max(ranks.indexOf(a?.[p]),ranks.indexOf(b[p]))]]));
}
export function daysFor(state,history,range) {
  const items=new Map(history.map(row=>[row.date,row]));
  return Array.from({length:range},(_,i)=>{
    const date=shift(state.day,-i);
    const known=items.get(date);
    const own=i===0?state:state.offline?.find(r=>r.day===date);
    return {date,
      me:own?union(known?.me,dailyStatus(own)):known?.me,
      friend:state.friend?(i===0?state.friend:known?.friend):null};
  });
}
export function renderStats(state,history,range,failed){
  const side=state.friend;
  const rows=daysFor(state,history,range);
  const count=(who,p)=>rows.filter(r=>r[who]?.[p]==='done').length;
  const totalFor=who=>count(who,'morning')+count(who,'evening');
  const summary=side?
    metric(totalFor('me'),'أورادي المكتملة')+metric(totalFor('friend'),'أوراد رفيقي المكتملة')+metric(rows.filter(r=>full(r.me)&&full(r.friend)).length,'أيام أتممناها معًا'):
    metric(count('me','morning'),'صباح مكتمل')+metric(count('me','evening'),'مساء مكتمل')+metric(rows.filter(r=>full(r.me)).length,'أيام مكتملة');
  const group=`<th scope="col" class="morning">${icon('sun')}الصباح</th><th scope="col" class="evening">${icon('moon')}المساء</th>`;
  const cells=person=>modes.map(mode=>`<td>${mark(person?.[mode])}</td>`).join('');
  const trs=rows.map((row,i)=>{
    const d=new Date(row.date+'T12:00:00Z');
    const title=i===0?'اليوم':i===1?'أمس':dayNames.format(d);
    return `<tr class="${i===0?'current-day':''}"><th scope="row"><b>${title}</b><time datetime="${row.date}">${dateNames.format(d)}</time></th>${cells(row.me)}${side?cells(row.friend):''}</tr>`;
  }).join('');
  document.querySelector('#summary').innerHTML=summary;
  document.querySelector('#grid').innerHTML=`<table class="${side?'paired':'solo'}" aria-label="متابعة آخر ${num(range)} أيام"><thead><tr><th scope="col" rowspan="2">اليوم</th><th colspan="2" scope="colgroup">أنا</th>${side?'<th colspan="2" scope="colgroup"><bdi id="otherName"></bdi></th>':''}</tr>
    <tr>${group}${side?group:''}</tr></thead><tbody>${trs}</tbody></table>`;
  if(side)document.querySelector('#otherName').textContent=side.name||'رفيقي';
  document.querySelector('#key').innerHTML=Object.keys(labels).map(p=>`<span>${mark(p,true)}</span>`).join('');
  document.querySelectorAll('[data-days]').forEach(button=>button.setAttribute('aria-pressed',String(+button.dataset.days===range)));
  document.querySelector('#statsNote').textContent=failed?'تعذّرت المزامنة. تظهر البيانات المتاحة على الجهاز.':!history.length?'جارٍ تحديث السجل…':side?
   'يظهر سجل رفيقك من يوم الربط أو بدء تسجيل الإحصائيات، أيهما أحدث.':'تظهر بيانات رفيقك هنا بعد قبول الدعوة.';
}

