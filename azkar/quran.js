import {readingFor,onlyKahf} from "./friday.js?v=5";
import {icon} from './icons.js?v=3';
const $=s=>document.querySelector(s);
const fmt=n=>Number(n).toLocaleString('ar-EG');
const pageOf=q=>(q.start-1+q.pages)%604+1;
const fraction=q=>`${fmt(q.pages)} من ${fmt(q.goal)} ${q.goal>=3&&q.goal<=10?'صفحات':'صفحة'}`;
const fill=q=>Math.min(100,q.pages*100/q.goal)+'%';
export function followingDay(q){
  const usual=q?.usual??5;
  return {pages:0,goal:usual,usual,start:q?pageOf(q):1,rev:0};
}
const cache=new Map();
async function getPage(page){
  const part=Math.ceil(page/75);
  if(!cache.has(part)){
    const res=await fetch(new URL('./quran/'+part+'.json',import.meta.url));
    if(!res.ok)throw Error('missing');
    const chunk=await res.json();
    cache.set(part,chunk);
  }
  const data=cache.get(part)[(page-1)%75];
  if(data?.page!==page)throw Error('incomplete');
  return data;
}
function pageHTML({sections,juz,page,kahf}){
  const first=sections[0].first;
  const label=kahf?'الآيات '+fmt(first)+' إلى '+fmt(first+sections[0].verses.length-1):'سورة '+sections[0].name;
  const bismillah='بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
  const header=`<div class="q-index"><span>${label}</span><span>الصفحة ${fmt(page)}</span><span>الجزء ${fmt(juz)}</span></div>`;
  return header+sections.map(s=>{
    const heading=s.first===1?`<h2>سورة ${s.name}</h2>${s.id!==1&&s.id!==9?'<p class="basmala">'+bismillah+'</p>':''}`:'';
    const verses=s.verses.map(v=>v.replace(/ ۝([٠-٩]+)$/u,'<span class="end-ayah"> ۝$1</span>')).join(' ');
    return `${heading}<p class="ayat">${verses}</p>`;
  }).join('');
}
function fieldNumber(){
  const v=$('#q-number').value.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15));
  return /^\d{1,3}$/.test(v)?Number(v):NaN;
}
export function quranReader({state,show,btn,toast,note,transact,flush,dayCheck,modal,read,write,open}){
  const root=$('#quran');
  let busy=false,stamp='',sequence=0,draft=null,size=read('qSize')||1;
  const q=()=>readingFor(state());
  const signature=()=>[state().day,q().rev,q().start,q().pages,q().goal,q().usual].join('/');
  const editKey=()=>signature()+'/'+(state().friend?.goalScope||'');
  let lastGoal;
  function paint(){
    const data=q(),done=data.pages>=data.goal;
    const shared=data.kahf?null:state().friend?.goalScope;
    const title=data.kahf?'سورة الكهف':'وِرد القرآن';
    $('.q-card').setAttribute('aria-label',title);
    $('.q-details h2').textContent=title;
    $('.q-details .q-link').hidden=Boolean(data.kahf);
    $('.friday-label').hidden=!data.kahf;
    if(!busy&&!modal.open&&shared&&shared===lastGoal?.shared&&lastGoal.day===state().day&&lastGoal.goal!==data.goal){
      toast('تغيّر هدفكما اليوم إلى '+fmt(data.goal)+(data.goal>=3&&data.goal<=10?' صفحات':' صفحة'));
    }
    lastGoal={shared,day:state().day,goal:data.goal};
    $('#q-total').textContent=fraction(data);
    $('#q-fill').style.width=fill(data);
    $('#q-open').innerHTML=done?icon('done')+'اكتمل الورد':data.pages||(!data.kahf&&data.start!==1)?icon('resume')+'متابعة القراءة':icon('book')+'ابدأ القراءة';
    if(!root.hidden&&signature()!==stamp)render();
  }
  async function render(){
    const data=q(),done=data.pages>=data.goal,page=pageOf(data),requestId=++sequence;
    const preserve=root.dataset.page===String(page)&&!done&&root.querySelector('.q-index');
    stamp=signature();
    if(preserve){
      root.querySelector('.q-ratio').textContent=fraction(data);
      root.querySelector('.meter i').style.width=fill(data);
      root.querySelector('.count').innerHTML=markText(data);
      return;
    }
    root.dataset.page=String(page);
    root.style.setProperty('--size',size);
    const corrections=data.pages?`<div class="corrections">${btn('qUndo','تراجع عن صفحة','undo','minor')}${btn('qReset','إعادة ورد اليوم','reload','minor')}</div>`:'';
    root.innerHTML=`<div class="reader-top">
      <button class="back" data-act="home">${icon('house')} الرئيسية</button>
      <h1 class="reading-label">${icon('book')}${data.kahf?'سورة الكهف':'ورد القرآن'}</h1>
      <div class="text-size">${done?'':'<button data-act="qSmall" aria-label="تصغير الخط">ع−</button><button data-act="qLarge" aria-label="تكبير الخط">ع+</button>'}</div>
    </div>
    <article class="reading-card">
      <div class="reading-meta"><span class="q-ratio">${fraction(data)}</span>${data.kahf?'<span>وِرد الجمعة</span>':btn('qGoal','تعديل الهدف','edit','q-link')}</div>
      <div class="meter"><i style="width:${fill(data)}"></i></div>
      ${done?`<div class="complete" role="status"><span class="seal">${icon('done')}</span>
        ${data.kahf?`<h2>أتممت سورة الكهف</h2><p>تقبّل الله منك. غدًا تتابع ختمتك من الصفحة ${fmt(pageOf(state().quran))}.</p>`:
          `<h2>اكتمل ورد القرآن اليوم</h2><p>تقبّل الله منك. موضع القراءة التالي هو الصفحة ${fmt(page)}.</p>
          ${btn('qGoal',data.goal===604?'تعديل الهدف':'زيادة هدف اليوم','edit')}`}
        ${btn('home','العودة للرئيسية','house',data.kahf?'primary':'soft')}</div>`:
        `<div class="mushaf" aria-live="polite">جارٍ تحميل الصفحة…</div>
        <div class="controls" hidden><button class="count" data-act="qAdd">${markText(data)}</button>
        ${data.kahf?'<span class="bookmark-note">موضع ختمتك محفوظ للسبت</span>':data.pages?'':btn('qStart','تغيير صفحة البداية','resume','q-link')}</div>`}
      ${corrections}
    </article>
    ${done?'':'<p class="q-credit">رواية حفص عن عاصم · <a href="./quran/source.txt" target="_blank" rel="noopener">مصدر النص والخط</a></p>'}`;
    window.scrollTo(0,0);
    if(done)return;
    try{
      const current=await getPage(page);
      if(sequence!==requestId)return;
      root.querySelector('.mushaf').innerHTML=pageHTML(data.kahf?onlyKahf(current):current);
      root.querySelector('.controls').hidden=false;
    }catch{
      if(sequence===requestId)root.querySelector('.mushaf').innerHTML='<p>تعذّر تحميل الصفحة. تحقّق من الاتصال.</p>'+btn('qRetry','إعادة المحاولة','reload');
    }
  }
  function markText(data){
    return icon('done')+'قرأت الصفحة '+fmt(pageOf(data));
  }
  function edit(start){
    draft=start?signature():editKey();
    const shared=!start&&Boolean(state().friend);
    const data=q(),value=start?data.start:data.goal;
    show('q-editor',start?'صفحة البداية':'تعديل هدف القرآن',`<div class="q-editor">
      ${shared?`<div class="shared-goal">${icon('friends')}<span>الهدف مشترك بينك وبين رفيقك. يحتفظ كل منكما بتقدّمه وموضع قراءته.</span></div>`:''}
      <label for="q-number">${start?'ابدأ من صفحة في المصحف':'عدد صفحات الورد'}</label>
      <div class="stepper"><button data-act="qMinus" aria-label="إنقاص صفحة">−</button><input inputmode="numeric" maxlength="3" id="q-number" autocomplete="off" value="${fmt(value)}"><button data-act="qPlus" aria-label="زيادة صفحة">+</button></div>
      ${start?'<p>اختر من ١ إلى ٦٠٤. سيُحفظ موضعك بعد كل صفحة تقرؤها.</p>':`
       <div class="presets">${[5,8,10,20].map(n=>btn('qPick'+n,fmt(n),'','preset')).join('')}</div>
       <div class="scopes">
        <label><input type="radio" name="scope" value="once" checked>اليوم فقط</label>
        <label><input type="radio" name="scope" value="daily">كل يوم</label>
       </div>
       <p id="q-hint"></p>${data.pages?'<p>سيُحفظ ما قرأته اليوم حتى لو قلّلت الهدف.</p>':''}`}
       ${btn(start?'qSaveStart':'qSaveGoal',start?'الانتقال للصفحة':shared?'حفظ الهدف لكما':'حفظ الهدف','done')}
    </div>`);
    const input=$('#q-number');
    input.addEventListener('focus',()=>input.select());
    input.addEventListener('keydown',e=>{
      if(e.key==='Enter'){e.preventDefault();$('.q-editor .primary').click()}
    });
    if(!start){
      const refresh=()=>{
        const daily=$('input[name="scope"]:checked').value==='daily';
        const thursday=new Date(state().day+'T12:00:00Z').getUTCDay()===4;
        $('#q-hint').textContent=thursday?(daily?'يُطبّق الهدف من اليوم. غدًا تقرأ سورة الكهف ويعود الهدف الجديد يوم السبت.':'غدًا ورد الجمعة سورة الكهف. يعود الهدف المعتاد يوم السبت.'):shared
          ?(daily?'يسري عليكما من اليوم ويستمر حتى يغيّره أحدكما.':'غدًا يعود كل منكما إلى هدفه المعتاد.')
          :daily?'يُطبّق من اليوم ويستمر حتى تغيّره.':'غدًا يعود هدفك المعتاد إلى '+fmt(data.usual)+(data.usual>=3&&data.usual<=10?' صفحات.':' صفحة.');
        document.querySelectorAll('.preset').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.act.slice(5)===fieldNumber())));
      };
      $('.q-editor').addEventListener('input',refresh);refresh();
    }
  }
  async function mutate(action,extra={},expected=signature()){
    if(busy||!dayCheck())return;
    if((action==='goal'?editKey():signature())!==expected){
      modal.close();toast(action==='goal'?'تغيّر الورد أو الارتباط. راجع الهدف قبل حفظه مجددًا.':'تغيّر الورد. راجع التقدّم وحاول مجددًا.');return;
    }
    const data=q(),day=state().day,dialog=modal.open?$('#modal-title'):null;
    busy=true;root.setAttribute('aria-busy','true');
    try{
      const result=await transact(data.kahf?'kahf':'quran',{day,rev:data.rev,action,...extra});
      if(!(data.kahf?result?.kahf:result?.quran))throw Error('network');
      if(dialog&&$('#modal-title')===dialog)modal.close();
      if(action==='goal')toast(extra.scope
        ?(extra.permanent?'تم حفظ الهدف اليومي لكما':'تم تعديل هدفكما لليوم فقط')
        :'تم حفظ '+(extra.permanent?'الهدف اليومي':'هدف اليوم فقط'));
      if(action==='undo'||action==='reset')toast('تم تحديث ورد القرآن');
    }catch(e){
      if(e.message==='changed'||e.message==='date'){
        if(dialog&&$('#modal-title')===dialog)modal.close();
        dayCheck();await flush();toast(action==='goal'?'تغيّر الورد أو الارتباط. راجع الهدف قبل حفظه مجددًا.':'تم تحديث الورد. راجع موضع القراءة.');
      }else{
        const message='تعذّر تأكيد الحفظ. تحقّق من الاتصال وأعد المحاولة.';
        if(modal.open)note(message);else toast(message);
        flush();
      }
    }finally{busy=false;root.removeAttribute('aria-busy')}
  }
  async function action(act){
    if(!dayCheck()||busy)return;
    if(q().kahf&&['qStart','qGoal','qSaveStart','qSaveGoal'].includes(act))return;
    if(act.startsWith('qPick')||act==='qMinus'||act==='qPlus'){
      const val=act.startsWith('qPick')?Number(act.slice(5)):(fieldNumber()||0)+(act==='qPlus'?1:-1);
      $('#q-number').value=fmt(Math.min(604,Math.max(1,val)));
      $('#q-number').dispatchEvent(new Event('input',{bubbles:true}));return;
    }
    switch(act){
      case 'qOpen':open();root.dataset.page='';return render();
      case 'qRetry':return render();
      case 'qGoal':case 'qStart':return edit(act==='qStart');
      case 'qSaveStart':case 'qSaveGoal':{
        const value=fieldNumber();
        if(!Number.isInteger(value)||value<1||value>604)return note('اكتب عددًا صحيحًا من ١ إلى ٦٠٤.');
        if(act==='qSaveStart')return mutate('start',{start:value},draft);
        return mutate('goal',{goal:value,scope:state().friend?.goalScope??null,permanent:$('input[name="scope"]:checked').value==='daily'},draft);
      }
      case 'qAdd':return mutate('add',{page:pageOf(q())});
      case 'qUndo':return mutate('undo');
      case 'qReset':
        draft=signature();
        if(q().kahf)return show('q-reset','إعادة سورة الكهف؟','<p>ستعود إلى أول آية من سورة الكهف. يبقى موضع ختمتك وسجلّ الأيام السابقة محفوظين.</p>'+btn('qConfirm','إعادة السورة','reload')+btn('close','إلغاء','','soft'));
        return show('q-reset','إعادة ورد القرآن؟',`<p>سيعود عدّاد القرآن إلى صفر، وتبدأ مجددًا من صفحة ${fmt(q().start)}. تظل الأذكار والأيام السابقة محفوظة.</p>${btn('qConfirm','إعادة ورد اليوم','reload')}${btn('close','إلغاء','','soft')}`);
      case 'qConfirm':return mutate('reset',{},draft);
      case 'qSmall':case 'qLarge':
        size=Math.min(1.6,Math.max(.85,size+(act==='qSmall'?-.15:.15)));
        write('qSize',size);root.style.setProperty('--size',size);return;
    }
  }
  return {paint,action};
}
