import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Clock3, ExternalLink, Share2, Trash2 } from 'lucide-react-native';
import { Action, ActionText, FileTile, Header, openReminderLink } from './components';
import { dateLabel, relativeDay, fileType, hostName, isReel, media, timeLabel, type Attachment, type Reminder } from './reminders';
import { ReminderPreview } from './ReminderPreview';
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
        <Header back title="Reminder" onClose={onClose} disabled={busy} />
        <View style={styles.when}>
          <View style={styles.grow}>
            <Text style={styles.time}>{timeLabel(dueAt)}</Text>
            <Text style={type.label}>{relativeDay(dueAt) === 'Today' ? `Today, ${new Date(dueAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}` : dateLabel(dueAt)}</Text>
          </View>
          <Clock3 size={19} color={color.brand} />
        </View>
        <Text selectable accessibilityRole="header" style={styles.title}>{title}</Text>
        {!!text && text !== title && text !== note && text.replace(/\/$/, '') !== url?.replace(/\/$/, '') &&
          <Text selectable style={type.body}>{text}</Text>}
        {!!note && note !== title && <Text selectable style={type.body}>{note}</Text>}
        <ReminderPreview attachment={attachments[0]} url={url} detail />
        {url && (
          <Pressable accessibilityRole="link" style={styles.source}
            onPress={() => openReminderLink(url)}>
            <FileTile url={url} />
            <View style={styles.grow}>
              <Text style={type.label}>{isReel(url) ? 'Open reel' : 'Open link'}</Text>
              <Text style={type.secondary}>{hostName(url)}</Text>
            </View>
            <ExternalLink size={18} color={color.brand} />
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
  when: {
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: color.mint, borderRadius: 17,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  time: { ...type.displayTime, fontSize: 30, letterSpacing: -0.9 },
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
