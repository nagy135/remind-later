import { useEffect, useState } from 'react';
import { fetch } from 'expo/fetch';
import { Image, StyleSheet, View } from 'react-native';
import { Play } from 'lucide-react-native';
import { FileTile } from './components';
import type { Attachment } from './reminders';
import { color } from './theme';

const requests = new Map<string, Promise<string | null>>();

function instagramPage(url?: string | null) {
  if (!url) return null;
  const { hostname, pathname } = new URL(url);
  if (hostname !== 'instagram.com' && !hostname.endsWith('.instagram.com')) return null;
  const match = /^\/(p|reel|reels|tv)\/([\w-]{1,64})\/?$/i.exec(pathname);
  if (!match) return null;
  const kind = match[1].toLowerCase();
  return `https://www.instagram.com/${kind === 'reels' ? 'reel' : kind}/${match[2]}/`;
}

async function fetchCover(page: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch(page, { signal: controller.signal, credentials: 'omit' });
    if (!response.ok || !response.body) return null;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let head = '';
    // Preview metadata belongs in the document head. Bound how much HTML we inspect.
    try {
      while (head.length < 256_000 && !head.includes('</head>')) {
        const { done, value } = await reader.read();
        if (done) break;
        head += decoder.decode(value, { stream: true });
      }
    } finally {
      void reader.cancel().catch(() => {});
    }
    const meta = head.split(/<\/head>/i, 1)[0].match(/<meta\b[^>]*\bproperty\s*=\s*["']og:image["'][^>]*>/i);
    const content = meta?.[0].match(/\bcontent\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    if (!content) return null;
    const image = new URL((content[1] ?? content[2]).replace(/&amp;|&#38;/gi, '&'));
    if (image.protocol !== 'https:' || !/(^|\.)(cdninstagram\.com|fbcdn\.net)$/i.test(image.hostname)) return null;
    return image.href;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function coverFor(page: string) {
  const cached = requests.get(page);
  if (cached) return cached;
  const request = fetchCover(page);
  if (requests.size >= 32) {
    const oldest = requests.keys().next().value;
    if (oldest) requests.delete(oldest);
  }
  requests.set(page, request);
  void request.then(cover => {
    if (!cover && requests.get(page) === request) requests.delete(page);
  });
  return request;
}

export function ReminderPreview({ attachment, url, detail = false }: {
  attachment?: Attachment;
  url?: string | null;
  detail?: boolean;
}) {
  const page = attachment?.previewUri ? null : instagramPage(url);
  const [result, setResult] = useState<{ page: string; uri: string }>();
  const [failed, setFailed] = useState<string>();
  const uri = attachment?.previewUri ?? (result?.page === page ? result.uri : undefined);
  const localVideo = attachment?.previewUri && attachment.mimeType.startsWith('video/');

  useEffect(() => {
    if (!page) return;
    let active = true;
    void coverFor(page).then(uri => {
      if (active && uri) setResult({ page, uri });
    });
    return () => { active = false; };
  }, [page]);

  if (!uri || failed === uri) {
    return detail ? null : <FileTile attachment={attachment} url={attachment ? null : url} large iconOnly />;
  }

  return (
    <View style={[styles.preview, detail && styles.detail]} accessible={false}>
      <Image source={{ uri }} onError={() => {
        setFailed(uri);
        if (page) requests.delete(page);
      }} style={styles.image} resizeMode={attachment?.mimeType === 'application/pdf' ? 'contain' : 'cover'} />
      {localVideo && <View style={styles.play}>
        <Play size={13} fill={color.white} color={color.white} />
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { width: 102, height: 86, borderRadius: 10, overflow: 'hidden', backgroundColor: color.mint },
  detail: { width: '100%', height: 190, borderRadius: 13, marginTop: 7 },
  image: { width: '100%', height: '100%' },
  play: {
    position: 'absolute', bottom: 6, left: 6, width: 25, height: 25, borderRadius: 13,
    backgroundColor: '#15322EDD', alignItems: 'center', justifyContent: 'center',
  },
});
