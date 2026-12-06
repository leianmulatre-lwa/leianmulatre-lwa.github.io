import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const preview=readFileSync(new URL('./studio-preview.js',import.meta.url),'utf8');
const repair=readFileSync(new URL('./profile-preview-repair.js',import.meta.url),'utf8');
const directory=readFileSync(new URL('./firebase-directory.js',import.meta.url),'utf8');

// Owner preview must use the signed-in owner's live layout when the public mirror is stale.
assert.match(preview,/function ownerSelfLayout\(\)/);
assert.match(preview,/window\.BigLWAStudioLayout\?\.snapshot\?\.\(\)/);
assert.match(preview,/function syncOwnerLayout\(profile\)/);
assert.match(preview,/window\.BigLWAUserDirectory\?\.refreshPublicLayout\?\.\(layout\)/);

// Shortcuts must follow the saved navigation or the real masonry order, never a Veve-only strip.
assert.match(preview,/biglwaStudioMasonry/);
assert.match(preview,/items\.push\(makeShortcut\('veve'\)\)/);
assert.doesNotMatch(preview,/items\.splice\(Math\.ceil\(items\.length\/2\),0,makeShortcut\('veve'\)\)/);
assert.match(preview,/if\(isOwnerPreview\(\)\)\{cards\.forEach/);

// The signed-in owner keeps real widget content while visitors still get sanitized faces.
assert.match(repair,/function restoreOwnerFace\(card\)/);
assert.match(repair,/const self=!!viewedUid&&String\(window\.__biglwaIdentity\?\.uid\|\|window\.BigLWAAccountStorage\?\.uid\|\|''\)===viewedUid/);
assert.match(repair,/if\(self&&!document\.documentElement\.classList\.contains\('biglwa-preview-owner-guest'\)\)\{card\.dataset\.biglwaPublicVisible='1';restoreOwnerFace\(card\);continue\}/);
assert.doesNotMatch(repair,/biglwa-preview-owner-local/);
assert.match(preview,/window\.BigLWAProfileRepair\?\.previewFaces\?\.\(window\.__biglwaViewedProfile\)/);

// Stale public layouts are replaced by newer owner snapshots instead of blocking forever.
assert.match(directory,/function refreshPublicLayout\(layout\)/);
assert.match(directory,/publishJournal,refreshPublicLayout\}/);
assert.match(directory,/updatedAtMs:Number\(value\.updatedAtMs\)/);
assert.match(directory,/const replace=!Array\.isArray\(published\?\.navigation\)\|\|latest>prior/);

console.log('PASS preview owner fidelity: live layout, real shortcuts and folders, owner widget content, public layout refresh');
