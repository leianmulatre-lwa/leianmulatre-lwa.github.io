import * as THREE from './vendor/three/three.module.js';
import * as cal from './vendor/cal3d/index.js';
import {meshGroup,originalMannequin,dispose} from './geometry.mjs';
const stage=document.querySelector('#stage'),status=document.querySelector('#status');
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});}catch{status.textContent='WebGL unavailable on this device.';throw Error('WebGL unavailable')}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));stage.append(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(37,1,.01,100),pivot=new THREE.Group();scene.add(pivot);
scene.add(new THREE.HemisphereLight(0xffe9d9,0x483542,2.2));const light=new THREE.DirectionalLight(0xffffff,3);light.position.set(3,4,5);scene.add(light);
let model=null,baseDistance=4,spin=!matchMedia('(prefers-reduced-motion: reduce)').matches,drag=null,request=0,last=0;
const zoom=document.querySelector('#zoom'),rot=document.querySelector('#rotate');
function paint(){camera.position.set(0,0,baseDistance/Number(zoom.value));camera.lookAt(0,0,0);renderer.render(scene,camera)}
function fit(){const w=Math.max(stage.clientWidth,1),h=Math.max(stage.clientHeight,1);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();paint()}
new ResizeObserver(fit).observe(stage);
function reset(){pivot.rotation.set(0,0,0);zoom.value='1';paint()}
function install(inputs,label){
 const next=meshGroup(THREE,cal.Mesh,inputs);
 const box=new THREE.Box3().setFromObject(next.group),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());const max=Math.max(size.x,size.y,size.z);
 if(!Number.isFinite(max)||max<=0){dispose(next.group);throw Error('Empty model bounds')}
 next.group.position.sub(center);if(model){pivot.remove(model);dispose(model)}model=next.group;pivot.add(model);
 baseDistance=max/(2*Math.tan(camera.fov*Math.PI/360)*Math.min(1,camera.aspect))*1.4;camera.near=Math.max(.001,baseDistance/1000);camera.far=baseDistance*20;camera.updateProjectionMatrix();
 reset();status.textContent=label+' · '+next.triangles+' triangles · bind pose';stage.dataset.ready='true';stage.dataset.triangles=String(next.triangles);
}
function demo(){++request;try{install([originalMannequin(THREE,cal).toBinary()],'Original Cal3D mannequin')}catch(e){status.textContent=e.message}}
document.querySelector('#demo').onclick=demo;document.querySelector('#reset').onclick=reset;zoom.oninput=paint;
function rotLabel(){rot.textContent=spin?'Pause rotation':'Resume rotation'}rotLabel();rot.onclick=()=>{spin=!spin;rotLabel()};
stage.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY};stage.setPointerCapture(e.pointerId)};
stage.onpointermove=e=>{if(!drag)return;pivot.rotation.y+=(e.clientX-drag.x)*.012;pivot.rotation.x=Math.max(-1.3,Math.min(1.3,pivot.rotation.x+(e.clientY-drag.y)*.012));drag={x:e.clientX,y:e.clientY};paint()};
stage.onpointerup=stage.onpointercancel=()=>{drag=null};
document.querySelector('#files').onchange=async e=>{const id=++request,files=[...e.target.files];if(!files.length)return;try{if(files.length>16||files.reduce((s,f)=>s+f.size,0)>12*1024*1024)throw Error('Choose up to 16 meshes, 12 MB total');const data=await Promise.all(files.map(f=>f.arrayBuffer()));if(id===request)install(data,'Local Cal3D model')}catch(err){if(id===request)status.textContent='Import failed: '+err.message}finally{e.target.value=''}};
function frame(t){const delta=Math.min((t-last)/1000,.05);last=t;if(!document.hidden&&spin&&!drag&&model){pivot.rotation.y+=delta*.65;paint()}requestAnimationFrame(frame)}
fit();demo();requestAnimationFrame(frame);