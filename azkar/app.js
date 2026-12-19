import {schedule,counterDay,counterSnapshot,rollCounters,followingDay} from "./schedule.js?v=7";
import {isKahfDay} from "./friday.js?v=7";
import {quranReader} from "./quran.js?v=7";
import {adhkar,totals,position,original,bits,shift,additions} from "./adhkar.js?v=3";
import {icon,decorate} from "./icons.js?v=3";
import {renderStats} from "./stats.js?v=7";

const $=selector=>document.querySelector(selector);
const fmt=x=>Number(x).toLocaleString('ar-EG');
const labels={morning:'أذكار الصباح',evening:'أذكار المساء'};
const phases={waiting:'لم يبدأ',reading:'قيد القراءة',done:'مكتمل'};
const api=(location.hostname==='amr-elzoghby.github.io'?'https://sakina-wird.amr-s-elzoghby.chatgpt.site':'')+'/api/wird';
const storage='sakina.v1.';
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const valid=t=>/^[0-9a-f]{64}$/.test(t||'');
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let local=true;
function read(k){try{return JSON.parse(localStorage.getItem(storage+k))}catch{local=false;return null}}
function write(k,v){try{localStorage.setItem(storage+k,JSON.stringify(v))}catch{local=false}}
const initial=read('active');
let key=valid(initial)?initial:token();
write('active',key);
const revisions={morning:'amRev',evening:'pmRev'};
const zero=()=>({morning:0,evening:0,tahlil:0,istighfar:0,completed:0,amRev:0,pmRev:0,dirty:false});
function loadAccount(access){
  const old=read(access)||{};
  const clock=schedule();
  const data={...zero(),name:'',day:clock.day,offline:[],...old,version:2};
  if(!old.version){
    data.completed=(old.morning===original?1:0)|(old.evening===original?2:0);
    if(old.previous?.day && old.previous.day<data.day && (old.previous.morning||old.previous.evening)) {
      const prev=old.previous;
      data.offline.push({...zero(),...prev,legacy:(prev.morning===original?1:0)|(prev.evening===original?2:0)});
    }
    delete data.previous;
  }
  // Keep any unflushed taps from a calendar-based client under their old date.
  // v6 stored the civil date in day and the Fajr date in azDay.
  // Only an old pre-dawn Quran snapshot needs a fresh read from the server.
  if(old.azDay){
    if(old.day!==old.azDay){
      data.quran=followingDay();data.kahf=null;
      if(data.friend)data.friend.quran='waiting';
    }
    data.day=old.azDay;
    delete data.azDay;
  }
  if(!old.pmDay){
    if(data.dirty){
      const {day,morning,evening,tahlil,istighfar,amRev,pmRev,completed:legacy}=data;
      data.offline.push({day,morning,evening,tahlil,istighfar,amRev,pmRev,legacy});
      data.dirty=false;
    }
    data.pmDay=data.day;data.period=clock.period;
    rollCounters(data,clock);
  }
  data.offline=data.offline.filter(r=>r.day>=shift(clock.day,-29));
  data.quran??=followingDay();
  return data;
}
let state=loadAccount(key),range=7,historyRows=[],undoing=false;
const viewingStats=()=>!$('#stats').hidden;
let qReport=false;
const drawStats=()=>renderStats(state,historyRows,range,failed,qReport);
function openStats(){
  if(modal.open)modal.close();
  dayCheck();
  $('#quran').hidden=true;mode='';$('#home').hidden=true;$('#reader').hidden=true;$('#stats').hidden=false;
  $('#statsBtn').setAttribute('aria-current','page');document.title='سجلّ الأوراد | سَكِينَة';
  drawStats();window.scrollTo(0,0);
  if(!state.registered){state.registered=true;state.dirty=true;store()}
  flush();
}
let mode='',timer,toastTimer,guard=0,failed=false,activeInv='',incomingKey='',screen='',pending=Promise.resolve();
let size=read('size')||1;
const modal=$('#dialog');
const here=location.origin+location.pathname;
const store=()=>write(key,state);
const qReader=quranReader({state:()=>state,show,btn,toast,note,transact,flush,dayCheck,modal,read,write,
  open(){
    mode='';$('#home').hidden=true;$('#stats').hidden=true;$('#reader').hidden=true;
    $('#statsBtn').removeAttribute('aria-current');$('#quran').hidden=false;
    document.title=(isKahfDay(state.day)?'سورة الكهف':'ورد القرآن')+' | سَكِينَة';
  }
});
function toast(msg) {
  clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').hidden=false;
  toastTimer=setTimeout(()=>$('#toast').hidden=true,3400);
}
function note(msg,ok=false){
  const el=$('#notice');el.textContent=msg;el.hidden=!msg;el.className=ok?'ok':'';
}
function status(){
  const el=$('#connection');
  el.textContent=!local?'التخزين على هذا الجهاز غير متاح. احتفظ برابطك الشخصي.':failed?'المزامنة متوقفة. تُحفظ الأذكار على الجهاز، وتسجيل صفحات القرآن يحتاج إلى اتصال.':'';
  el.hidden=!el.textContent;
}
const timeFormatter=new Intl.DateTimeFormat('ar-EG',{timeZone:'Africa/Cairo',hour:'numeric',minute:'2-digit',hour12:true});
const nextPrayer=clock=>clock.period==='morning'?'العصر':'الفجر';
let wake;
function armClock(clock=schedule()){
  clearTimeout(wake);
  wake=setTimeout(()=>{dayCheck();flush();armClock()},Math.max(250,clock.next-Date.now()+30));
}
function dayCheck() {
  const clock=schedule(),fajr=state.day!==clock.day;
  const civil=state.calendarDay!==clock.calendarDay;
  state.calendarDay=clock.calendarDay;
  const boundary=rollCounters(state,clock);
  if(!civil&&!boundary)return true;
  const editing=fajr&&screen.startsWith('q-')&&modal.open;
  const leave=(boundary&&Boolean(mode))||(fajr&&!$('#quran').hidden);
  if(editing)modal.close();
  if(boundary)armClock(clock);
  store();
  if(leave)home();else paint();
  if(fajr&&(leave||editing))toast(isKahfDay(state.day)?'بدأ ورد سورة الكهف مع فجر الجمعة':'تجدّد ورد القرآن وأذكار الصباح مع الفجر');
  else if(boundary&&$('#quran').hidden)toast('بدأ وقت '+labels[clock.period]+' في الجيزة');
  return !leave&&!editing;
}
function paint(){
  $('#date').textContent=new Intl.DateTimeFormat('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Cairo'}).format(new Date());
  $('#date').dateTime=state.calendarDay;
  $('#accountName').textContent=state.name||'حسابي';
  const clock=schedule(),next=timeFormatter.format(clock.next);
  const timing=`<span>الجيزة</span><i></i>${labels[clock.period]} حتى ${nextPrayer(clock)} <bdi>${next}</bdi>`;
  if($('#timing').innerHTML!==timing)$('#timing').innerHTML=timing;
  for(const period in labels){
    const card=$('.card.'+period), count=state[period], {index}=position(period,count), done=count===totals[period];
    const active=period===state.period;
    card.classList.toggle('outside',!active);
    if(!active){
      card.querySelector('.info').textContent='تبدأ مع '+nextPrayer(clock);
      card.querySelector('.cta').innerHTML=icon('book')+'تصفّح فقط';
      continue;
    }
    card.querySelector('.info').textContent=done?'تمّ ورد اليوم':count?`الذِّكر ${fmt(index+1)} من ${fmt(adhkar[period].length)}`:`${fmt(adhkar[period].length)} ذكرًا`;
    card.querySelector('.cta').innerHTML=done?icon('done')+'اكتمل الورد':count?icon('resume')+'متابعة القراءة':icon('book')+'ابدأ القراءة';
  }
  qReader.paint();
  const f=state.friend;
  $('#partnerHeading').textContent=f?f.name||'رفيقي':'رفيق الذِّكر';
  $('#companionText').textContent=f?(failed?'آخر حالة محفوظة':state.day!==state.calendarDay?'ورد الليلة مستمر حتى الفجر':'ورد رفيقك اليوم'):state.inv&&state.expires>Date.now()?'بانتظار قبول الدعوة':'تابعا أوراد اليوم معًا.';
  $('#statuses').innerHTML=f?['morning','evening','quran'].map(p=>`<div class="status ${p}">${icon(p==='morning'?'sun':p==='evening'?'moon':'book')} ${p==='morning'?'الصباح':p==='evening'?'المساء':isKahfDay(state.day)?'الكهف':'القرآن'}<b class="${p==='evening'&&state.period==='morning'?'waiting':f[p]}">${p==='evening'&&state.period==='morning'?'مع العصر':phases[f[p]]||phases.waiting}</b></div>`).join(''):'';
  $('#invite').innerHTML=f?icon('friends')+'إدارة':icon('add')+(state.inv&&state.expires>Date.now()?'رابط الدعوة':'دعوة رفيق');
  status();if(viewingStats())drawStats();
}
function home(){
  if(modal.open)modal.close();
  $('#quran').hidden=true;$('#stats').hidden=true;$('#statsBtn').removeAttribute('aria-current');
  mode='';$('#home').hidden=false;$('#reader').hidden=true;$('#reader').innerHTML='';
  document.title='سَكِينَة | الأذكار وورد القرآن';paint();window.scrollTo(0,0);
}
function openReader(p){
  $('#quran').hidden=true;$('#stats').hidden=true;$('#statsBtn').removeAttribute('aria-current');
  if(modal.open)modal.close();
  mode=p;$('#home').hidden=true;$('#reader').hidden=false;
  document.title=labels[p]+' | سَكِينَة';renderReader(true);
}
const repeats=n=>n===1?'مرة واحدة':fmt(n)+(n<=10?' مرات':' مرة');
function options(index){
  const previous=index>0&&index<adhkar[mode].length;
  return `<div class="corrections">
   ${previous?btn('previous','الذِّكر السابق','book','minor'):''}
   ${btn('undo','تراجع عن ضغطة','undo','minor')}
   ${btn('restart','إعادة من البداية','reload','minor')}
  </div>`;
}
function optional(){
  return `<div class="extra"><h3>أذكار إضافية لليوم</h3>
    <p>اختيارية ولا تغيّر حالة إتمام الورد. احتسبنا التهليلات العشر من ورد الصباح.</p>
    ${Object.entries(additions).map(([k,a])=>`<div class="extra-item"><h4>${a.title}</h4><p>${a.text}</p><small>${a.ref}</small>
     <button data-act="${k}" class="soft" ${state[k]>=totals[k]?'disabled':''}>${icon('done')}<span id="${k}" aria-live="polite">${state[k]>=totals[k]?'تمّ الإتمام':'قرأتُ · المتبقّي '+fmt(totals[k]-state[k])}</span></button></div>`).join('')}
  </div>`;
}
function browseReader(reader){
  const clock=schedule();
  reader.className=mode;reader.style.setProperty('--size',size);
  reader.innerHTML=`<div class="reader-top">
    <button class="back" data-act="home">${icon('house')} الرئيسية</button>
    <h1 class="reading-label">${labels[mode]}</h1>
    <div class="text-size"><button data-act="smaller" aria-label="تصغير الخط">ع−</button><button data-act="larger" aria-label="تكبير الخط">ع+</button></div>
   </div><article class="reading-card">
    <p class="browse-note">للتصفّح فقط · يبدأ العدّ مع ${nextPrayer(clock)} <bdi>${timeFormatter.format(clock.next)}</bdi> بتوقيت الجيزة</p>
    <div class="extra browse-list">${adhkar[mode].map(item=>`<div class="extra-item"><h4>${item.title} · ${repeats(item.times)}</h4>
      <p>${item.bismillah?'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ<br>':''}${item.text}</p><small>${item.ref}</small></div>`).join('')}</div>
    ${btn('home','العودة للرئيسية','house','soft')}</article>`;
  window.scrollTo(0,0);
}
function renderReader(reset=false){
  if(!mode)return;
  const n=state[mode],{item,index,left}=position(mode,n), reader=$('#reader');
  if(mode!==state.period)return browseReader(reader);
  if(!reset&&item&&reader.dataset.item===mode+index&&$('#remain')){
    $('#remain').textContent=fmt(left);reader.querySelector('.meter i').style.width=(index+1-left/item.times)/adhkar[mode].length*100+'%';
    if(n&&!$('.corrections'))$('.controls').insertAdjacentHTML('afterend',options(index));
    return;
  }
  reader.dataset.item=mode+index;
  reader.className=mode;
  reader.style.setProperty('--size',size);
  const text=item?.text.replace(/۝([٠-٩]+)/g,'<span class="verse">﴿$1﴾</span>');
  reader.innerHTML=`<div class="reader-top">
   <button class="back" data-act="home">${icon('house')} الرئيسية</button>
   <h1 class="reading-label">${icon(mode==='morning'?'sun':'moon')}${labels[mode]}</h1>
   <div class="text-size">${item?'<button data-act="smaller" aria-label="تصغير الخط">ع−</button><button data-act="larger" aria-label="تكبير الخط">ع+</button>':''}</div>
  </div>
  <article class="reading-card">${item?`
   <div class="reading-meta"><h2 style="font:inherit">${item.title}</h2><span>${fmt(index+1)} من ${fmt(adhkar[mode].length)}</span></div>
   <div class="meter"><i style="width:${(index+1-left/item.times)/adhkar[mode].length*100}%"></i></div>
   ${(state.completed&bits[mode])&&n>=original?'<div class="kept">إتمام الورد السابق محفوظ. يمكنك قراءة الإضافات الآن.</div>':''}
   <div class="recitation"><p>${item.bismillah?'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ<br>':''}${text}</p><small>${item.ref}</small></div>
   <div class="controls"><span class="step">${repeats(item.times)}</span>
    <button class="count" data-act="count"><strong id="remain" aria-live="polite">${fmt(left)}</strong><small>متبقّي</small><span class="divider"></span>قرأتُ ${icon('done')}</button>
   </div>${n?options(index):''}`:`
   <div class="complete" role="status"><span class="seal">${icon('done')}</span><h2>تم الإنهاء بنجاح</h2>
   <p>أتممتَ ${labels[mode]}، تقبّل الله منك.</p>${btn('home','العودة للرئيسية','house')}${options(index)}</div>${mode==='morning'?optional():''}`}
  </article>`;
  window.scrollTo(0,0);
}
function changed(){
  state.dirty=true;state.registered=true;store();paint();renderReader();
  clearTimeout(timer);
  timer=setTimeout(flush,!mode||state[mode]===totals[mode]?0:400);
}
function countOnce(){
  if(undoing||!mode||mode!==state.period||performance.now()<guard||!dayCheck()||state[mode]>=totals[mode])return;
  const before=position(mode,state[mode]);
  state[mode]++;
  if(before.left===1)guard=performance.now()+390;
  changed();
}
function extraTap(k) {
  if(undoing||mode!=='morning'||mode!==state.period||!dayCheck()||state.morning<totals.morning||state[k]>=totals[k])return;
  state[k]++;state.dirty=true;store();
  const el=$('#'+k);
  el.textContent=state[k]===totals[k]?'تمّ الإتمام':'قرأتُ · المتبقّي '+fmt(totals[k]-state[k]);
  if(state[k]===totals[k])el.parentElement.disabled=true;
  clearTimeout(timer);timer=setTimeout(flush,350);
}
let correction;
function askCorrection(act){
  if(undoing||!mode||mode!==state.period||!dayCheck()||!state[mode])return;
  const from=state[mode], {index}=position(mode,from);
  const to=act==='restart'?0:act==='undo'?from-1:
    adhkar[mode].slice(0,Math.max(0,index-1)).reduce((n,d)=>n+d.times,0);
  correction={day:counterDay(state,mode),period:mode,rev:state[revisions[mode]],from,to};
  if(act==='undo'&&from<totals[mode]&&!(state.completed&bits[mode]))return applyCorrection();
  const title=act==='restart'?'إعادة '+labels[mode]+'؟':act==='undo'?'تراجع عن آخر ضغطة؟':'الرجوع للذِّكر السابق؟';
  const description=act==='restart'?'سيعود عدّاد هذا الورد إلى البداية.':act==='undo'?'سيُلغى آخر تكرار وحالة الإتمام.':'ستعود إلى بداية «'+position(mode,to).item.title+'» وتُلغى التكرارات من هناك.';
  show('correct',title,`<p>${description} سيتحدّث سجلّ هذه الفترة وحالتها عند رفيقك. ستبقى بقية الأوراد محفوظة.</p>${btn('confirmCorrection',act==='restart'?'إعادة الورد':act==='undo'?'تراجع عن الضغطة':'العودة للذِّكر','undo')}${btn('close','إلغاء','','soft')}`);
}
async function applyCorrection(){
  const c=correction;
  if(!c||undoing||!dayCheck()||c.day!==counterDay(state,c.period)||c.period!==state.period||c.period!==mode)return;
  undoing=true;clearTimeout(timer);
  const panel=$('#reader');panel.setAttribute('aria-busy','true');
  try{
    // Save any still-local taps first. Compare both count and revision on the server.
    await transact('sync',progress());
    if(c.rev!==state[revisions[c.period]]||c.from!==state[c.period])throw Error('changed');
    await transact('rewind',c);
    if(modal.open&&screen==='correct')modal.close();
    if(mode===c.period)renderReader(true);
    guard=performance.now()+240;toast(c.to===0?'بدأ الورد من جديد':'تم تحديث العدّاد');
  }catch(err){
    if(err.message==='changed'){if(modal.open)modal.close();await flush()}
    else{await flush();if(state[revisions[c.period]]>c.rev&&state[c.period]===c.to){if(modal.open)modal.close();toast('تم تحديث العدّاد');return}}
    throw err;
  }finally{undoing=false;panel.removeAttribute('aria-busy')}
}
async function request(params,access=key){
  const control=new AbortController(), timeout=setTimeout(()=>control.abort(),10000);
  try {
    const res=await fetch(api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...params,key:access,version:2,schedule:1,history:viewingStats()}),credentials:'omit',cache:'no-store',signal:control.signal,keepalive:true});
    const data=await res.json();
    if(!res.ok||!data.day)throw new Error(data.error||'network');
    return data;
  }finally{clearTimeout(timeout)}
}
function mergeCounts(other){
  for(const p in revisions){
    const field=revisions[p],mask=bits[p];
    const rev=other[field]||0;
    if(rev<state[field])continue;
    if(rev>state[field]){
      state[p]=other[p];state[field]=rev;state.completed&=~mask;
    }else state[p]=Math.max(state[p],other[p]);
    state.completed|=(other.completed||0)&mask;
  }
  for(const k in additions)state[k]=Math.max(state[k],other[k]||0);
}
function merge(data){
  dayCheck();
  if(data.day!==state.day||data.pmDay!==state.pmDay)return;
  const before=mode?state[mode]:0, prevExtras=state.istighfar+state.tahlil;
  if(!data.friend||!state.friend)historyRows=[];
  const wasPaired=Boolean(state.friend);
  state.registered=true;state.name=data.name;state.friend=data.friend;state.expires=data.expires;
  if(!state.expires)state.inv='';
  if(!state.expires&&!data.friend&&modal.open&&screen==='invite'){
    show('expired','انتهت صلاحية الدعوة',btn('partner','إنشاء دعوة جديدة','add'));
  }
  if(data.history)historyRows=data.history;
  if(data.day===state.day){
    mergeCounts(data);
    if(data.quran && data.quran.rev>=state.quran.rev)state.quran=data.quran;
    if(data.kahf && data.kahf.rev>=(state.kahf?.rev??0))state.kahf=data.kahf;
    state.dirty=state[state.period]>data[state.period]||
      (state.period==='morning'&&Object.keys(additions).some(k=>state[k]>(data[k]||0)));
  }
  failed=false;store();paint();
  if(mode&&mode===state.period&&state[mode]!==before)renderReader(true);
  else if(mode===state.period&&mode==='morning'&&$('.extra')&&prevExtras!==state.istighfar+state.tahlil)$('.extra').outerHTML=optional();
  if(!wasPaired&&state.friend){
    if(modal.open&&['invite','inviting'].includes(screen))modal.close();
    if(!modal.open)toast('تم الربط مع رفيقك');
  }
}
function transact(op,extra={}){
  const access=key;
  const next=pending.then(async()=>{
    if(key!==access)return;
    const data=await request({op,...extra});
    if(key===access)merge(data);
    return data;
  });
  pending=next.catch(()=>{});
  return next;
}
const progress=()=>counterSnapshot(state);
async function flush(){
  if(!state.registered&&!state.dirty&&!state.offline.length)return;
  const access=key;
  try {
    for(const rec of [...state.offline]){
      if(key!==access)return;
      if(rec.day>=shift(state.day,-29))await transact('sync',rec);
      if(key!==access)return;
      state.offline=state.offline.filter(r=>r!==rec);store();
    }
    if(state.dirty)await transact('sync',progress());
    else await transact('read');
  }catch(e){
    if(e.message==='missing'&&state.registered){state.dirty=true;store()}
    failed=true;paint();
  }
}
function flushExit(){
  if(state.dirty&&navigator.sendBeacon)navigator.sendBeacon(api,JSON.stringify({op:'sync',version:2,schedule:1,key,...progress()}));
}
function btn(act,label,ico,cls='primary') {
  return `<button class="${cls}" data-act="${act}">${ico?icon(ico):''}${label}</button>`;
}
function show(id,title,content){
  screen=id;note('');
  $('#modal').innerHTML=`<h2 id="modal-title">${title}</h2>${content}`;
  if(!modal.open)modal.showModal();
}
function nameField(){
  return `<label for="name">اسمك عند رفيقك (اختياري)</label><input id="name" maxlength="28" autocomplete="given-name" placeholder="اكتب اسمك" value="${escape(state.name)}">`;
}
function profile(){
  show('profile','حسابي',nameField()+btn('save','حفظ الاسم','done')+`<hr><p>يتجدّد ورد القرآن وأذكار الصباح مع فجر الجيزة، وأذكار المساء مع العصر. تُسجّل القراءة بعد منتصف الليل مع اليوم السابق حتى الفجر. مواقيت الصلاة محسوبة بطريقة الهيئة المصرية العامة للمساحة. يُحفظ موضعك تلقائيًا على هذا الجهاز.</p>
  <details><summary>فتح حسابي على جهاز آخر</summary><p>احفظ رابطك الشخصي وافتحه على الجهاز الجديد. مَن يملك هذا الرابط يمكنه استخدام حسابك، فاحتفظ به لنفسك.</p>${btn('personal','عرض رابطي الشخصي','copy','soft')}</details>`);
}
function linkField(value){
  return `<input dir="ltr" class="link-field" id="url" aria-label="الرابط" readonly value="${escape(value)}">${btn('copy','نسخ الرابط','copy')}`;
}
function invitation(){
  show('invite','دعوة رفيق',`<p>أرسل هذا الرابط لشخص واحد. يعمل مرة واحدة خلال ٢٤ ساعة. عند قبول الدعوة يرتبط الحسابان تلقائيًا كل يوم، ويظهر لكل منكما اسم الآخر وحالة الأذكار وورد القرآن في سجلّ آخر ٣٠ يومًا من تاريخ الربط. يمكن لأي منكما تعديل هدف الصفحات لكليكما، وورد الجمعة سورة الكهف.</p>${linkField(here+'#join='+state.inv)}${navigator.share?btn('share','مشاركة الدعوة','share','soft'):''}${btn('cancel','إلغاء الدعوة','','danger')}`);
}
async function partner(){
  if(state.friend){
    show('partner','رفيق الذِّكر',`<p>أنت مرتبط مع <b>${escape(state.friend.name||'رفيقك')}</b>. تتجدّد المتابعة يوميًا دون دعوة أخرى. يعرض السجل حالة الأذكار وورد القرآن من يوم الربط فقط، دون عدد الصفحات المقروءة أو موضع القراءة أو تفاصيل العدّاد. أي تعديل لهدف القرآن يسري على كليكما. يتجدّد الورد مع فجر الجيزة. تقرآن سورة الكهف من فجر الجمعة إلى فجر السبت، ثم تستأنفان الختمة. يمكنك إيقاف المتابعة بينكما في أي وقت.</p>${btn('stats','عرض الإحصائيات','stats')}${btn('refresh','تحديث الحالة','friends','soft')}${btn('askUnlink','إيقاف المتابعة','','danger')}`);
    return;
  }
  if(state.inv&&state.expires>Date.now())return invitation();
  show('inviting','دعوة رفيق','<p>جارٍ تجهيز رابط الدعوة…</p>');
  const inv=token();
  try{
    await transact('invite',{invitation:inv});
    if(!state.friend&&state.expires){
      state.inv=inv;store();paint();
      if(modal.open&&screen==='inviting')invitation();
    }
  }catch(e){
    if(modal.open&&screen==='inviting')show('error','تعذّر إنشاء الدعوة','<p>تحقّق من الاتصال بالإنترنت وحاول مرة أخرى.</p>'+btn('partner','إعادة المحاولة'));
    await flush();
  }
}
function fromLink(){
  const hash=new URLSearchParams(location.hash.slice(1));
  const inv=hash.get('join'),restore=hash.get('me');
  if(!inv&&!restore)return;
  history.replaceState(null,'',location.pathname+location.search);
  if(valid(inv)){
    if(inv===state.inv)return invitation();
    if(state.friend)return show('paired','لديك رفيق بالفعل',`<p>يمكنك متابعة شخص واحد فقط. يمكنك إدارة المتابعة الحالية من الصفحة الرئيسية.</p>${btn('close','حسنًا')}`);
    activeInv=inv;
    show('join','دعوة لمشاركة الورد',`<p>بعد قبول الدعوة، سيرى كل منكما اسم الآخر وحالة الأذكار وورد القرآن يوميًا في سجلّ آخر ٣٠ يومًا بدءًا من الربط. يمكن لكل منكما تعديل هدف الصفحات لكليكما، وورد الجمعة سورة الكهف. يظلّ عدد الصفحات المقروءة وموضع القراءة وتفاصيل العدّاد خاصة بكل منكما.</p>${nameField()}${btn('accept','قبول الدعوة','friends')}${btn('close','لاحقًا','','soft')}`);
  }else if(valid(restore)){
    if(restore===key){toast('هذا حسابك الحالي');return}
    incomingKey=restore;
    show('restore','فتح حسابي',`<p>سيُفتح الحساب المرتبط بالرابط على هذا الجهاز.${state.registered?' احفظ رابط حسابك الحالي أولًا إذا كنت تريد الرجوع إليه.':''}</p>${btn('restore','فتح الحساب','person')}${btn('close','إلغاء','','soft')}`);
  }else show('error','الرابط غير صحيح','<p>تأكّد من نسخ الرابط كاملًا.</p>');
}

async function action(act){
  switch(act){
    case 'close':return modal.close();
    case 'home':return home();
    case 'stats':qReport=!$('#quran').hidden;return openStats();
    case 'qStats':case 'azStats':qReport=act==='qStats';drawStats();return;
    default:if(act.startsWith('q'))return qReader.action(act);return;
    case 'week':case 'month':range=act==='week'?7:30;drawStats();return;
    case 'reloadStats':await flush();toast(failed?'تعذّر تحديث السجل':'تم تحديث السجل');return;
    case 'undo':case 'restart':case 'previous':return askCorrection(act);
    case 'confirmCorrection':return applyCorrection();
    case 'istighfar':case 'tahlil':return extraTap(act);
    case 'morning':case 'evening':dayCheck();return openReader(act);
    case 'count':return countOnce();
    case 'larger':case 'smaller':
      size=Math.round(Math.min(1.6,Math.max(.85,size+(act==='larger'?.15:-.15)))*100)/100;
      write('size',size);$('#reader').style.setProperty('--size',size);return;
    case 'profile':return profile();
    case 'partner':return partner();
    case 'save':
      await transact('name',{name:$('#name').value.trim()});
      modal.close();toast('تم حفظ الاسم');return;
    case 'personal':
      await transact('sync',progress());
      return show('personal','رابطي الشخصي',`<p>احفظ الرابط لنفسك لاسترجاع تقدّمك. لدعوة شخص آخر، استخدم «دعوة رفيق» من الرئيسية.</p>${linkField(here+'#me='+key)}`);
    case 'copy':
      try{await navigator.clipboard.writeText($('#url').value);note('تم نسخ الرابط',true)}
      catch{$('#url').select();note('حدّد الرابط وانسخه يدويًا.')}
      return;
    case 'share':
      try{await navigator.share({title:'سَكِينَة',text:'شاركني متابعة الأذكار وورد القرآن',url:$('#url').value})}
      catch(e){if(e.name!=='AbortError')note('استخدم نسخ الرابط للمشاركة.')}
      return;
    case 'cancel':
      await transact('cancel');modal.close();toast('أُلغيت الدعوة');return;
    case 'accept':
      await transact('join',{invitation:activeInv,name:$('#name').value.trim()});
      activeInv='';modal.close();toast('تم الربط مع رفيقك');return;
    case 'askUnlink':
      return show('unlink','إيقاف المتابعة؟','<p>ستتوقف مشاركة حالة الورد بينكما. سيظل تقدّم كل واحد محفوظًا في حسابه.</p>'+btn('unlink','تأكيد الإيقاف')+btn('close','إلغاء','','soft'));
    case 'unlink':await transact('unlink');modal.close();toast('تم إيقاف المتابعة');return;
    case 'refresh':await transact('read');modal.close();toast('تم تحديث الحالة');return;
    case 'restore':{
      if(state.dirty)await transact('sync',progress());
      const data=await request({op:'read'},incomingKey);
      key=incomingKey;write('active',key);incomingKey='';
      historyRows=[];state=loadAccount(key);dayCheck();merge(data);home();toast('تم فتح حسابك');return;
    }
  }
}
document.addEventListener('click',async e=>{
  const btn=e.target.closest('[data-act]');
  if(!btn||btn.disabled)return;
  const lock=btn.closest('dialog')&&btn.dataset.act!=='close';
  if(lock){btn.disabled=true;note('')}
  try{await action(btn.dataset.act)}
  catch(err){
    const msg=({changed:'تغيّر العدّاد على جهاز آخر. راجع العدد ثم أعد المحاولة.',missing:'تعذّر العثور على الحساب. تحقّق من الرابط.',used:'الدعوة منتهية أو مستخدمة. اطلب رابط دعوة جديدًا.',invalid:'تأكّد من الاسم أو الرابط.',paired:'الحساب مرتبط برفيق بالفعل.',date:'تحقّق من تاريخ الجهاز.'})[err.message]||'تعذّر الاتصال. حاول مرة أخرى عند توفر الإنترنت.';
    if(modal.open)note(msg);else toast(msg);
    if(err.message==='used'||err.message==='paired')flush();
  }finally{if(lock)btn.disabled=false}
});
modal.addEventListener('click',e=>{if(e.target===modal&&e.clientX!==0){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}});
window.addEventListener('hashchange',fromLink);
window.addEventListener('storage',e=>{
  if(e.key===storage+'active'&&read('active')!==key)return location.reload();
  if(e.key!==storage+key)return;
  dayCheck();
  const other=read(key);if(!other||other.day!==state.day||other.azDay||other.pmDay!==state.pmDay)return;
  const prev=mode?state[mode]:0;
  mergeCounts(other);
  if(other.quran && other.quran.rev>=state.quran.rev)state.quran=other.quran;
  if(other.kahf && other.kahf.rev>=(state.kahf?.rev??0))state.kahf=other.kahf;
  state.name=other.name;state.friend=other.friend;state.inv=other.inv;state.expires=other.expires;
  if(!state.friend)historyRows=[];
  state.registered=state.registered||other.registered;
  paint();if(mode&&mode===state.period&&state[mode]!==prev)renderReader(true);
});
window.addEventListener('online',()=>{dayCheck();flush()});
window.addEventListener('pageshow',e=>{if(e.persisted){dayCheck();armClock();flush()}});
window.addEventListener('pagehide',flushExit);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)flushExit();
  else{dayCheck();armClock();flush()}
});
setInterval(()=>{
  if(document.hidden)return;
  dayCheck();
  if(state.dirty||failed||state.offline.length||state.friend||state.inv||(!mode&&state.registered))flush();
},15000);
decorate();dayCheck();armClock();store();paint();
document.documentElement.classList.add('ready');
fromLink();flush();

