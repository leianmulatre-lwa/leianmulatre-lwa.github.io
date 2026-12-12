// Server-side state machine prototype. NOT a deployed endpoint.
// Actor identity, adult verification, moderation status, clock and IDs MUST
// come from trusted server adapters, never request JSON. Persist block/report
// state and pair transitions atomically before connecting any real clients.
export const INTERESTS = Object.freeze(['random','music','fashion','gaming','art','politics']);
export function createMatchmaker({now=()=>Date.now(), makeId=()=>crypto.randomUUID(), offerMs=30000, queueMs=120000}={}) {
  const queue=new Map(), pairs=new Map(), byUser=new Map(), blocks=new Map();
  const eligible=a=>!!(a && typeof a.uid==='string' && a.uid && a.adultVerified===true &&
    a.boothOptIn===true && a.moderationCleared===true);
  const blocked=(a,b)=>blocks.get(a)?.has(b)||blocks.get(b)?.has(a);
  function release(p){pairs.delete(p.id);for(const uid of p.users)byUser.delete(uid);}
  function expire(){const t=now();for(const [uid,q] of queue)if(q.until<=t)queue.delete(uid);
    for(const p of pairs.values())if(p.state==='offered'&&p.until<=t)release(p);}
  function requireActor(actor){if(!eligible(actor))throw Error('not_eligible');return actor.uid;}
  function requirePair(uid,id){const p=pairs.get(id);if(!p||!p.users.includes(uid)||byUser.get(uid)!==id)throw Error('not_your_match');return p;}
  function view(uid,p){return {matchId:p.id,state:p.state,accepted:p.accepted.has(uid),peerAccepted:p.accepted.has(p.users.find(x=>x!==uid)),expiresAt:p.state==='offered'?p.until:null};}
  function leave(uid){queue.delete(uid);const p=pairs.get(byUser.get(uid));if(p)release(p);}
  return {
    join(actor,interest='random'){
      expire();const uid=requireActor(actor);if(!INTERESTS.includes(interest))throw Error('invalid_interest');
      if(byUser.has(uid))throw Error('already_matched');
      if(queue.has(uid))return {state:'waiting'};
      for(const [other,q] of queue){
        if(uid===other||blocked(uid,other)||!(interest===q.interest||interest==='random'||q.interest==='random'))continue;
        queue.delete(other);const p={id:makeId(),users:[other,uid],accepted:new Set(),state:'offered',until:now()+offerMs};
        pairs.set(p.id,p);byUser.set(uid,p.id);byUser.set(other,p.id);return view(uid,p);
      }
      queue.set(uid,{interest,until:now()+queueMs});return {state:'waiting'};
    },
    status(actor){
      expire();const uid=requireActor(actor),p=pairs.get(byUser.get(uid));
      return p?view(uid,p):{state:queue.has(uid)?'waiting':'idle'};
    },
    accept(actor,id){
      expire();const uid=requireActor(actor),p=requirePair(uid,id);
      if(p.state==='offered'){p.accepted.add(uid);if(p.accepted.size===2)p.state='consented';}
      return view(uid,p);
    },
    // Neither this method nor status issues media credentials. The production
    // adapter must re-check both participants, sanctions, and consent first.
    canSignal(actor,id){
      expire();const uid=requireActor(actor),p=requirePair(uid,id);
      return p.state==='consented'&&p.accepted.size===2&&!blocked(...p.users);
    },
    leave(actor){if(!actor?.uid)throw Error('not_authenticated');leave(actor.uid);return {state:'idle'};},
    block(actor,id){
      expire();if(!actor?.uid)throw Error('not_authenticated');const uid=actor.uid,p=requirePair(uid,id),other=p.users.find(x=>x!==uid);
      if(!blocks.has(uid))blocks.set(uid,new Set());blocks.get(uid).add(other);release(p);
      return {state:'idle'};
    },
    // Use only for a verified server-side moderation/eligibility revocation.
    revoke(uid){leave(uid);}
  };
}
