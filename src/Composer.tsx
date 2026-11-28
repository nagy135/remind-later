import { useEffect, useState } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import * as DocumentPicker from 'expo-document-picker';
import { CalendarDays, Check, ChevronRight, Clock3, Link2, Paperclip, X } from 'lucide-react-native';
import { Action, ActionText, FileTile, Header } from './components';
import {
  dateLabel, fileType, findUrl, hostName, isReel, media, relativeDay, removeAttachments,
  shorten, timeLabel, type Attachment, type Draft, type Reminder,
} from './reminders';
import { timeChoices } from './schedule';
import { color, type } from './theme';

export function Composer({
  draft, busy, exact, active, onDiscard, onSave,
}: {
  draft: Draft;
  busy: boolean;
  exact: boolean;
  active: boolean;
  onDiscard: () => void;
  onSave: (reminder: Reminder) => void;
}) {
  const [choices] = useState(() => timeChoices(new Date()));
  const [selection, setSelection] = useState<{ key: string; date: Date }>(
    () => choices[0].date.getTime() > Date.now() ? choices[0] : choices[1],
  );
  const [text, setText] = useState(draft.text);
  const [note, setNote] = useState('');
  const [attachments, setAttachments] = useState(draft.attachments);
  const [importing, setImporting] = useState(false);
  const [failed, setFailed] = useState(draft.failed ?? 0);
  const locked = busy || importing;
  const url = findUrl(text);
  const urlName = url && (isReel(url) ? 'Instagram Reel' : hostName(url));
  const day = relativeDay(selection.date);
  const dayLabel = day === 'Today' || day === 'Tomorrow'
    ? `${day}, ${selection.date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`
    : dateLabel(selection.date);

  function chooseTime(key: string, value: Date) {
    DateTimePickerAndroid.open({
      value,
      mode: 'time',
      onChange: (event, clock) => {
        if (event.type !== 'set' || !clock) return;
        const date = new Date(value);
        date.setHours(clock.getHours(), clock.getMinutes(), 0, 0);
        if (date.getTime() <= Date.now()) {
          Alert.alert('Choose a future time');
          return;
        }
        setSelection({ key, date });
      },
    });
  }

  function chooseCustom() {
    const now = new Date();
    DateTimePickerAndroid.open({
      value: selection.date > now ? selection.date : now,
      mode: 'date',
      minimumDate: now,
      onChange: (dateEvent, day) => {
        if (dateEvent.type !== 'set' || !day) return;
        day.setHours(selection.date.getHours(), selection.date.getMinutes(), 0, 0);
        chooseTime('custom', day);
      },
    });
  }

  async function attach() {
    setImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: false });
      if (result.canceled) return;
      const imported = await Promise.allSettled(result.assets.map(asset =>
        media.importFile(asset.uri, asset.name, asset.mimeType),
      ));
      setAttachments(current => [...current, ...imported.flatMap(item =>
        item.status === 'fulfilled' ? [item.value] : [],
      )]);
      const failures = imported.filter(item => item.status === 'rejected').length;
      if (failures) setFailed(value => value + failures);
    } catch {
      Alert.alert('Couldn’t attach files', 'Try choosing the files again.');
    } finally {
      setImporting(false);
    }
  }

  function discard() {
    if (locked) return;
    if (text.trim() || note.trim() || attachments.length) {
      Alert.alert('Discard this reminder?', undefined, [
        { text: 'Keep editing', style: 'cancel' },
        { text: 'Discard', style: 'destructive', onPress: () => {
          removeAttachments(attachments);
          onDiscard();
        } },
      ]);
    } else {
      onDiscard();
    }
  }

  useEffect(() => {
    if (!active) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      discard();
      return true;
    });
    return () => listener.remove();
  });

  function submit() {
    if (selection.date.getTime() <= Date.now()) {
      Alert.alert('Choose a future time');
      return;
    }
    const sharedCaption = draft.shared && url ? text.replace(/https?:\/\/\S+/gi, '').trim() : text.trim();
    const baseTitle = sharedCaption || note.trim() || urlName || attachments[0]?.name || '';
    onSave({
      id: draft.id,
      title: shorten(baseTitle, 110),
      text: text.trim(),
      note: note.trim(),
      url,
      attachments,
      dueAt: selection.date.getTime(),
    });
  }

  return (
    <>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <Header title="Set reminder" onClose={discard} disabled={locked} />
        {draft.shared && urlName && (
          <View style={styles.source}>
            <FileTile url={url} />
            <View style={styles.grow}>
              <Text style={type.label} numberOfLines={1}>{urlName}</Text>
              <Text style={type.secondary} numberOfLines={1}>{url?.replace(/^https?:\/\/(www\.)?/, '')}</Text>
            </View>
            <Link2 size={18} color={color.faded} />
          </View>
        )}
        {(!draft.shared || (!url && !!draft.text)) && (
          <TextInput
            accessibilityLabel={draft.shared ? 'Shared text' : 'Idea'}
            placeholder="Write an idea…"
            placeholderTextColor={color.faded}
            value={text}
            onChangeText={setText}
            editable={!locked}
            multiline
            textAlignVertical="top"
            style={styles.idea}
          />
        )}
        {attachments.map(attachment => (
          <View style={styles.source} key={attachment.id}>
            <FileTile attachment={attachment} />
            <View style={styles.grow}>
              <Text style={type.label} numberOfLines={1}>{attachment.name}</Text>
              <Text style={type.secondary}>{fileType(attachment)}</Text>
            </View>
            <Pressable
              accessibilityRole="button" accessibilityLabel={`Remove ${attachment.name}`}
              hitSlop={12} disabled={locked} onPress={() => {
                setAttachments(current => current.filter(item => item.id !== attachment.id));
                removeAttachments([attachment]);
              }}
            >
              <X size={18} color={color.faded} />
            </Pressable>
          </View>
        ))}
        {!!failed && <Text style={styles.problem} accessibilityLiveRegion="polite">
          {failed === 1 ? 'One attachment couldn’t be imported.' : `${failed} attachments couldn’t be imported.`}
        </Text>}
        {draft.shared && !url && !draft.text && !attachments.length && !failed &&
          <Text style={styles.problem}>The other app didn’t send any usable content.</Text>}
        <Pressable accessibilityRole="button" accessibilityLabel={`Change time, ${timeLabel(selection.date)}, ${dayLabel}`}
          disabled={locked} onPress={() => chooseTime(selection.key, selection.date)} style={styles.selected}>
          <View style={styles.grow}>
            <Text style={type.displayTime}>{timeLabel(selection.date)}</Text>
            <Text style={styles.selectedDay}>
              {dayLabel}
            </Text>
          </View>
          <View style={styles.changeTime}>
            <Clock3 size={19} color={color.brand} strokeWidth={1.65} />
            <Text style={styles.toolText}>Change time</Text>
          </View>
        </Pressable>
        {choices.map(choice => {
          const active = selection.key === choice.key;
          return (
            <Pressable
              key={choice.key}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              disabled={locked}
              onPress={() => setSelection(choice)}
              style={({ pressed }) => [styles.choice, (active || pressed) && styles.active]}
            >
              {active && <Check size={16} color={color.brand} />}
              <Text style={[type.label, styles.grow]}>{choice.label}</Text>
              <Text style={styles.choiceTime}>{timeLabel(active ? selection.date : choice.date)}</Text>
            </Pressable>
          );
        })}
        <Pressable accessibilityRole="button" disabled={locked} onPress={chooseCustom}
          style={({ pressed }) => [styles.choice, styles.custom, pressed && styles.active]}>
          <CalendarDays size={18} color={color.brand} />
          <Text style={[type.label, styles.grow]}>Choose date & time</Text>
          <ChevronRight size={18} color={color.faded} />
        </Pressable>
        <View style={styles.tools}>
          <Pressable accessibilityRole="button" disabled={locked} onPress={() => void attach()} style={styles.attach}>
            <Paperclip size={18} color={color.brand} />
            <Text style={styles.toolText}>{importing ? 'Importing…' : 'Attach file'}</Text>
          </Pressable>
          {draft.shared && <TextInput
            placeholder="Add a note" placeholderTextColor={color.faded} accessibilityLabel="Add a note"
            value={note} onChangeText={setNote} editable={!locked} style={styles.note} maxLength={1000}
          />}
        </View>
        {!exact && <Pressable accessibilityRole="button" disabled={locked} onPress={() => {
          void media.openAlarmSettings().catch(() => Alert.alert('Couldn’t open alarm settings'));
        }} style={styles.alarm}>
          <Text style={type.secondary}>Reminders may arrive late. <Text style={styles.toolText}>Enable precise timing</Text></Text>
        </Pressable>}
      </ScrollView>
      <View style={styles.footer}>
        <Action peach busy={busy} disabled={importing || (!text.trim() && !attachments.length)} onPress={submit}>
          <ActionText peach>Save reminder</ActionText>
        </Action>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 22, paddingTop: 14, paddingBottom: 20 },
  source: {
    minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 9, paddingRight: 14,
    marginBottom: 10, borderWidth: 1, borderColor: color.edge, borderRadius: 14, backgroundColor: color.white,
  },
  grow: { flex: 1 },
  idea: {
    color: color.ink, minHeight: 100, fontSize: 17, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 10,
    backgroundColor: color.white, borderColor: color.edge, borderWidth: 1, borderRadius: 14,
  },
  problem: { color: color.danger, fontSize: 14, marginBottom: 10 },
  selected: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16,
    backgroundColor: color.mint, borderRadius: 17, marginTop: 4, marginBottom: 10,
  },
  selectedDay: { color: color.brand, fontWeight: '700', fontSize: 14 },
  changeTime: { alignItems: 'center', gap: 4 },
  choice: {
    flexDirection: 'row', minHeight: 47, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 8,
    alignItems: 'center', gap: 9, marginBottom: 2,
  },
  active: { backgroundColor: color.selected },
  choiceTime: { ...type.secondary, fontWeight: '700', fontVariant: ['tabular-nums'] },
  custom: { borderWidth: 1, borderColor: color.edge, marginTop: 7 },
  tools: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 9, columnGap: 12 },
  attach: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 7, paddingHorizontal: 7 },
  toolText: { color: color.brand, fontSize: 14, fontWeight: '700' },
  note: { flexGrow: 1, minWidth: 100, borderBottomWidth: 1, borderColor: color.edge, paddingHorizontal: 6,
    color: color.ink, minHeight: 44, fontSize: 14 },
  alarm: { paddingHorizontal: 7, paddingVertical: 8, marginTop: 3 },
  footer: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12 },
});
