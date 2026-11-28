import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Play } from 'lucide-react-native';
import { FileTile } from './components';
import { discardReminderCover, loadReminderCover, type Reminder } from './reminders';
import { color } from './theme';

export function ReminderPreview({ reminder, detail = false, compact = false }: {
  reminder: Reminder;
  detail?: boolean;
  compact?: boolean;
}) {
  const { id, url, settledAt, attachments } = reminder;
  const attachment = attachments.find(item => item.previewUri) ?? attachments[0];
  const [result, setResult] = useState<{ id: string; uri: string }>();
  const [failed, setFailed] = useState<string>();
  const cover = settledAt === undefined && result?.id === id ? result.uri : undefined;
  const uri = attachment?.previewUri ?? cover;
  const localVideo = attachment?.previewUri && attachment.mimeType.startsWith('video/');

  useEffect(() => {
    if (attachment?.previewUri || settledAt !== undefined) return;
    let active = true;
    void loadReminderCover(reminder).then(uri => {
      if (active && uri) setResult({ id, uri });
    }).catch(() => {});
    return () => { active = false; };
  }, [reminder, attachment?.previewUri, id, settledAt]);

  if (!uri || failed === uri) {
    return detail ? null : <FileTile attachment={attachment} url={attachment ? null : url} large={!compact} iconOnly />;
  }

  return (
    <View style={[styles.preview, detail && styles.detail, compact && styles.compact]} accessible={false}>
      <Image source={{ uri }} onError={() => {
        setFailed(uri);
        if (!attachment?.previewUri) void discardReminderCover(id, uri).catch(() => {});
      }} style={styles.image} resizeMode={attachment?.mimeType === 'application/pdf' ? 'contain' : 'cover'} />
      {localVideo && <View style={[styles.play, compact && styles.compactPlay]}>
        <Play size={compact ? 8 : 13} fill={color.white} color={color.white} />
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { width: 102, height: 86, borderRadius: 10, overflow: 'hidden', backgroundColor: color.mint },
  detail: { width: '100%', height: 190, borderRadius: 13, marginTop: 7 },
  compact: { width: 44, height: 44, borderRadius: 11, flexShrink: 0 },
  image: { width: '100%', height: '100%' },
  play: {
    position: 'absolute', bottom: 6, left: 6, width: 25, height: 25, borderRadius: 13,
    backgroundColor: '#15322EDD', alignItems: 'center', justifyContent: 'center',
  },
  compactPlay: { bottom: 3, left: 3, width: 15, height: 15, borderRadius: 8 },
});
