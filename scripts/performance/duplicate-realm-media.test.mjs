import test from 'node:test';
import assert from 'node:assert/strict';
import {findDuplicateRealmRootCopies} from './duplicate-realm-media.mjs';
test('release omits only byte-identical root copies of canonical Realm media',()=>{
 const files=[
  {path:'IMG_1517.mp4',size:100},{path:'realm/IMG_1517.mp4',size:100},
  {path:'IMG_1515.mp4',size:90},{path:'realm/IMG_1515.mp4',size:91},
  {path:'ordinary.png',size:100},{path:'archive/ordinary.png',size:100}
 ];
 const hashes={'IMG_1517.mp4':'same','realm/IMG_1517.mp4':'same','IMG_1515.mp4':'a','realm/IMG_1515.mp4':'b'};
 assert.deepEqual(findDuplicateRealmRootCopies(files,path=>hashes[path]||'other'),['IMG_1517.mp4']);
});
