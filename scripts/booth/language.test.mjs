import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../booth-safety-20261203.js',import.meta.url));
const {screenLanguage}=await import('data:text/javascript;base64,'+source.toString('base64'));
test('rehearsal distinguishes targeting, contextual review and ordinary speech',()=>{
 assert.equal(screenLanguage('you n!gg3r!'),'block');
 assert.equal(screenLanguage('kill all Muslims'),'block');
 assert.equal(screenLanguage('a quote containing a slur like n1gg3r'),'review');
 assert.equal(screenLanguage('Do you want to play?'),'clear');
});
