import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchInstagramCover, instagramLink } from '../src/instagram.ts';

const share = 'https://www.instagram.com/share/reel/_69O6RoGd/';
const reel = 'https://www.instagram.com/reel/DB0YWyzPdcX/';
const cover = 'https://scontent.cdninstagram.com/reel.jpg';

function page(url: string, html: string) {
  const response = new Response(html);
  return { url, ok: response.ok, body: response.body };
}

test('recognizes the Reel URL Android shares and strips tracking parameters', () => {
  assert.deepEqual(instagramLink(share + '?igsh=example'), { page: share, direct: false, reel: true });
  assert.equal(instagramLink('https://www.instagram.com.evil.example/share/reel/test/'), null);
  assert.equal(instagramLink('https://www.instagram.com/someone/reel/DB0YWyzPdcX/')?.page, reel);
});

test('uses public cover metadata on the destination of a share redirect', async () => {
  const image = await fetchInstagramCover(share, async url => {
    assert.equal(url, share);
    return page(reel + '?igsh=example', `<head><meta content="${cover}?a=1&amp;b=2" property="og:image"></head>`);
  });
  assert.equal(image, cover + '?a=1&b=2');
});

test('falls back to the embed cover without using avatars or suggested posts', async () => {
  const image = await fetchInstagramCover(share, async url => {
    if (url === share) return page(reel + '?igsh=example', '<head><title>Instagram</title></head>');
    if (url === reel) return page(reel, '<head></head>');
    assert.equal(url, reel + 'embed/');
    return page(url, `<img src="${cover}/avatar"><img class="EmbeddedMediaImage" src="${cover}">`);
  });
  assert.equal(image, cover);
});

test('ignores login-page artwork when the share does not resolve to a public media URL', async () => {
  const image = await fetchInstagramCover(share, async url => {
    assert.equal(url, share);
    return page('https://www.instagram.com/accounts/login/', `<meta property="og:image" content="${cover}">`);
  });
  assert.equal(image, null);
});
