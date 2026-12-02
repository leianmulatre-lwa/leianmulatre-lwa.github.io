import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';const read=p=>readFileSync(new URL('./'+p,import.meta.url),'utf8'),m=read('module-pages.js'),s=read('stream-guide.js'),css=read('stream-guide.css');
assert.doesNotMatch(s,/dockShell\.classList\.toggle\('stream-ornate-dock'/);
assert.doesNotMatch(css,/#biglwaStreamDock\.stream-ornate-dock/);
assert.match(m,/\$\{trophyWidgetCollection\(\)\}/);
assert.match(m,/stream-day\.avif/);assert.match(m,/stream-night\.avif/);
assert.match(m,/data-unlocked="false"/);assert.match(m,/trophyWidgetCatalog/);
assert.match(m,/querySelectorAll\('#studioApp \[data-widget-id\]'\)/);
console.log('PASS plain dock and locked Stream frame collection');
