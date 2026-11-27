import { useEffect, useState } from 'react';
import { fetch } from 'expo/fetch';
import { Image, StyleSheet, View } from 'react-native';
import { Play } from 'lucide-react-native';
import { FileTile } from './components';
import type { Attachment } from './reminders';
import { fetchInstagramCover, instagramLink } from './instagram';
import { color } from './theme';

const requests = new Map<string, Promise<string | null>>();

function coverFor(page: string) {
  const cached = requests.get(page);
  if (cached) return cached;
  const request = fetchInstagramCover(page, fetch);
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
  const page = attachment?.previewUri ? null : (instagramLink(url)?.page ?? null);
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
