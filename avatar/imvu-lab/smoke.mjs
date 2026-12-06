import assert from 'node:assert/strict';
import * as THREE from './vendor/three/three.module.js';
import * as cal from './vendor/cal3d/index.js';
import {meshGroup,originalMannequin,dispose} from './geometry.mjs';
const original=originalMannequin(THREE,cal);
for(const input of [original.toBinary(),original.toXml()]){
 const {group,triangles,vertices}=meshGroup(THREE,cal.Mesh,[input]);
 assert.equal(group.children.length,8);assert.ok(triangles>100);assert.ok(vertices>100);
 const size=new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
 assert.ok(size.y>2&&size.x>.5&&size.z>.2);
 dispose(group);
}
assert.throws(()=>meshGroup(THREE,cal.Mesh,[new Uint8Array([1,2,3])]));
console.log('PASS: actual Cal3D binary/XML decode, Three.js geometry, bounds, invalid-file rejection');