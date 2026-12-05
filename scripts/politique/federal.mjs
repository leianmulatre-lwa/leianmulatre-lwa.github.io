// Reduce the public Congress Legislators datasets at release time so Studio
// never needs to send profile details to a third-party lookup service.
import {writeFile} from 'node:fs/promises';
export function roster(congress,executive,now=new Date()){
 const day=now.toISOString().slice(0,10);
 const current=person=>person.terms.findLast(t=>t.start<=day&&day<t.end);
 const rows=[];
 for(const person of [...executive,...congress]){
  const t=current(person);
  if(!t||!['prez','viceprez','sen','rep'].includes(t.type))continue;
  const name=person.name.official_full||[person.name.first,person.name.middle,person.name.last].filter(Boolean).join(' ');
  const row={office:t.type,name,end:t.end,party:String(t.party||'')};
  const wiki=String(person.id?.wikidata||'');if(/^Q[1-9]\d*$/.test(wiki))row.wikidata=wiki;
  if(!row.wikidata&&t.type==='prez'&&person.name.last==='Trump')row.wikidata='Q22686';
  if(!row.wikidata&&t.type==='viceprez'&&person.name.last==='Vance')row.wikidata='Q28935729';
  if(t.state){row.state=t.state;row.id=person.id.bioguide}
  if(t.type==='rep')row.district=t.district;
  rows.push(row);
 }
 const count=key=>rows.filter(r=>r.office===key).length;
 if(count('prez')!==1||count('viceprez')>1||count('sen')<90||count('rep')<400)throw Error('Incomplete federal roster');
 return {asOf:day,rows};
}
export async function refresh(file){
 const [congress,executive]=await Promise.all(['legislators-current','executive'].map(async name=>{
  const res=await fetch('https://unitedstates.github.io/congress-legislators/'+name+'.json',{signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Roster HTTP '+res.status);
  return res.json();
 }));
 await writeFile(file,JSON.stringify(roster(congress,executive))+'\n');
}
