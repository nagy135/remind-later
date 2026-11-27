import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ArrowUpRight, Share2, Trash2 } from 'lucide-react-native';
import { Action, ActionText, FileTile, Header } from './components';
import { dateLabel, fileType, hostName, isReel, media, timeLabel, type Attachment, type Reminder } from './reminders';
import { color, type } from './theme';

export function ReminderDetails({
  reminder, busy, onClose, onDelete,
}: {
  reminder: Reminder;
  busy: boolean;
  onClose: () => void;
  onDelete: () => void;
}) {
  const { title, url, text, note, dueAt, attachments } = reminder;

  function openFile(item: Attachment, share = false) {
    void media.openAttachment(item.id, item.name, item.mimeType, share).catch(() => {
      if (share) Alert.alert('Couldn’t share this file');
      else Alert.alert('Couldn’t open this file', 'You can try sending it to another app.', [
        { text: 'Close', style: 'cancel' },
        { text: 'Share file', onPress: () => openFile(item, true) },
      ]);
    });
  }

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <Header title="Reminder" onClose={onClose} disabled={busy} />
        <View style={styles.when}>
          <Text style={type.displayTime}>{timeLabel(dueAt)}</Text>
          <Text style={type.label}>{dateLabel(dueAt)}</Text>
        </View>
        <Text selectable accessibilityRole="header" style={styles.title}>{title}</Text>
        {!!text && text !== title && text !== note && text.replace(/\/$/, '') !== url?.replace(/\/$/, '') &&
          <Text selectable style={type.body}>{text}</Text>}
        {!!note && note !== title && <Text selectable style={type.body}>{note}</Text>}
        {url && (
          <Pressable accessibilityRole="link" style={styles.source}
            onPress={() => void Linking.openURL(url).catch(() => Alert.alert('Couldn’t open this link'))}>
            <FileTile url={url} />
            <View style={styles.grow}>
              <Text style={type.label}>{isReel(url) ? 'Open reel' : 'Open link'}</Text>
              <Text style={type.secondary}>{hostName(url)}</Text>
            </View>
            <ArrowUpRight size={20} color={color.brand} />
          </Pressable>
        )}
        {attachments.map(item => (
          <View key={item.id} style={styles.source}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Open ${item.name}`}
              style={styles.file} onPress={() => openFile(item)}>
              <FileTile attachment={item} large />
              <View style={styles.grow}>
                <Text numberOfLines={2} style={type.label}>{item.name}</Text>
                <Text style={type.secondary}>{fileType(item)}</Text>
              </View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Share ${item.name}`}
              onPress={() => openFile(item, true)} hitSlop={8} style={styles.share}>
              <Share2 size={20} color={color.brand} />
            </Pressable>
          </View>
        ))}
      </ScrollView>
      <View style={styles.footer}>
        <Action peach busy={busy} onPress={() => Alert.alert('Delete this reminder?', undefined, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: onDelete },
        ])}>
          <Trash2 size={18} color={color.peachInk} />
          <ActionText peach>Delete reminder</ActionText>
        </Action>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 20 },
  when: { paddingHorizontal: 16, paddingVertical: 12, backgroundColor: color.mint, borderRadius: 17 },
  title: { ...type.screenTitle, marginTop: 18, marginBottom: 10 },
  source: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 9, paddingRight: 14,
    marginTop: 13, borderWidth: 1, borderColor: color.edge, borderRadius: 14, backgroundColor: color.white,
  },
  grow: { flex: 1 },
  file: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  share: { padding: 8 },
  footer: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12 },
});
