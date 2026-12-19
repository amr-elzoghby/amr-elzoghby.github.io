import {schedule,counterDay} from "../schedule.js";
import {isKahfDay,firstPage,kahfPages,kahfReading} from "../friday.js";
import {env} from "cloudflare:workers";
import {totals,original,shift,phase,earned} from "../adhkar.js";


type Counts={amRev:number;pmRev:number;morning:number; evening:number; tahlil:number; istighfar:number; completed:number};
type Row = {id:string; partner:string|null; name:string; day:string; morning:number; evening:number; expires:number|null; since:string|null; paired:string|null};
type Entry=Counts & {reader:string;date:string};
type FridayRow={reader:string;date:string;pages:number;rev:number};
type QuranRow={reader:string;date:string;start:number;pages:number;goal:number;usual:number;rev:number};
function forDate(previous:QuranRow|undefined,date:string) {
  if(previous?.date===date) {
    const {start,pages,goal,usual,rev}=previous;
    return {start,pages,goal,usual,rev};
  }
  const usual=previous?.usual??5;
  return {start:previous?(previous.start-1+previous.pages)%604+1:1,pages:0,goal:usual,usual,rev:0};
}
const qPhase=(q?:{pages:number;goal:number})=>!q?.pages?'waiting':q.pages>=q.goal?'done':'reading';
const pageNumber=(v:number)=>Number.isInteger(v)&&v>=1&&v<=604;
const empty=():Counts=>({amRev:0,pmRev:0,morning:0,evening:0,tahlil:0,istighfar:0,completed:0});
const flags=(am:number,pm:number)=>(am===original?1:0)|(pm===original?2:0);
function validDate(s:unknown): s is string {
  return typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && shift(s,0)===s;
}
function record(reader:Row, rows:Map<string,Entry>, day:string) {
  const c=rows.get(reader.id+day)||empty();
  // The old app kept one day per reader. Treat it as a read-only snapshot.
  if(reader.day===day){
    if(!c.amRev)c.morning=Math.max(c.morning,reader.morning);
    if(!c.pmRev)c.evening=Math.max(c.evening,reader.evening);
    c.completed|=flags(c.amRev?0:reader.morning,c.pmRev?0:reader.evening);
  }
  c.completed=earned(c);
  return c;
}
function statuses(c:Counts) {
  return {morning:phase(c,'morning'),evening:phase(c,'evening')};
}
const github = "https://amr-elzoghby.github.io";
const valid = (value:unknown):value is string => typeof value==="string" && /^[a-f0-9]{64}$/.test(value);
async function digest(s:string) {
  const h = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));
  return Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,'0')).join('');
}
// A non-credential marker lets a goal editor detect a changed pairing.
const goalScope=(id:string,partner:string)=>partner?digest('goal/'+id+'/'+partner):null;
const linkedReader=`SELECT b.id FROM readers a JOIN readers b ON b.id=a.partner AND b.partner=a.id WHERE a.id=?1`;
// Check the editor's revision and the reciprocal link in the same statement as
// both writes. Use each reader's own latest row, even across skipped days.
const saveGoal=`WITH eligible AS MATERIALIZED (
    SELECT ?1 AS reader
    WHERE COALESCE((SELECT rev FROM quran_days WHERE reader=?1 AND date=?2),0)=?3
      AND COALESCE((${linkedReader}),'')=?6
  ), targets(reader) AS (
    SELECT reader FROM eligible UNION ALL SELECT ?6 FROM eligible WHERE ?6<>''
  ), snapshot AS MATERIALIZED (
    SELECT t.reader,q.date,q.start,q.pages,q.usual,q.rev FROM targets t
    LEFT JOIN quran_days q ON q.reader=t.reader AND q.date=(
      SELECT MAX(d.date) FROM quran_days d WHERE d.reader=t.reader AND d.date<=?2
    )
  )
  INSERT INTO quran_days (reader,date,start,pages,goal,usual,rev)
    SELECT reader,?2,
      CASE WHEN date=?2 THEN start ELSE COALESCE(1+(start-1+pages)%604,1) END,
      CASE WHEN date=?2 THEN pages ELSE 0 END,?4,
      CASE WHEN ?5=1 THEN ?4 ELSE COALESCE(usual,5) END,
      CASE WHEN date=?2 THEN rev+1 ELSE 1 END
    FROM snapshot WHERE true
    ON CONFLICT(reader,date) DO UPDATE SET goal=excluded.goal,usual=excluded.usual,rev=excluded.rev`;

function headers(req:Request) {
  const origin=req.headers.get("Origin");
  return {
    "Access-Control-Allow-Origin": origin===github ? github : new URL(req.url).origin,
    "Access-Control-Allow-Methods":"POST, OPTIONS",
    "Access-Control-Allow-Headers":"Content-Type",
    "Cache-Control":"private, no-store", "Vary":"Origin","X-Content-Type-Options":"nosniff"
  };
}
function OPTIONS(req:Request) {return new Response(null,{status:204,headers:headers(req)})}
async function POST(req:Request) {
  const respond=(data:object,status=200)=>Response.json(data,{status,headers:headers(req)});
  const fail=(error:string,status=400)=>respond({error},status);
  const db=env.DB;
  if(!db) return fail("unavailable",503);
  const body=await req.text();
  if(body.length>1200) return fail("invalid");
  let data;
  try {data=JSON.parse(body)} catch {return fail("invalid")}
  if(!valid(data?.key))return fail("invalid");
  const {op, invitation, name, day, morning, evening, istighfar=0, tahlil=0, amRev=0, pmRev=0}=data;
  const modern=data.version===2;
  const archive=modern && data.history===true;
  const id=await digest('reader/'+data.key);
  const now=Date.now(), clock=schedule(new Date(now)),date=clock.day;
  const timed=modern&&data.schedule===1;
  const azDay=timed?clock.azDay:date,pmDay=timed?clock.pmDay:date;
  if(!["read","sync","name","invite","cancel","join","unlink","rewind","quran","kahf"].includes(op))return fail("invalid");
  if(op==="sync"){
    const cap=modern?totals:{morning:original,evening:original,istighfar:0,tahlil:0};
    const ok=(n:number,max:number)=>Number.isInteger(n)&&n>=0&&n<=max;
    // New clients flush one dated session at a time. An offline session may
    // arrive later but cannot post taps to a session that is still in the future.
    if(timed&&data.period!==undefined){
      if(data.period!=="morning"&&data.period!=="evening")return fail("invalid");
      if(day>counterDay(clock,data.period))return respond({error:"date",day:date},409);
      if(data.period==="morning" ? evening!==0 : morning!==0||istighfar!==0||tahlil!==0)return fail("invalid");
    }
    if(!ok(amRev,2147483647)||!ok(pmRev,2147483647)||!validDate(day)||day>date||day<shift(azDay,modern?-29:0)||!ok(morning,cap.morning)||!ok(evening,cap.evening)||!ok(istighfar,cap.istighfar)||!ok(tahlil,cap.tahlil))
      return respond({error:"date",day:date},409);
  }
  if((op==="invite"||op==="join")&&!valid(invitation))return fail("invalid");
  if((op==="name"||op==="join")&&(typeof name!=="string"||name.length>28||/[<>\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(name)))return fail("invalid");
  // Friday has its own progress. Never advance the regular bookmark or
  // change a pair's usual target when recording or undoing a page of Al-Kahf.
  if(op==="kahf"){
    if(!modern||day!==date||!isKahfDay(date))return fail("date",409);
    const {action,rev,page}=data;
    if(!Number.isSafeInteger(rev)||rev<0||rev>=2147483647)return fail("invalid");
    const entry=await db.prepare("SELECT pages,rev FROM kahf_days WHERE reader=? AND date=?")
      .bind(id,date).first<FridayRow>();
    if(rev!==(entry?.rev??0))return fail("changed",409);
    let pages=entry?.pages??0;
    if(action==="add"&&pages<kahfPages&&page===firstPage+pages)pages++;
    else if(action==="undo"&&pages>0)pages--;
    else if(action==="reset"&&pages>0)pages=0;
    else return fail("invalid");
    const result=await db.prepare(`INSERT INTO kahf_days (reader,date,pages,rev) VALUES (?,?,?,?)
      ON CONFLICT(reader,date) DO UPDATE SET pages=excluded.pages,rev=excluded.rev
      WHERE kahf_days.rev=excluded.rev-1`).bind(id,date,pages,rev+1).run();
    if(result.meta.changes!==1)return fail("changed",409);
  }
  if(op==="quran") {
    if(isKahfDay(date))return fail("changed",409);
    if(!modern || day!==date)return fail("date",409);
    const {action,rev,goal,permanent,start}=data;
    if(!Number.isSafeInteger(rev)||rev<0)return fail("invalid");
    if(action==="goal"){
      if(!pageNumber(goal)||typeof permanent!=="boolean")return fail("invalid");
      const partner=(await db.prepare(linkedReader).bind(id).first<{id:string}>())?.id??'';
      if('scope' in data && data.scope!==await goalScope(id,partner))return fail("changed",409);
      const result=await db.prepare(saveGoal).bind(id,date,rev,goal,Number(permanent),partner).run();
      if(result.meta.changes!==(partner?2:1))return fail("changed",409);
    }else{
      const prev=await db.prepare("SELECT * FROM quran_days WHERE reader=? AND date<=? ORDER BY date DESC LIMIT 1")
        .bind(id,date).first<QuranRow>();
      const q=forDate(prev??undefined,date);
      if(q.rev!==rev)return fail("changed",409);
      if(action==="start" && pageNumber(start) && q.pages===0)q.start=start;
      else if(action==="add" && q.pages<q.goal && data.page===(q.start-1+q.pages)%604+1)q.pages++;
      else if(action==="undo" && q.pages>0)q.pages--;
      else if(action==="reset" && q.pages>0)q.pages=0;
      else return fail(action==="add"?"changed":"invalid",action==="add"?409:400);
      // A stale tab must not register the same page twice or replace a newer goal.
      const result=await db.prepare(`INSERT INTO quran_days (reader,date,start,pages,goal,usual,rev)
        VALUES (?,?,?,?,?,?,?) ON CONFLICT(reader,date) DO UPDATE SET
        start=excluded.start,pages=excluded.pages,goal=excluded.goal,usual=excluded.usual,rev=excluded.rev
        WHERE quran_days.rev=excluded.rev-1`).bind(id,date,q.start,q.pages,q.goal,q.usual,q.rev+1).run();
      if(result.meta.changes!==1)return fail("changed",409);
    }
  }
  if(op==="rewind"){
    const {period,to,from,rev}=data;
    if(!modern || (timed?(period!==clock.period||day!==counterDay(clock,period)):day!==date) || (period!=="morning"&&period!=="evening")
       || ![to,from,rev].every(n=>Number.isSafeInteger(n)&&n>=0) || to>=from)return fail("invalid");
    // Compare-and-set prevents an old tab from undoing a newer correction.
    const sql=period==="morning"
      ? "UPDATE daily SET morning=?,am_rev=am_rev+1,completed=completed & 2 WHERE reader=? AND date=? AND am_rev=? AND morning=?"
      : "UPDATE daily SET evening=?,pm_rev=pm_rev+1,completed=completed & 1 WHERE reader=? AND date=? AND pm_rev=? AND evening=?";
    const result=await db.prepare(sql).bind(to,id,day,rev,from).run();
    if(result.meta.changes!==1)return fail("changed",409);
  }
  if(op!=="read"&&op!=="rewind")await db.prepare("INSERT OR IGNORE INTO readers (id,since) VALUES (?,?)").bind(id,op==='sync'?day:date).run();
  if(op==="sync") {
    const legacy=modern?((Number(data.legacy)||0) & ((morning>=original?1:0)|(evening>=original?2:0))):flags(morning,evening);
    const completed=earned({morning,evening,completed:legacy});
    // Each date is independent. Delayed offline writes cannot lower a count.
    await db.prepare(`INSERT INTO daily (reader,date,morning,evening,tahlil,istighfar,completed)
      VALUES (?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(reader,date) DO UPDATE SET
      morning=CASE WHEN am_rev=?8 THEN MAX(morning,excluded.morning) ELSE morning END,
      evening=CASE WHEN pm_rev=?9 THEN MAX(evening,excluded.evening) ELSE evening END,
      tahlil=MAX(tahlil,excluded.tahlil),istighfar=MAX(istighfar,excluded.istighfar),
      completed=completed | (excluded.completed & (CASE WHEN am_rev=?8 THEN 1 ELSE 0 END))
        | (excluded.completed & (CASE WHEN pm_rev=?9 THEN 2 ELSE 0 END))`)
      .bind(id,day,morning,evening,tahlil,istighfar,completed,amRev,pmRev).run();
  } else if(op==="name") {
    await db.prepare("UPDATE readers SET name=? WHERE id=?").bind(name.trim(),id).run();
  } else if(op==="invite") {
    const key=await digest("invite/"+invitation);
    const result=await db.prepare("UPDATE readers SET invitation=?,expires=? WHERE id=? AND partner IS NULL")
      .bind(key,now+86400000,id).run();
    if(!result.meta.changes)return fail("paired",409);
  } else if(op==="cancel") {
    await db.prepare("UPDATE readers SET invitation=NULL,expires=NULL WHERE id=?").bind(id).run();
  } else if(op==="join") {
    // Materialize both eligible readers before changing either row. One atomic
    // statement consumes the invitation and prevents a third reader joining.
    const key=await digest('invite/'+invitation);
    const result=await db.prepare(`WITH link AS MATERIALIZED (
      SELECT a.id AS host,b.id AS guest FROM readers a JOIN readers b ON b.id=?1
      WHERE a.invitation=?2 AND a.expires>?3 AND a.partner IS NULL AND b.partner IS NULL AND a.id<>b.id
    ) UPDATE readers SET partner=CASE WHEN id=?1 THEN (SELECT host FROM link) ELSE ?1 END,
      paired=?5,invitation=NULL,expires=NULL,name=CASE WHEN id=?1 THEN ?4 ELSE name END
      WHERE id IN (SELECT host FROM link UNION ALL SELECT guest FROM link)
      RETURNING id`).bind(id,key,now,name.trim(),date).all();
    if(result.results.length!==2)return fail("used",409);
  } else if(op==="unlink") {
    await db.prepare("UPDATE readers SET partner=NULL,paired=NULL,invitation=NULL,expires=NULL WHERE id=?1 OR partner=?1").bind(id).run();
  }
  const query="SELECT id,name,day,morning,evening,partner,expires,since,paired FROM readers WHERE id=?1 OR partner=?1";
  let people=(await db.prepare(query).bind(id).all<Row>()).results;
  let me=people.find(x=>x.id===id);
  if(!me)return fail('missing',404);
  if(people.some(x=>!x.since||(x.partner&&!x.paired))||(op==='sync'&&me.since&&me.since>day)){
    await db.prepare(`UPDATE readers SET since=CASE WHEN id=?1 THEN MIN(COALESCE(since,?2),?3) ELSE COALESCE(since,?2) END,
      paired=CASE WHEN partner IS NOT NULL THEN COALESCE(paired,?2) ELSE NULL END
      WHERE id=?1 OR partner=?1`).bind(id,date,op==='sync'?day:date).run();
    people=(await db.prepare(query).bind(id).all<Row>()).results;
    me=people.find(x=>x.id===id);
    if(!me)return fail('missing',404);
  }
  const owner=me, friend=people.find(x=>x.id===owner.partner&&x.partner===id);
  const first=archive?shift(date,-29):date;
  const firstAdhkar=archive?shift(azDay,-29):pmDay;
  const paired=friend?[owner.paired||date,friend.paired||date].sort()[1]:date;
  const rows=await db.prepare(`SELECT reader,date,morning,evening,tahlil,istighfar,completed,am_rev AS amRev,pm_rev AS pmRev FROM daily
    WHERE date BETWEEN ?1 AND ?2 AND (reader=?3 OR (reader=?4 AND date>=?5))`)
    .bind(firstAdhkar,date,id,friend?.id||'',paired).all<Entry>();
  const records=new Map(rows.results.map(r=>[r.reader+r.date,r]));
  const current=record(owner,records,azDay);
  const pm=pmDay===azDay?current:record(owner,records,pmDay);
  const activeCounts={...current,evening:pm.evening,pmRev:pm.pmRev,completed:(current.completed&1)|(pm.completed&2)};
  // Read the most recent earlier entry too, even after a long break.
  const list=(await db.prepare(`SELECT * FROM quran_days WHERE reader=?1 AND
      date BETWEEN COALESCE((SELECT MAX(date) FROM quran_days WHERE reader=?1 AND date<?2),?2) AND ?3
      ORDER BY date DESC`).bind(id,first,date).all<QuranRow>()).results;
  const quran=forDate(list[0],date);
  const partnerDays=friend?(await db.prepare(`SELECT date,pages,goal FROM quran_days WHERE reader=? AND date BETWEEN ? AND ?`)
    .bind(friend.id,paired>first?paired:first,date).all<QuranRow>()).results:[];
  const fridays=archive||isKahfDay(date)?(await db.prepare(`SELECT reader,date,pages,rev FROM kahf_days
    WHERE date BETWEEN ?1 AND ?2 AND (reader=?3 OR (reader=?4 AND date>=?5))`)
    .bind(first,date,id,friend?.id||'',paired).all<FridayRow>()).results:[];
  const friday=(reader:string,d:string)=>fridays.find(r=>r.reader===reader && r.date===d);
  const kahf=isKahfDay(date)?kahfReading(friday(id,date),quran.pages):undefined;
  const partnerQ=(d:string)=>qPhase(isKahfDay(d)?kahfReading(friday(friend?.id||'',d)):partnerDays.find(r=>r.date===d));
  const active=friend?{name:friend.name,goalScope:await goalScope(id,friend.id),quran:partnerQ(date),morning:azDay>=paired?phase(record(friend,records,azDay),'morning'):'waiting',
    evening:pmDay>=paired?phase(record(friend,records,pmDay),'evening'):'waiting'}:null;
  const shared={day:date,name:owner.name,expires:owner.expires&&owner.expires>now?owner.expires:null,friend:active};
  if(!modern){
    const short=(p:'morning'|'evening')=>phase(current,p)==='done'?original:Math.min(original-1,current[p]);
    return respond({...shared,morning:short("morning"),evening:short("evening"),previous:null});
  }
  // Never expose raw counters, identifiers or dates that precede the pairing.
  const history=archive?Array.from({length:azDay===date?30:31},(_,i)=>{
    const d=shift(date,-i);
    const known=d>=(owner.since||date)||owner.day===d||records.has(id+d);
    const earlier=list.find(row=>row.date<=d);
    const {pages,goal}=forDate(earlier,d);
    const reading=isKahfDay(d)
      ? (known||friday(id,d)?kahfReading(friday(id,d),pages):null)
      : (earlier||i===0?{pages,goal}:null);
    return {date:d,quran:reading,me:known?statuses(record(owner,records,d)):null,
      friend:friend&&d>=paired?{...statuses(record(friend,records,d)),quran:partnerQ(d)}:null};
  }):undefined;
  return respond({...shared,quran,kahf,azDay,pmDay,period:clock.period,
    morning:activeCounts.morning,evening:activeCounts.evening,tahlil:activeCounts.tahlil,
    istighfar:activeCounts.istighfar,amRev:activeCounts.amRev,pmRev:activeCounts.pmRev,completed:activeCounts.completed,history});
}

export default {
  async fetch(req: Request) {
    if (new URL(req.url).pathname !== '/api/wird') return new Response(null,{status:404});
    if (req.method === 'OPTIONS') return OPTIONS(req);
    if (req.method === 'POST') return POST(req);
    return new Response(null, {status:405});
  }
};
