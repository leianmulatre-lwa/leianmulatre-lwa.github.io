import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./user-search-results.js',import.meta.url),'utf8');
const context=vm.createContext({URLSearchParams,AbortController,setTimeout,clearTimeout});
const extract=(start,end)=>source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
vm.runInContext(extract('function esc(s)','function plainSnippet')+extract('function directoryCard','function sectionSymbol'),context);

test('Reddit keeps punctuation and scopes a subreddit search',()=>{
 const [within,...rest]=context.redditDirectory('r/UCLA housing & meals');
 assert.match(within,/reddit\.com\/r\/UCLA\/search\/\?q=housing\+%26\+meals&amp;restrict_sr=1/);
 assert.equal(rest.length,4);
 assert.ok(context.redditDirectory('music').some(html=>html.includes('r/Music')));
 assert.ok(context.redditDirectory('<img onerror=x>').every(html=>!html.includes('<img')));
});

test('GitHub only shows public repository paths, with escaped metadata and direct links',async()=>{
 const items=[{full_name:'music/player',description:'<b>title</b>',language:'C++'},{full_name:'../oops/x'},{full_name:'org/example',private:true}];
 context.fetch=async(url,options)=>{
  assert.equal(new URL(url).searchParams.get('q'),'C++ & music');
  assert.equal(options.credentials,'omit');
  return {ok:true,json:async()=>({items})};
 };
 const panel={};
 const rows=await context.repositoryMatches('C++ & music',panel);
 assert.equal(rows.length,1);
 assert.equal(panel._githubRequest,undefined);
 const cards=context.githubDirectory('C++ & music',{rows});
 assert.match(cards[0],/https:\/\/github.com\/music\/player/);
 assert.match(cards[0],/&lt;b&gt;title&lt;\/b&gt;/);
 assert.equal(cards.length,5);
 context.fetch=async()=>({ok:false});
 await assert.rejects(context.repositoryMatches('art',panel));
 assert.equal(context.githubDirectory('art',{rows:[],message:'Unavailable'}).length,4);
});

test('Public reader recognizes community, post, comment and GitHub issue links without tracking parameters',()=>{
 const reader=vm.createContext({URL});
 vm.runInContext(extract('function directoryLink','function readerWindow'),reader);
 const link=reader.directoryLink;
 assert.equal(link('https://www.reddit.com/r/R/').name,'R');
 assert.equal(link('https://old.reddit.com/r/UCLA/comments/abc/college/def/?utm_source=x').path,'/r/UCLA/comments/abc/college/def/');
 assert.equal(link('https://www.reddit.com/r/Music/comments/abc/').name,'Music');
 assert.equal(link('https://github.com/org/project/issues/42#comment').issue,'42');
 assert.equal(link('https://github.com/org/project/pull/24').name,'org/project');
 assert.equal(link('https://github.com/search?q=abc'),undefined);
 assert.equal(link('https://reddit.com.example.org/r/Music'),undefined);
 assert.equal(link('https://github.com.example.org/org/project'),undefined);
});
