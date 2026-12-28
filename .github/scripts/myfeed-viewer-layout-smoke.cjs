'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../..');
const viewerSource = fs.readFileSync(path.join(root, 'viewer-comments-20261201.js'), 'utf8');
const start = viewerSource.indexOf('e.textContent=\`');
const end = viewerSource.indexOf('\n\`;document.head.append(e)}', start);
assert.ok(start >= 0 && end > start, 'viewer comment stylesheet template is present');
const css = viewerSource.slice(start + 'e.textContent=\`'.length, end);

function luminance(color) {
  const values = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => {
    v /= 255;
    return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  });
  return .2126 * values[0] + .7152 * values[1] + .0722 * values[2];
}
function contrast(a, b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
function fixture() {
  return [
    '<!doctype html><html><head><meta charset="utf-8"></head><body>',
    '<div class="biglwa-lightbox biglwa-comment-view" role="dialog">',
    '<button class="biglwa-lightbox-close">×</button>',
    '<div class="biglwa-lightbox-stage"><img id="photo" alt="Photo"></div>',
    '<aside class="biglwa-viewer-comments"><h3>Comments</h3><small>Private to your account · not published</small>',
    '<div class="biglwa-comment-tabs"><button aria-pressed="true">BIG LWA</button><button>Refresh</button></div>',
    '<div class="biglwa-comment-list"><p>No comments yet.</p></div>',
    '<form class="biglwa-comment-compose"><textarea placeholder="Leave a comment"></textarea><button>Post comment</button></form></aside>',
    '<div class="biglwa-lightbox-meta"><p class="biglwa-lightbox-caption">A photo caption</p>',
    '<a class="biglwa-lightbox-view">View full size</a>',
    '<details class="biglwa-photo-map"><summary>⌖ Map this photo</summary></details>',
    '<button data-make-sticker>Make sticker</button></div></div></body></html>'
  ].join('');
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    await page.setContent(fixture());
    await page.addStyleTag({ content: [
      '*{box-sizing:border-box}',
      'html,body{margin:0;width:100%;height:100%;font:13px system-ui}',
      'body{--aura-rgb:216,95,109;--aura-button-ink:#231316}',
      '.biglwa-lightbox{position:fixed;inset:0;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px;background:rgba(22,15,12,.86)}',
      '.biglwa-lightbox-stage{position:relative;display:grid;place-items:center;width:100%;max-width:min(960px,92vw)}',
      '.biglwa-lightbox-stage img{display:block;max-width:100%;max-height:72vh;object-fit:contain}',
      '.biglwa-viewer-comments{display:flex;flex-direction:column;min-width:0;min-height:250px;max-height:82dvh;height:min(650px,82dvh);padding:14px}',
      '.biglwa-comment-list{flex:1;min-height:0;overflow:auto}',
      '.biglwa-lightbox-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;max-width:min(740px,90vw)}',
      '.biglwa-lightbox-caption{flex:1 1 100%}'
    ].join('') });
    const svgPortrait = encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800"><rect width="600" height="800" fill="#6e287e"/></svg>');
    await page.locator('#photo').evaluate((img, src) => { img.src = src; }, 'data:image/svg+xml,' + svgPortrait);
    await page.locator('#photo').evaluate(img => img.decode());
    await page.addStyleTag({ content: css });

    const portrait = await page.evaluate(() => {
      const rect = selector => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return { x:r.x, y:r.y, width:r.width, height:r.height, right:r.right, bottom:r.bottom };
      };
      return {
        dialog:rect('.biglwa-lightbox'),stage:rect('.biglwa-lightbox-stage'),
        photo:rect('#photo'),comments:rect('.biglwa-viewer-comments'),footer:rect('.biglwa-lightbox-meta'),
        paper:getComputedStyle(document.querySelector('.biglwa-viewer-comments')).backgroundColor,
        stickerText:getComputedStyle(document.querySelector('[data-make-sticker]')).color,
        stickerBackground:getComputedStyle(document.querySelector('[data-make-sticker]')).backgroundColor,
        mapMarker:getComputedStyle(document.querySelector('.biglwa-photo-map summary'),'::marker').content,
        mapBefore:getComputedStyle(document.querySelector('.biglwa-photo-map summary'),'::before').content
      };
    });
    assert.ok(portrait.dialog.width < 1000, 'portrait frame should fit photo plus comments: ' + JSON.stringify(portrait));
    assert.ok(Math.abs(portrait.stage.width - portrait.photo.width) < 2, 'portrait stage must hug the image: ' + JSON.stringify(portrait));
    assert.ok(Math.abs(portrait.comments.x - portrait.stage.right) < 2, 'comments must touch image column: ' + JSON.stringify(portrait));
    assert.ok(Math.abs(portrait.footer.width - (portrait.dialog.width - 2)) < 1, 'footer must span unified frame: ' + JSON.stringify(portrait));
    assert.equal(portrait.paper, 'rgb(255, 248, 239)', 'day mode uses Skeleton Key paper surface');
    assert.ok(contrast(portrait.stickerText, portrait.stickerBackground) >= 4.5, 'Make sticker label must be readable: ' + JSON.stringify(portrait));
    assert.ok(!['normal','auto'].includes(portrait.mapMarker), 'native disclosure triangle should be suppressed: ' + JSON.stringify(portrait));
    assert.ok(['none','normal','""'].includes(portrait.mapBefore), 'map button must not gain a second pseudo-icon: ' + JSON.stringify(portrait));

    await page.locator('#photo').evaluate(img => {
      img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700" viewBox="0 0 1200 700"><rect width="1200" height="700" fill="#9a4b42"/></svg>');
    });
    await page.locator('#photo').evaluate(img => img.decode());
    const landscape = await page.evaluate(() => {
      const stage = document.querySelector('.biglwa-lightbox-stage').getBoundingClientRect();
      const photo = document.querySelector('#photo').getBoundingClientRect();
      const dialog = document.querySelector('.biglwa-lightbox').getBoundingClientRect();
      return { stageWidth:stage.width,photoWidth:photo.width,dialogWidth:dialog.width };
    });
    assert.ok(Math.abs(landscape.stageWidth - landscape.photoWidth) < 2, 'landscape stage must hug image: ' + JSON.stringify(landscape));
    assert.ok(landscape.dialogWidth < 1440, 'landscape frame must not stretch to viewport: ' + JSON.stringify(landscape));

    await page.locator('#photo').evaluate(img => {
      img.src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800"><rect width="600" height="800" fill="#6e287e"/></svg>');
    });
    await page.locator('#photo').evaluate(img => img.decode());
    await page.evaluate(() => document.body.classList.add('night-mode'));
    const night = await page.evaluate(() => ({
      image:getComputedStyle(document.querySelector('.biglwa-viewer-comments')).backgroundImage,
      footer:getComputedStyle(document.querySelector('.biglwa-lightbox-meta')).backgroundColor
    }));
    assert.ok(night.image.includes('repeating-linear-gradient'), 'night mode comments use Pixel Curtain texture');
    assert.equal(night.footer, 'rgb(36, 34, 41)', 'night mode footer uses dark card surface');

    await page.setViewportSize({ width:390,height:844 });
    const mobile = await page.evaluate(() => {
      const rect = selector => {
        const r=document.querySelector(selector).getBoundingClientRect();
        return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom};
      };
      return {dialog:rect('.biglwa-lightbox'),stage:rect('.biglwa-lightbox-stage'),comments:rect('.biglwa-viewer-comments'),footer:rect('.biglwa-lightbox-meta')};
    });
    assert.ok(mobile.stage.bottom <= mobile.comments.y + 2, 'mobile comments stack below photo: ' + JSON.stringify(mobile));
    assert.ok(mobile.comments.bottom <= mobile.footer.y + 2, 'mobile footer stacks below comments: ' + JSON.stringify(mobile));
    assert.ok(Math.abs(mobile.footer.width - (mobile.dialog.width - 2)) < 1, 'mobile footer spans frame: ' + JSON.stringify(mobile));
    console.log('PASS MyFeed viewer: fit-to-photo portrait/landscape, stitched controls, Skeleton Key day surface, Pixel Curtain night surface, mobile stacking.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
