import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import service,{ageAt,processAge} from './service.mjs';
const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('age.sql',import.meta.url),'utf8'));
const db={prepare(s){const stmt=sql.prepare(s);let args=[];return {bind(...a){args=a;return this},first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)}),all:()=>({results:stmt.all(...args)})}}};
const save=(dob,revision,uid='one')=>processAge(db,uid,'/save',{dob,revision});
test('birthday boundary and invalid dates',()=>{
 const now=new Date('2026-12-03T00:00Z');
 assert.equal(ageAt('2008-12-03',now),18);assert.equal(ageAt('2008-12-04',now),17);
 for(const date of ['2025-02-29','2022-01-32','2099-01-01',''])assert.throws(()=>ageAt(date,now));
});
test('initial, unchanged, three real edits, stale clients, admin queue and reload',async()=>{
 assert.equal((await save('1990-01-01',0)).changes,0);
 assert.equal((await save('1990-01-01',1)).changes,0);
 for(let i=1;i<=3;i++)assert.equal((await save('199'+i+'-01-01',i)).changes,i);
 await assert.rejects(save('1994-01-01',3));
 const state=await save('1994-01-01',4);
 assert(state.pending&&!state.matching&&!state.verified);assert.equal(state.dob,'1993-01-01');
 const {items}=await processAge(db,'admin','/reviews',{});
 const review={...items[0],action:'approve'};
 await assert.rejects(processAge(db,'one','/decision',review));
 await processAge(db,'admin','/decision',review);
 await assert.rejects(processAge(db,'admin','/decision',review));
 const latest=await processAge(db,'one','/age',{});
 assert.equal(latest.dob,'1994-01-01');assert.equal(latest.changes,3);assert.equal(latest.pending,false);
 assert.equal((await save('1995-01-01',6)).pending,true);
});
test('minor cannot self-promote',async()=>{
 await save('2020-01-01',0,'two');const status=await save('1990-01-01',1,'two');assert(status.pending&&!status.adult);
});
test('deny cross-origin, anonymous and matching calls',async()=>{
 for(const [origin,path,status] of [['https://example.com','age',403],['https://biglwa.com','reviews',401],['https://biglwa.com','save',401],['https://biglwa.com','match',404]]){
 const r=await service.fetch(new Request('https://test/'+path,{method:'POST',headers:{Origin:origin}}),{DB:db});assert.equal(r.status,status)}
});
