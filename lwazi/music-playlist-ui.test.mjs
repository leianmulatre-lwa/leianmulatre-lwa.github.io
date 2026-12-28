import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const profile=read('profile-music.js');
const css=read('lwazi-music-discovery.css');
const chrome=read('lwazi-navigation-map-weather.css');
const shells=['index.html','studio/index.html','404.html','live-studio-shell.html'];
test('playlist library opens with a stitched three-action menu and keeps tracks inside the selected playlist',()=>{
 assert.match(profile,/playlist-add-toggle/);
 assert.match(profile,/New playlist/);
 assert.match(profile,/Import playlist/);
 assert.match(profile,/Add songs/);
 assert.match(profile,/playlist-menu-grid/);
 assert.match(profile,/playlist-cover-grid/);
 assert.match(profile,/playlist-tracklist/);
 assert.match(profile,/playlistView==='tracks'/);
 assert.match(profile,/<details id="profileMusicSavedArea"/);
 assert.match(profile,/More Music Box tools/);
 assert.match(profile,/section\.hidden=!state\.owner\|\|playlistView!=='add'/);
});
test('playlist imports support Spotify CSV URIs, M3U links and JSON while keeping source rows bounded',()=>{
 const start=profile.indexOf('function parsePlaylistImport(');
 const end=profile.indexOf('\nasync function importPlaylistFile(',start);
 assert(start>=0&&end>start,'Import parser is a standalone, testable function');
 const bounded=(v,n=180)=>String(v||'').trim().slice(0,n);
 const parseMusicLink=value=>{
  try{
   const u=new URL(value);
   if(u.protocol!=='https:')return null;
   if(u.hostname==='open.spotify.com'&&/^\/track\/[A-Za-z0-9]+/.test(u.pathname))return {url:u.origin+u.pathname,provider:'Spotify'};
   if(u.hostname==='soundcloud.com'||u.hostname.endsWith('.soundcloud.com'))return {url:u.origin+u.pathname,provider:'SoundCloud'};
   if(u.hostname==='youtube.com'||u.hostname==='www.youtube.com'||u.hostname==='youtu.be')return {url:u.href,provider:'YouTube'};
   return null;
  }catch{return null;}
 };
 const playlistSong=raw=>{
  const parsed=parseMusicLink(raw?.url),id=bounded(raw?.trackId,100);
  if(!parsed&&!id&&!bounded(raw?.title))return null;
  const title=bounded(raw.title||parsed?.title||'Untitled song'),artist=bounded(raw.artist||raw.creator,120);
  return {key:id?'profile:'+id:parsed?'link:'+parsed.url:'meta:'+title.toLowerCase()+'|'+artist.toLowerCase(),url:parsed?.url||'',title,artist,provider:parsed?.provider||(id?'Account audio':'Unmatched')};
 };
 const parser=new Function('bounded','playlistSong','parseMusicLink',profile.slice(start,end)+'\nreturn parsePlaylistImport;')(bounded,playlistSong,parseMusicLink);
 const csv=parser('spotify-export.csv','Track Name,Artist Name(s),Track URI\n"Solid","Ashford & Simpson","spotify:track:1234567890123456789012"\n"Second","Singer","https://open.spotify.com/track/abcdefghijklmnopqrstuv"');
 assert.equal(csv.name,'spotify-export');
 assert.equal(csv.songs.length,2);
 assert.equal(csv.songs[0].url,'https://open.spotify.com/track/1234567890123456789012');
 assert.equal(csv.songs[0].title,'Solid');
 const m3u=parser('mix.m3u','#EXTM3U\n#EXTINF:198,Artist - Song title\nhttps://soundcloud.com/artist/track');
 assert.equal(m3u.songs.length,1);
 assert.equal(m3u.songs[0].artist,'Artist');
 assert.equal(m3u.songs[0].title,'Song title');
 const json=parser('saved.json',JSON.stringify({name:'Saved Mix',tracks:[{name:'Video song',url:'https://www.youtube.com/watch?v=abcdefghijk',artist:'Creator'}]}));
 assert.equal(json.name,'Saved Mix');
 assert.equal(json.songs[0].provider,'YouTube');
 assert.throws(()=>parser('empty.csv','Track Name,Artist Name(s),Track URI'),/No supported songs/);
 assert.throws(()=>parser('large.txt','x'.repeat(2000001)),/2 MB/);
});
test('vinyl animation applies to the complete sleeve, so its title fade cannot drift from the art',()=>{
 assert.match(css,/\.bl-vinyl-sleeve/);
 assert.match(css,/\.bl-vinyl-sleeve \.bl-search-card-body/);
 assert.match(css,/\.bl-vinyl-sleeve \.bl-search-card-media/);
 assert.match(chrome,/\.bl-vinyl-sleeve/);
 assert.match(chrome,/transform:translateX\(-2%\) rotate\(-\.4deg\)!important/);
 assert.match(chrome,/prefers-reduced-motion:reduce/);
});
test('every Studio shell loads the new song renderer and sleeve styles',()=>{
 for(const path of shells){
  const html=read(path);
  assert.match(html,/profile-music\.js\?v=20261103-tunes-5[^"']*playlistui=20261228-1/);
  assert.match(html,/user-search-results\.js\?v=20261228-vinyl-sleeve-1/);
  assert.match(html,/lwazi-music-discovery\.css\?v=20261228-vinyl-sleeve-1/);
  assert.match(html,/lwazi-navigation-map-weather\.css\?v=20261228-vinyl-sleeve-1/);
 }
});
