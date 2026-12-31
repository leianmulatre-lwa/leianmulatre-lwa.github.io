const MEDIA_EXT=/\.(?:jpe?g|png|webp|gif|avif|mp4|webm|mov|m4v)$/i;
export function findDuplicateRealmRootCopies(files,fingerprint){
 const byPath=new Map(files.map(file=>[file.path,file])),duplicates=[];
 for(const file of files){
  if(file.path.includes('/')||!MEDIA_EXT.test(file.path))continue;
  const canonical=byPath.get('realm/'+file.path);
  if(!canonical||canonical.size!==file.size)continue;
  if(fingerprint(file.path)===fingerprint(canonical.path))duplicates.push(file.path);
 }
 return duplicates.sort();
}
