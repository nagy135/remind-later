import { fromByteArray } from 'base64-js';

type InstagramLink = { page: string; reel: boolean; direct: boolean };

export function instagramLink(url?: string | null): InstagramLink | null {
  if (!url) return null;
  try {
    const { protocol, hostname, pathname } = new URL(url);
    if (!['http:', 'https:'].includes(protocol) || !/^(?:[^.]+\.)?instagram\.com$/i.test(hostname)) return null;

    const share = /^\/share\/(?:(p|reel|reels)\/)?([\w-]{1,128})\/?$/i.exec(pathname);
    const direct = share ? null : /^(?:\/[\w.]{1,30})?\/(p|reel|reels|tv)\/([\w-]{1,64})\/?$/i.exec(pathname);
    const match = direct ?? share;
    if (!match) return null;

    const kind = match[1]?.toLowerCase();
    const reel = kind === 'reel' || kind === 'reels';
    const path = direct ? `${reel ? 'reel' : kind}/${match[2]}` : `share/${kind ? kind + '/' : ''}${match[2]}`;
    return { page: `https://www.instagram.com/${path}/`, reel, direct: !!direct };
  } catch {
    return null;
  }
}

function imageUrl(tag: string, attribute: 'content' | 'src') {
  const value = tag.match(new RegExp(`\\s${attribute}\\s*=\\s*(?:"([^"]+)"|'([^']+)')`, 'i'));
  if (!value) return null;
  try {
    const image = new URL((value[1] ?? value[2]).replace(/&amp;|&#38;|&#x26;/gi, '&'));
    return image.protocol === 'https:' && /(^|\.)(cdninstagram\.com|fbcdn\.net)$/i.test(image.hostname)
      ? image.href : null;
  } catch {
    return null;
  }
}

function coverFromHtml(html: string, embedded: boolean) {
  const tags = embedded ? html.matchAll(/<img\b[^>]*>/gi) : html.matchAll(/<meta\b[^>]*>/gi);
  for (const [tag] of tags) {
    const cover = embedded
      ? /\bclass\s*=\s*["'][^"']*\bEmbeddedMediaImage\b/i.test(tag)
      : /\b(?:property|name)\s*=\s*["'](?:og:image(?::(?:url|secure_url))?|twitter:image)["']/i.test(tag);
    if (cover) {
      const uri = imageUrl(tag, embedded ? 'src' : 'content');
      if (uri) return uri;
    }
  }
  return null;
}

type FetchPage = (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'url' | 'body'>>;

async function fetchPage(url: string, fetch: FetchPage, embedded = false) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
    const link = instagramLink(embedded ? response.url.replace(/embed\/?(?:\?.*)?$/, '') : response.url);
    if (!link?.direct || !response.ok || !response.body) {
      void response.body?.cancel().catch(() => {});
      return { link, cover: null };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let html = '';
    try {
      while (html.length < 256_000) {
        const { done, value } = await reader.read();
        if (done) break;
        html += decoder.decode(value, { stream: true });
        if (!embedded && /<\/head>/i.test(html)) break;
      }
    } finally {
      void reader.cancel().catch(() => {});
    }
    return { link, cover: coverFromHtml(embedded ? html : html.split(/<\/head>/i, 1)[0], embedded) };
  } catch {
    return { link: null, cover: null };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchInstagramCover(page: string, fetch: FetchPage) {
  const requested = instagramLink(page);
  if (!requested) return null;
  const { link, cover } = await fetchPage(requested.page, fetch);
  if (cover) return cover;
  const direct = link?.direct ? link : requested.direct ? requested : null;
  if (!direct) return null;
  if (!requested.direct) {
    const canonical = await fetchPage(direct.page, fetch);
    if (canonical.cover) return canonical.cover;
  }
  return (await fetchPage(direct.page + 'embed/', fetch, true)).cover;
}

type FetchImage = (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'headers' | 'body'>>;

export async function fetchInstagramImage(url: string, fetch: FetchImage) {
  const maxBytes = 2 * 1024 * 1024;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
    const mimeType = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
    if (!response.ok || !response.body || !mimeType || !/^image\/[\w.+-]+$/.test(mimeType)) {
      void response.body?.cancel().catch(() => {});
      return null;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) return null;
        chunks.push(value);
      }
    } finally {
      void reader.cancel().catch(() => {});
    }
    if (!size) return null;

    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return `data:${mimeType};base64,${fromByteArray(bytes)}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
