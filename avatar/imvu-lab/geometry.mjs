// Adapter for the pinned MIT imvu.js Cal3D API. No account or asset fetching.
export function meshGroup(THREE, Mesh, inputs) {
 const group=new THREE.Group();let triangles=0,vertices=0;
 try{
  for(const bytes of inputs){
   const mesh=Mesh.parse(bytes);
   for(const sub of mesh.submeshes){
    const b=sub.toBuffers(),n=b.positions.length/3;
    vertices+=n;triangles+=b.indices.length/3;
    if(!Number.isInteger(n)||vertices>250000||triangles>500000||b.normals.length!==b.positions.length||b.indices.length%3||!b.positions.every(Number.isFinite)||!b.normals.every(Number.isFinite)||!b.indices.every(i=>i<n))throw Error('Invalid or oversized geometry');
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(b.positions,3));g.setAttribute('normal',new THREE.BufferAttribute(b.normals,3));g.setIndex(new THREE.BufferAttribute(b.indices,1));
    if(b.texCoords[0])g.setAttribute('uv',new THREE.BufferAttribute(b.texCoords[0],2));
    const material=new THREE.MeshStandardMaterial({color:[0xc6977e,0x66445b,0x9b7160,0x303b50][Math.abs(sub.materialId)%4],roughness:.8,side:THREE.DoubleSide});
    group.add(new THREE.Mesh(g,material));
   }
  }
  if(!triangles)throw Error('No renderable triangles');
  return {group,triangles,vertices};
 }catch(e){dispose(group);throw e}
}
export function dispose(group){group?.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
export function originalMannequin(THREE, cal){
 const {Mesh,Submesh,Vertex,Vector3}=cal;
 const pieces=[[0,1.48,0,.52,.76,.30,1],[0,2.06,0,.34,.39,.34,0],[-.36,1.46,0,.16,.70,.17,0],[.36,1.46,0,.16,.70,.17,0],[-.14,.59,0,.23,1,.24,3],[.14,.59,0,.23,1,.24,3],[-.14,.10,.08,.25,.16,.4,2],[.14,.10,.08,.25,.16,.4,2]];
 const subs=pieces.map(([x,y,z,w,h,d,materialId],i)=>{
  const g=i===1?new THREE.SphereGeometry(.5,16,12):new THREE.BoxGeometry(1,1,1);
  g.scale(w,h,d);g.translate(x,y,z);const p=g.attributes.position,n=g.attributes.normal;
  const vertices=Array.from({length:p.count},(_,j)=>new Vertex({position:new Vector3(p.getX(j),p.getY(j),p.getZ(j)),normal:new Vector3(n.getX(j),n.getY(j),n.getZ(j))}));
  const ix=g.index.array,faces=[];for(let j=0;j<ix.length;j+=3)faces.push([ix[j],ix[j+1],ix[j+2]]);g.dispose();
  return new Submesh({materialId,vertices,faces});
 });
 return new Mesh(subs);
}