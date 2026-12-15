import {adhkar,total,position,today} from "./adhkar.js";
import {icon,decorate} from "./icons.js";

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
let state=read(key)||{name:'',day:today(),morning:0,evening:0};
let mode='',timer,toastTimer,guard=0,failed=false,activeInv='',incomingKey='',screen='',pending=Promise.resolve();
let size=read('size')||1;
const modal=$('#dialog');
const here=location.origin+location.pathname;
const store=()=>write(key,state);
function toast(msg) {
  clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').hidden=false;
  toastTimer=setTimeout(()=>$('#toast').hidden=true,3400);
}
function note(msg,ok=false){
  const el=$('#notice');el.textContent=msg;el.hidden=!msg;el.className=ok?'ok':'';
}
function status(){
  const el=$('#connection');
  el.textContent=!local?'التخزين على هذا الجهاز غير متاح. احتفظ برابطك الشخصي.':failed?'الحفظ على الجهاز فقط الآن. ستعود المزامنة عند الاتصال.':'';
  el.hidden=!el.textContent;
}
function dayCheck() {
  const day=today();
  if(state.day===day)return true;
  state.previous={day:state.day,morning:state.morning,evening:state.evening};
  state.morning=0;state.evening=0;state.day=day;state.dirty=false;
  if(state.friend)state.friend={...state.friend,morning:'waiting',evening:'waiting'};
  store();home();toast('بدأ يوم جديد بتوقيت القاهرة.');return false;
}
function previous(period){
  const p=state.previous;
  return p&&p.day<state.day&&!state[period]&&p[period]>0&&p[period]<total?p[period]:0;
}
function paint(){
  $('#date').textContent=new Intl.DateTimeFormat('ar-EG',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Cairo'}).format(new Date());
  $('#date').dateTime=state.day;
  $('#accountName').textContent=state.name||'حسابي';
  for(const period in labels){
    const card=$('.card.'+period), count=state[period], {index}=position(period,count), done=count===total;
    card.querySelector('.info').textContent=done?'تمّ ورد اليوم':count?`الذِّكر ${fmt(index+1)} من ${fmt(adhkar[period].length)}`:`${fmt(adhkar[period].length)} ذكرًا`;
    card.querySelector('.cta').innerHTML=done?icon('done')+'اكتمل الورد':count||previous(period)?icon('resume')+'متابعة القراءة':icon('book')+'ابدأ القراءة';
  }
  const f=state.friend;
  $('#partnerHeading').textContent=f?f.name||'رفيقي':'رفيق الذِّكر';
  $('#companionText').textContent=f?(failed?'آخر حالة محفوظة':'ورد رفيقك اليوم'):state.inv&&state.expires>Date.now()?'في انتظار قبول الدعوة':'تابعا أذكار اليوم معًا.';
  $('#statuses').innerHTML=f?['morning','evening'].map(p=>`<div class="status ${p}">${icon(p==='morning'?'sun':'moon')} ${p==='morning'?'الصباح':'المساء'}<b class="${f[p]}">${phases[f[p]]}</b></div>`).join(''):'';
  $('#invite').innerHTML=f?icon('friends')+'إدارة':icon('add')+(state.inv&&state.expires>Date.now()?'رابط الدعوة':'دعوة رفيق');
  status();
}
function home(){
  if(modal.open)modal.close();
  mode='';$('#home').hidden=false;$('#reader').hidden=true;$('#reader').innerHTML='';
  document.title='سَكِينَة | أذكار الصباح والمساء';paint();window.scrollTo(0,0);
}
function openReader(p,skip=false){
  if(!skip&&previous(p)){
    const saved=position(p,previous(p));
    return show('previous-'+p,'ورد سابق لم يكتمل',`<p>توقّفت عند «${saved.item.title}» وبقي ${fmt(saved.left)} من التكرارات. يمكنك إكماله ضمن ورد اليوم أو البدء من جديد.</p>${btn('carry','أكمل من حيث توقّفت','resume')}${btn('fresh','ابدأ ورد اليوم من أوله','book','soft')}`);
  }
  if(modal.open)modal.close();
  mode=p;$('#home').hidden=true;$('#reader').hidden=false;
  document.title=labels[p]+' | سَكِينَة';renderReader(true);
}
function renderReader(reset=false){
  if(!mode)return;
  const n=state[mode],{item,index,left}=position(mode,n), reader=$('#reader');
  if(!reset&&item&&reader.dataset.item===mode+index&&$('#remain')){
    $('#remain').textContent=fmt(left);$('.meter i').style.width=(index+1-left/item.times)/adhkar[mode].length*100+'%';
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
   <div class="recitation"><p>${item.bismillah?'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ<br>':''}${text}</p><small>${item.ref}</small></div>
   <div class="controls"><span class="step">${item.times===1?'مرة واحدة':item.times===3?'٣ مرات':'١٠٠ مرة'}</span>
    <button class="count" data-act="count"><strong id="remain" aria-live="polite">${fmt(left)}</strong><small>متبقّي</small><span class="divider"></span>قرأتُ ${icon('done')}</button>
   </div>`:`
   <div class="complete" role="status"><span class="seal">${icon('done')}</span><h2>تم الإنهاء بنجاح</h2>
   <p>أتممتَ ${labels[mode]}، تقبّل الله منك.</p>${btn('home','العودة للرئيسية','house')}</div>`}
  </article>`;
  window.scrollTo(0,0);
}
function changed(){
  state.dirty=true;state.registered=true;store();paint();renderReader();
  clearTimeout(timer);
  timer=setTimeout(flush,!mode||state[mode]===total?0:400);
}
function countOnce(){
  if(!mode||performance.now()<guard||!dayCheck()||!mode||state[mode]>=total)return;
  const before=position(mode,state[mode]);
  state[mode]++;
  if(before.left===1)guard=performance.now()+390;
  changed();
}
async function request(params,access=key){
  const control=new AbortController(), timeout=setTimeout(()=>control.abort(),10000);
  try {
    const res=await fetch(api,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...params,key:access}),credentials:'omit',cache:'no-store',signal:control.signal,keepalive:true});
    const data=await res.json();
    if(!res.ok||!data.day)throw new Error(data.error||'network');
    return data;
  }finally{clearTimeout(timeout)}
}
function merge(data){
  const before=mode?state[mode]:0;
  state.registered=true;state.name=data.name;state.friend=data.friend;state.expires=data.expires;
  if(!state.expires)state.inv='';
  if(data.previous&&(!state.previous||data.previous.day>state.previous.day))state.previous=data.previous;
  if(data.day===state.day){
    state.morning=Math.max(state.morning,data.morning);state.evening=Math.max(state.evening,data.evening);
    state.dirty=state.morning>data.morning||state.evening>data.evening;
  }
  failed=false;store();paint();
  if(mode&&state[mode]!==before)renderReader();
  if(state.friend&&modal.open&&['invite','inviting'].includes(screen)){modal.close();toast('انضمّ رفيقك بنجاح')}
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
const progress=()=>({day:state.day,morning:state.morning,evening:state.evening});
async function flush(){
  if(!state.registered&&!state.dirty)return;
  try {
    if(state.dirty)await transact('sync',progress());
    else await transact('read');
  }catch(e){
    if(e.message==='missing'&&state.registered){state.dirty=true;store()}
    failed=true;paint();
  }
}
function flushExit(){
  if(state.dirty&&navigator.sendBeacon)navigator.sendBeacon(api,JSON.stringify({op:'sync',key,...progress()}));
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
  show('profile','حسابي',nameField()+btn('save','حفظ الاسم','done')+`<hr><p>يتجدّد الورد كل يوم بتوقيت القاهرة. يُحفظ موضعك تلقائيًا على هذا الجهاز.</p>
  <details><summary>فتح حسابي على جهاز آخر</summary><p>احفظ رابطك الشخصي وافتحه على الجهاز الجديد. مَن يملك هذا الرابط يمكنه استخدام حسابك، فاحتفظ به لنفسك.</p>${btn('personal','عرض رابطي الشخصي','copy','soft')}</details>`);
}
function linkField(value){
  return `<input dir="ltr" class="link-field" id="url" aria-label="الرابط" readonly value="${escape(value)}">${btn('copy','نسخ الرابط','copy')}`;
}
function invitation(){
  show('invite','دعوة رفيق',`<p>أرسل هذا الرابط لشخص واحد. يعمل مرة واحدة خلال ٢٤ ساعة. بعد القبول، يرى كل منكما اسم الآخر وحالة ورد الصباح والمساء فقط.</p>${linkField(here+'#join='+state.inv)}${navigator.share?btn('share','مشاركة الدعوة','share','soft'):''}${btn('cancel','إلغاء الدعوة','','danger')}`);
}
async function partner(){
  if(state.friend){
    show('partner','رفيق الذِّكر',`<p>أنت مرتبط مع <b>${escape(state.friend.name||'رفيقك')}</b>. تتم مشاركة حالة الوردين فقط. يمكنك إيقاف المتابعة بينكما في أي وقت.</p>${btn('refresh','تحديث الحالة','friends','soft')}${btn('askUnlink','إيقاف المتابعة','','danger')}`);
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
    show('join','دعوة لمشاركة الورد',`<p>بعد قبول الدعوة، سيرى كل منكما اسم الآخر وحالة أذكار الصباح والمساء لهذا اليوم. لن تُشارك تفاصيل العدّاد.</p>${nameField()}${btn('accept','قبول الدعوة','friends')}${btn('close','لاحقًا','','soft')}`);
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
    case 'morning':case 'evening':dayCheck();return openReader(act);
    case 'count':return countOnce();
    case 'carry':case 'fresh':{
      const period=screen.slice(9);
      if(act==='carry')state[period]=previous(period);
      if(state.previous)state.previous[period]=0;
      store();openReader(period,true);if(act==='carry')changed();return;
    }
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
      try{await navigator.share({title:'سَكِينَة',text:'شاركني متابعة أذكار الصباح والمساء',url:$('#url').value})}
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
      state=read(key)||{morning:0,evening:0,day:today()};dayCheck();merge(data);home();toast('تم فتح حسابك');return;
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
    const msg=({missing:'تعذّر العثور على الحساب. تحقّق من الرابط.',used:'الدعوة منتهية أو مستخدمة. اطلب رابط دعوة جديدًا.',invalid:'تأكّد من الاسم أو الرابط.',paired:'الحساب مرتبط برفيق بالفعل.',date:'تحقّق من تاريخ الجهاز.'})[err.message]||'تعذّر الاتصال. حاول مرة أخرى عند توفر الإنترنت.';
    if(modal.open)note(msg);else toast(msg);
    if(err.message==='used'||err.message==='paired')flush();
  }finally{if(lock)btn.disabled=false}
});
modal.addEventListener('click',e=>{if(e.target===modal&&e.clientX!==0){const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()}});
window.addEventListener('hashchange',fromLink);
window.addEventListener('storage',e=>{
  if(e.key===storage+'active'&&read('active')!==key)return location.reload();
  if(e.key!==storage+key)return;
  const other=read(key);if(!other||other.day!==state.day)return;
  const prev=mode?state[mode]:0;
  state={...other,morning:Math.max(other.morning,state.morning),evening:Math.max(other.evening,state.evening)};
  paint();if(mode&&state[mode]!==prev)renderReader();
});
window.addEventListener('online',flush);
window.addEventListener('pagehide',flushExit);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)flushExit();
  else{dayCheck();flush()}
});
setInterval(()=>{
  if(document.hidden)return;
  dayCheck();
  if(state.dirty||failed||state.friend||state.inv||(!mode&&state.registered))flush();
},15000);
decorate();dayCheck();paint();fromLink();flush();

