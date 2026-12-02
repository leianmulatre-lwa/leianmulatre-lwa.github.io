import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8'),board=read('project-canvas.js'),deck=read('visualslidez.js'),pptx=read('visualslidez-pptx-import.js');
for(const s of [board,deck,pptx])new vm.Script(s);
assert.match(board,/await projectImageStore\(account,imageId,blob\)/);assert.match(board,/hydrateProjectImages\(root\)/);assert.match(board,/data-local-image/);assert.match(deck,/data-import-open/);assert.match(deck,/void importFile\(file\)/);assert.match(deck,/loaded.append/);assert.match(deck,/pendingLibraries/);assert.match(pptx,/tx.oncomplete=\(\)=>\{db.close\(\);resolve\(req.result\)/);console.log('PASS private image import and unified deck import wiring');
