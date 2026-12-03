// No session logs, peer signaling, account portraits, IP fields or media storage.
const origins=['https://biglwa.com','https://www.biglwa.com'];
const deny=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
export function ageAt(dob,now=new Date()){
 if(typeof dob!=='string'||!/^\d{4}-\d\d-\d\d$/.test(dob))deny('Enter a complete birth date.');
 const date=new Date(dob+'T00:00:00Z'),today=now.toISOString().slice(0,10);
 if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==dob||dob>today||dob<'1900-01-01')deny('Check the birth date.');
 return now.getUTCFullYear()-date.getUTCFullYear()-Number(today.slice(5)<dob.slice(5));
}
export function nextEdit(row,dob,now=new Date()){
 const age=ageAt(dob,now);
 if(!row)return 'initial';
 if(row.dob===dob)return 'same';
 if(row.pending)deny('An admin is already reviewing a change.',409);
 if(row.changes>=3||(ageAt(row.dob,now)<18&&age>=18))return 'request';
 return 'edit';
}
async function identity(request,admin){
 const auth=request.headers.get('Authorization')||'';
 if(!auth.startsWith('Bearer '))deny('Sign in first.',401);
 const res=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:auth.slice(7)})});
 if(!res.ok)deny('Sign in again.',401);
 const user=(await res.json()).users?.[0];
 if(!user?.localId||user.disabled||!user.emailVerified)deny('Verify your account email first.',403);
 if(admin){
  const doc=await fetch('https://firestore.googleapis.com/v1/projects/biglwa/databases/(default)/documents/moderationAdmins/'+encodeURIComponent(user.localId),{headers:{Authorization:auth}});
  if(!doc.ok||(await doc.json()).fields?.active?.booleanValue!==true)deny('Administrator access required.',403);
 }
 return user.localId;
}
export async function processAge(db,uid,path,body){
 const read=()=>db.prepare('SELECT * FROM ages WHERE uid=?').bind(uid).first();
 if(path==='/reviews')return {items:(await db.prepare('SELECT uid,dob,pending,revision FROM ages WHERE pending IS NOT NULL LIMIT 50').all()).results};
 if(path==='/decision'){
  if(!['approve','reject'].includes(body.action)||body.uid===uid)deny('Choose a valid review.');
  const result=await db.prepare('UPDATE ages SET dob=CASE WHEN ? THEN pending ELSE dob END, pending=NULL, revision=revision+1 WHERE uid=? AND revision=? AND pending IS NOT NULL').bind(Number(body.action==='approve'),body.uid,body.revision).run();
  if(!result.meta.changes)deny('Review already handled.',409);
  return {ok:true};
 }
 let row=await read();
 if(path==='/save'){
  if(body.revision!==(row?.revision||0))deny('Date changed elsewhere. Reload to continue.',409);
  const mode=nextEdit(row,body.dob);
  const sql={initial:'INSERT OR IGNORE INTO ages(dob,uid) VALUES (?,?)',edit:'UPDATE ages SET dob=?,changes=changes+1,revision=revision+1 WHERE uid=? AND revision=? AND changes<3 AND pending IS NULL',request:'UPDATE ages SET pending=?,revision=revision+1 WHERE uid=? AND revision=? AND pending IS NULL'};
  if(sql[mode]){
   const result=await db.prepare(sql[mode]).bind(body.dob,uid,...(row?[row.revision]:[])).run();
   if(!result.meta.changes)deny('Date changed elsewhere. Reload to continue.',409);
   row=await read();
  }
 }
 return {dob:row?.dob||'',changes:row?.changes||0,revision:row?.revision||0,pending:!!row?.pending,adult:!!row&&ageAt(row.dob)>=18,verified:false,matching:false};
}
export default {async fetch(request,env){
 const origin=request.headers.get('Origin'),path=new URL(request.url).pathname;
 if(!origins.includes(origin))return new Response(null,{status:403});
 const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'private, no-store','Access-Control-Allow-Headers':'Authorization,Content-Type','Access-Control-Allow-Methods':'POST,OPTIONS'};
 const reply=(value,status=200)=>Response.json(value,{headers,status});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST'||!['/age','/save','/reviews','/decision'].includes(path))return reply({error:'Unavailable'},404);
 try{
  if(Number(request.headers.get('content-length'))>1500)deny('Invalid request.');
  const uid=await identity(request,['/reviews','/decision'].includes(path));
  const body=await request.json();
  return reply(await processAge(env.DB,uid,path,body));
 }catch(e){return reply({error:e.status?e.message:'Could not access age settings. Try again.'},e.status||503)}
}};
