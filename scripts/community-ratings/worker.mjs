const origins=['https://biglwa.com','https://www.biglwa.com'];
const deny=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
async function identity(request){
 const auth=request.headers.get('Authorization')||'';
 if(!auth.startsWith('Bearer '))deny('Sign in first.',401);
 const res=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=AIzaSyAPUT8_pLNxdh5tbGpAmXBJiID3jVcA9DY',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:auth.slice(7)})});
 if(!res.ok)deny('Sign in again.',401);
 const user=(await res.json()).users?.[0];
 if(!user?.localId||user.disabled||!user.emailVerified)deny('Verify your account email first.',403);
 return user.localId;
}
export default {
 async fetch(request,env){
  const origin=request.headers.get('origin');
  if(origin&&!origins.includes(origin))return new Response(null,{status:403});
  const headers={'Access-Control-Allow-Origin':origin||origins[0],'Access-Control-Allow-Methods':'GET, PUT, DELETE, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Cache-Control':'no-store','Vary':'Origin'};
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  const reply=(data,status=200)=>Response.json(data,{headers,status});
  try{
   const community=new URL(request.url).pathname.match(/^\/r\/([a-z0-9_]{1,21})$/i)?.[1].toLowerCase();
   if(!community)deny('Invalid community.');
   if(!['GET','PUT','DELETE'].includes(request.method))deny('Unsupported method.',405);
   const uid=request.method==='GET'&&!request.headers.has('Authorization')?'':await identity(request);
   const db=env.DB,ops=[];
   if(request.method==='PUT'){
    const {score}=await request.json().catch(()=>({}));
    if(!Number.isInteger(score)||score<1||score>5)deny('Choose 1 to 5.');
    ops.push(db.prepare('INSERT INTO ratings VALUES(?,?,?) ON CONFLICT(community,member) DO UPDATE SET score=excluded.score').bind(community,uid,score));
   }
   if(request.method==='DELETE')ops.push(db.prepare('DELETE FROM ratings WHERE community=? AND member=?').bind(community,uid));
   ops.push(db.prepare('SELECT count(*) AS votes, round(avg(score),1) AS average, max(CASE WHEN member=? THEN score END) AS mine FROM ratings WHERE community=?').bind(uid,community));
   return reply((await db.batch(ops)).at(-1).results[0]);
  }catch(e){return reply({error:e.status?e.message:'Ratings unavailable. Try again.'},e.status||503)}
 }
};
