import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';const {search}=createRequire(import.meta.url)('./map-transit-trip.js');
const stops={a:['A',44,-92.5],b:['B',44.02,-92.5],c:['C',44.04,-92.5]};
const t=(id,seq)=>({id,start:0,seq});
test('earliest scheduled arrival beats a slower direct trip; transfer and stop count preserved',()=>{
 const trips=[t('slow',[[1,'a',100,100,0,0],[2,'c',700,700,0,0]]),t('first',[[1,'a',120,120,0,0],[2,'b',200,200,0,0]]),t('second',[[1,'b',270,270,0,0],[2,'c',400,400,0,0]])];
 const result=search(stops,trips,[44,-92.5],[44.04,-92.5],0);assert.equal(result.arrival,400);assert.equal(result.legs.length,2);assert.equal(result.legs[1].trip.id,'second');
});
test('no boarding prohibited stops, no invented service',()=>{assert.equal(search(stops,[t('x',[[1,'a',120,120,1,0],[2,'c',400,400,0,0]])],[44,-92.5],[44.04,-92.5],0),null)});
