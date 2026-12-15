import {env} from "cloudflare:workers";
import {today,total} from "../adhkar.js";


type Row = {id: string, partner: string|null, name:string, day:string, morning:number, evening:number, expires:number|null};
const github = "https://amr-elzoghby.github.io";
const valid = (value:unknown):value is string => typeof value==="string" && /^[a-f0-9]{64}$/.test(value);
async function digest(s:string) {
  const h = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));
  return Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,'0')).join('');
}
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
  const {op, invitation, name, day, morning, evening}=data;
  const id=await digest('reader/'+data.key);
  const now=Date.now(), date=today();
  if(!["read","sync","name","invite","cancel","join","unlink"].includes(op))return fail("invalid");
  if(op==="sync" && (day!==date || ![morning,evening].every(x=>Number.isInteger(x)&&x>=0&&x<=total)))return respond({error:"date",day:date},409);
  if((op==="invite"||op==="join")&&!valid(invitation))return fail("invalid");
  if((op==="name"||op==="join")&&(typeof name!=="string"||name.length>28||/[<>\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(name)))return fail("invalid");
  if(op!=="read")await db.prepare("INSERT OR IGNORE INTO readers (id) VALUES (?)").bind(id).run();
  if(op==="sync") {
    // A late, repeated, or offline request cannot lower the saved number.
    await db.prepare(`UPDATE readers SET
      morning=CASE WHEN day=?1 THEN MAX(morning,?2) ELSE ?2 END,
      evening=CASE WHEN day=?1 THEN MAX(evening,?3) ELSE ?3 END, day=?1
      WHERE id=?4 AND day<=?1`).bind(date,morning,evening,id).run();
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
      invitation=NULL,expires=NULL,name=CASE WHEN id=?1 THEN ?4 ELSE name END
      WHERE id IN (SELECT host FROM link UNION ALL SELECT guest FROM link)
      RETURNING id`).bind(id,key,now,name.trim()).all();
    if(result.results.length!==2)return fail("used",409);
  } else if(op==="unlink") {
    await db.prepare("UPDATE readers SET partner=NULL,invitation=NULL,expires=NULL WHERE id=?1 OR partner=?1").bind(id).run();
  }
  const me=await db.prepare("SELECT name,day,morning,evening,partner,expires FROM readers WHERE id=?").bind(id).first<Row>();
  if(!me)return fail("missing",404);
  const friend=me.partner?await db.prepare("SELECT name,day,morning,evening FROM readers WHERE id=? AND partner=?").bind(me.partner,id).first<Row>():null;
  const phase=(v:number)=>friend?.day!==date||!v?"waiting":v===total?"done":"reading";
  return respond({
    day:date,name:me.name,expires:me.expires&&me.expires>now?me.expires:null,
    morning:me.day===date?me.morning:0,evening:me.day===date?me.evening:0,
    previous:me.day&&me.day<date?{day:me.day,morning:me.morning,evening:me.evening}:null,
    friend:friend?{name:friend.name,morning:phase(friend.morning),evening:phase(friend.evening)}:null
  });
}

export default {
 async fetch(req:Request) {
   if(new URL(req.url).pathname!=='/api/wird')return new Response(null,{status:404});
   if(req.method==='OPTIONS')return OPTIONS(req);
   if(req.method==='POST')return POST(req);
   return new Response(null,{status:405});
 }
};
