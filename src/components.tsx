import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, AudioLines, Clapperboard, FileText, ImageIcon, Lightbulb, Link2, Video, X } from 'lucide-react-native';
import { fileType, hostName, isReel, type Attachment, type Reminder } from './reminders';
import { color, type } from './theme';

export function Action({
  children, onPress, peach = false, busy = false, disabled = false,
}: {
  children: ReactNode;
  onPress: () => void;
  peach?: boolean;
  busy?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.action, peach && styles.peach, (pressed || disabled) && styles.dimmed,
      ]}
    >
      {busy ? <ActivityIndicator color={peach ? color.peachInk : color.white} /> : children}
    </Pressable>
  );
}

export function ActionText({ children, peach = false }: { children: string; peach?: boolean }) {
  return <Text style={[styles.actionText, peach && styles.peachText]}>{children}</Text>;
}

export function Header({ title, onClose, disabled, back = false }: {
  title: string;
  onClose: () => void;
  disabled?: boolean;
  back?: boolean;
}) {
  const Icon = back ? ArrowLeft : X;
  return (
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={back ? 'Back' : 'Close'} disabled={disabled}
        hitSlop={5} onPress={onClose} style={styles.close}>
        <Icon size={21} color={color.ink} />
      </Pressable>
      <Text accessibilityRole="header" style={type.screenTitle}>{title}</Text>
    </View>
  );
}

export function openReminderLink(url: string) {
  void Linking.openURL(url).catch(() => Alert.alert('Couldn’t open this link'));
}

export function FileTile({
  attachment, url, idea = false, large = false, iconOnly = false,
}: {
  attachment?: Attachment;
  url?: string | null;
  idea?: boolean;
  large?: boolean;
  iconOnly?: boolean;
}) {
  const [failedPreview, setFailedPreview] = useState<string | null>(null);
  const mime = attachment?.mimeType;
  const reel = isReel(url);
  const Glyph = reel ? Clapperboard
    : url ? Link2
      : idea ? Lightbulb
        : mime?.startsWith('image/') ? ImageIcon
          : mime?.startsWith('video/') ? Video
            : mime?.startsWith('audio/') ? AudioLines : FileText;
  const size = large ? 82 : 44;
  const preview = attachment?.previewUri;
  const canPreview = !iconOnly && preview && failedPreview !== preview;
  return (
    <View
      accessible={false}
      style={[
        styles.tile, { width: size, height: large && mime === 'application/pdf' ? 94 : size },
        reel && styles.peach, idea && styles.gold, mime === 'application/pdf' && styles.blue,
      ]}
    >
      {canPreview
        ? <Image source={{ uri: preview }} style={styles.image} onError={() => setFailedPreview(preview)}
            resizeMode={mime === 'application/pdf' ? 'contain' : 'cover'} />
        : <>
            <Glyph size={large ? 27 : 19} strokeWidth={1.8} color={reel ? color.peachInk : color.brand} />
            {large && attachment && <Text numberOfLines={1} style={styles.fileType}>{fileType(attachment)}</Text>}
          </>}
    </View>
  );
}

export function reminderSource(item: Reminder) {
  const first = item.attachments[0];
  if (first) {
    const count = item.attachments.length;
    return count > 1 ? `${count} attachments` : fileType(first);
  }
  if (!item.url) return 'Idea';
  if (!isReel(item.url)) return 'Link';
  return item.title === 'Instagram Reel' ? hostName(item.url) : 'Instagram Reel';
}

const styles = StyleSheet.create({
  action: {
    minHeight: 54, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 9, borderRadius: 15, backgroundColor: color.brand,
  },
  dimmed: { opacity: 0.68 },
  actionText: { color: color.white, fontWeight: '800', fontSize: 16, textAlign: 'center' },
  peach: { backgroundColor: color.peach },
  peachText: { color: color.peachInk },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  close: {
    width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: color.edge,
    alignItems: 'center', justifyContent: 'center',
  },
  tile: {
    flexShrink: 0, backgroundColor: color.mint, overflow: 'hidden', borderRadius: 11,
    alignItems: 'center', justifyContent: 'center', gap: 4,
  },
  gold: { backgroundColor: color.paleGold },
  blue: { backgroundColor: color.paleBlue },
  image: { width: '100%', height: '100%' },
  fileType: { fontSize: 11, fontWeight: '700', color: color.brand, maxWidth: '90%' },
});
