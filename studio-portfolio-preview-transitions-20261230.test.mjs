import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('./'+path,import.meta.url),'utf8');
test('Portfolio cover cycles a three-image window through every picture on the selected page',()=>{
 const source=read('studio-views.js'),css=read('studio-views.css');
 const start=source.indexOf('function coverRotationWindow('),end=source.indexOf('function scheduleCoverRotation(',start);
 assert.ok(start>=0&&end>start);
 const windowFor=new Function(source.slice(start,end)+';return coverRotationWindow')();
 const photos=['a','b','c','d','e'].map(id=>({id}));
 assert.deepEqual(windowFor(photos,0).map(x=>x.id),['a','b','c']);
 assert.deepEqual(windowFor(photos,1).map(x=>x.id),['b','c','d']);
 assert.deepEqual(windowFor(photos,2).map(x=>x.id),['c','d','e']);
 assert.deepEqual(windowFor(photos,4).map(x=>x.id),['e','a','b']);
 assert.match(source,/all\.length>3&&all\.every\(item=>String\(item\.type\|\|''\)\.startsWith\('image\/'\)\)/);
 assert.match(source,/prefers-reduced-motion: reduce/);
 assert.match(css,/sv-portfolio-transition-layer\.is-current/);
 assert.match(css,/sv-portfolio-transition-layer\.is-leaving/);
});
test('Portfolio cover timers are cleared when their card is removed',()=>{
 assert.match(read('studio-views.js'),/for\(const \[box,state\] of coverRotations\)if\(!box\.isConnected\)/);
});
