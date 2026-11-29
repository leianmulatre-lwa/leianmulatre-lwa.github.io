
(function () {
  'use strict';
  if (window.BIGLWAFeedMount) return;


  var ACCENTS = {
    'instagram-feed-item': { accent: '#f36b21', rim:'#f36b21', glow:'#ffad52', hot:'#bd430b', label: 'Instagram' },
    'tiktok-feed-item': { accent: '#772dcc', rim:'#772dcc', glow:'#b77cff', hot:'#4a187f', label: 'TikTok' },
    'pinterest-feed-item': { accent: '#e60023', rim:'#e60023', glow:'#ff5269', hot:'#ae0026', label: 'Pinterest' },
    'facebook-feed-item': { accent: '#1658be', rim:'#1658be', glow:'#5aa0ff', label: 'Facebook' },
    'youtube-feed-item': { accent: '#fff1ec', rim:'#fff1ec', glow:'#e66e7e', hot:'#d44b67', label: 'YouTube' },
    'soundcloud-feed-item': { accent: '#e2622a', rim:'#ff5500', glow:'#ffb13b', hot:'#c93f00', label: 'SoundCloud' }
  };
  var FALLBACK = { accent: '#8a7a6c', rim:'#a52a0c', glow:'#d95f6d', label: 'Source' };
  function shadowFor(look) {
    // A single tinted source shadow, consistent with the shared Skeleton Key.
    return '3px 3px 0 '+(look.rim||look.accent||'#eee7db');
  }

  var STYLE = [

    '#feedPageList>.module-list-item:not(.biglwa-instagram-card){position:relative;min-width:0;overflow:visible;',
    'border:1px solid #dfd4ca;border-radius:18px;background:#f1e9e1;padding:0;',
    'box-shadow:var(--feed-card-shadow,3px 3px 0 var(--feed-card-rim,#bd3f47),0 12px 24px -16px rgba(216,95,109,.3));display:block;width:100%;}',
    '#feedPageList>.module-list-item:not(.biglwa-instagram-card)>div{padding:11px 13px 13px}',
    '#feedPageList>.module-list-item:not(.biglwa-instagram-card) small{display:block;font:600 11px/1.4 system-ui;',
    'letter-spacing:.03em;text-transform:uppercase;color:#8a7a6c}',
    '#feedPageList>.module-list-item:not(.biglwa-instagram-card) b{display:block;margin:5px 0 0;font:600 15px/1.45 system-ui;',
    'color:#2f2a27;overflow-wrap:anywhere}',

    '#feedPageList>.module-list-item:not(.biglwa-instagram-card) img,#feedPageList>.module-list-item:not(.biglwa-instagram-card) video{',
    'display:block;width:100%;height:auto;max-height:none!important;aspect-ratio:auto;',
    'object-fit:contain;border-radius:17px 17px 0 0!important;background:#efe7dd}',
    '#feedPageList>.module-list-item:not(.biglwa-instagram-card)>div:has(> img),#feedPageList>.module-list-item:not(.biglwa-instagram-card)>div:has(> video){padding:0}',
    '#feedPageList>.module-list-item:not(.biglwa-instagram-card)>div:has(> img)>small,#feedPageList>.module-list-item:not(.biglwa-instagram-card)>div:has(> video)>small{padding:11px 13px 0}',
    '#feedPageList>.module-list-item:not(.biglwa-instagram-card)>div:has(> img)>b,#feedPageList>.module-list-item:not(.biglwa-instagram-card)>div:has(> video)>b{padding:0 13px}',
    '#feedPageList>.module-list-item:not(.biglwa-instagram-card)>div:has(> img)>a,#feedPageList>.module-list-item:not(.biglwa-instagram-card)>div:has(> video)>a{margin:10px 13px 13px}',

    '#feedPageList>.module-list-item:not(.biglwa-instagram-card)::before{content:none}',
    '#feedPageList>.module-list-item:not(.biglwa-instagram-card) .module-action{border-radius:999px}'
  ].join('');

  function installStyle() {
    if (document.getElementById('biglwaFeedSourceStyle')) return;
    var style = document.createElement('style');
    style.id = 'biglwaFeedSourceStyle';
    style.textContent = STYLE;
    (document.head || document.documentElement).appendChild(style);
  }

  var sources = [];
  var queued = false;


  function paint(source, nodes) {
    var look = ACCENTS[source.marker] || FALLBACK;
    Array.prototype.forEach.call(nodes, function (node) {
      node.style.setProperty('--accent', look.accent);
      node.style.setProperty('--feed-card-rim', look.rim || look.accent);
      node.style.setProperty('--feed-card-shadow', shadowFor(look));

      var stale = node.querySelector('.biglwa-feed-src');
      if (stale) stale.remove();
    });
  }

  // The individual Orbit renderers prepend complete provider batches. CSS columns
  // then puts Instagram in the left columns and Pinterest/Facebook at the far
  // right. Interleave the *rendered* cards deterministically so providers are
  // distributed across the wall, preserving relative order inside each source.
  function feedSource(card){
    if(card.classList.contains('pinterest-feed-item')||card.classList.contains('biglwa-pinterest-card'))return 'pinterest';
    if(card.classList.contains('facebook-feed-item')||card.classList.contains('biglwa-facebook-card'))return 'facebook';
    if(card.classList.contains('instagram-feed-item')||card.classList.contains('biglwa-instagram-card'))return 'instagram';
    if(card.classList.contains('tiktok-feed-item')||card.classList.contains('biglwa-tiktok-card'))return 'tiktok';
    const key=String(card.dataset.feedSource||card.dataset.source||'').toLowerCase();
    if(key)return key;
    const raw=card.dataset.sendRecord||'';
    if(raw){
      try{const obj=JSON.parse(raw);if(obj.source)return String(obj.source).toLowerCase()}catch{}
    }
    return 'biglwa';
  }
  function mixFeedCards(cards){
    const buckets=new Map();
    for(const card of cards){
      const source=feedSource(card);
      if(!buckets.has(source))buckets.set(source,[]);
      buckets.get(source).push(card);
    }
    const total=cards.length,used=new Map();
    for(const key of buckets.keys())used.set(key,0);
    const result=[];
    while(result.length<total){
      let winner=null,score=-Infinity;
      for(const [source,group] of buckets){
        const count=used.get(source);
        if(count>=group.length)continue;
        // Largest deficit from a proportional spread wins the next slot.
        const deficit=(result.length+1)*group.length/total-count;
        if(deficit>score+1e-9){score=deficit;winner=source}
      }
      if(winner===null)break;
      result.push(buckets.get(winner)[used.get(winner)]);
      used.set(winner,used.get(winner)+1);
    }
    return result;
  }
  function interleaveFeedSources(list){
    if(document.activeElement&&list.contains(document.activeElement))return;
    const children=Array.from(list.children);
    const eligible=children.filter(node=>node.matches(
      '.biglwa-pin-post,.instagram-feed-item,.pinterest-feed-item,.facebook-feed-item,.biglwa-facebook-card,.biglwa-tiktok-card,.tiktok-feed-item,.youtube-feed-item'
    )&&!node.matches('.instagram-import-status,.biglwa-instagram-import-status'));
    if(eligible.length<3)return;
    const mixed=mixFeedCards(eligible);
    const slots=new Set(eligible);
    let n=0;const desired=children.map(child=>slots.has(child)?mixed[n++]:child);
    if(desired.every((child,index)=>child===children[index]))return;
    // Move real nodes (do not recreate cards, destroy media state or restart
    // hover/slideshow controls). The next observer pass sees identical order.
    list.append(...desired);
  }

  function sweep() {
    queued = false;
    var list = document.getElementById('feedPageList');
    if (!list || window.__biglwaPublicStorageView || document.documentElement.classList.contains("biglwa-preview-mode")) return;
    installStyle();
    sources.forEach(function (source) {
      var nodes = list.querySelectorAll('.' + source.marker);
      if (!nodes.length) {
        try {
          source.render(list);
        } catch (error) {

          console.error('BIGLWA feed: ' + source.name + ' render isolated:', error);
          return;
        }
        nodes = list.querySelectorAll('.' + source.marker);
      }
      if (nodes.length) paint(source, nodes);
    });
    interleaveFeedSources(list);
  }

  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(sweep);
  }

  window.BIGLWAFeedMount = function (name, marker, render) {
    sources.push({ name: name, marker: marker, render: render });
    schedule();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', schedule, { once: true });
  } else {
    schedule();
  }


  var observer = new MutationObserver(schedule);
  var attach = function () {
    observer.observe(document.documentElement, { childList: true, subtree: true });
  };
  if (document.documentElement) attach();
  else document.addEventListener('DOMContentLoaded', attach, { once: true });
}());
