import { useEffect, useState } from 'react';
import { CalendarDays, Check, ChevronRight, ExternalLink, Plus } from 'lucide-react-native';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Action, ActionText, FileTile, openReminderLink, reminderSource } from './components';
import { dateLabel, localDay, relativeDay, timeLabel, type Reminder } from './reminders';
import { countdownLabel } from './countdown';
import { ReminderSwipe } from './ReminderSwipe';
import { ReminderPreview } from './ReminderPreview';
import { color, type } from './theme';

export function Agenda({
  reminders, now, active, onNew, onOpen, onSettle, onDelete,
}: {
  reminders: Reminder[];
  now: number;
  active: boolean;
  onNew: () => void;
  onOpen: (id: string) => void;
  onSettle: (item: Reminder) => Promise<boolean>;
  onDelete: (item: Reminder) => Promise<boolean>;
}) {
  const upcoming = reminders.filter(item => !item.settledAt && item.dueAt > now);
  const past = reminders.filter(item => !item.settledAt && item.dueAt <= now).reverse();
  const settled = reminders.filter(item => item.settledAt !== undefined)
    .sort((a, b) => (b.settledAt ?? 0) - (a.settledAt ?? 0));
  const [focusedId, setFocusedId] = useState<string>();
  const [showSettled, setShowSettled] = useState(false);

  function toggleSection() {
    setShowSettled(value => !value);
    setFocusedId(undefined);
  }

  useEffect(() => {
    if (!active || !showSettled) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowSettled(false);
      setFocusedId(undefined);
      return true;
    });
    return () => listener.remove();
  }, [active, showSettled]);

  function renderRow(item: Reminder, past = false) {
    const focused = focusedId === item.id;
    const settle = () => onSettle(item);
    async function remove() {
      if (!await onDelete(item)) return false;
      setFocusedId(id => id === item.id ? undefined : id);
      return true;
    }
    const row = <Row item={item} now={now} past={past} focused={focused}
      onFocus={() => setFocusedId(focused ? undefined : item.id)}
      onOpen={() => onOpen(item.id)} onSettle={settle} onDelete={remove} />;
    return <ReminderSwipe key={item.id} onSettle={settle} onDelete={remove} restore={showSettled}>{row}</ReminderSwipe>;
  }
  const days = new Map<number, Reminder[]>();
  for (const item of upcoming) {
    const day = localDay(new Date(item.dueAt));
    const group = days.get(day) ?? [];
    group.push(item);
    days.set(day, group);
  }

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[type.title, styles.grow]}>{showSettled ? 'Settled' : 'Remind Later'}</Text>
          <Pressable accessibilityRole="button" onPress={toggleSection} style={styles.sectionButton}>
            {!showSettled && <Check size={16} color={color.brand} />}
            <Text style={styles.sectionButtonText}>{showSettled ? 'Reminders' : 'Settled'}</Text>
          </Pressable>
        </View>
        {showSettled ? (
          <View style={styles.section}>
            {settled.length ? settled.map(item => renderRow(item, true)) :
              <Text style={type.secondary}>No settled reminders yet</Text>}
          </View>
        ) : <>
          {!upcoming.length &&
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><CalendarDays size={24} color={color.brand} strokeWidth={1.7} /></View>
              <View style={styles.grow}>
                <Text style={type.label}>No upcoming reminders</Text>
                <Text style={type.secondary}>Add an idea or share something to Remind Later.</Text>
              </View>
            </View>}
          {[...days.entries()].map(([day, items]) => (
            <View key={day} style={styles.section}>
              <View style={styles.sectionHead}>
                <Text accessibilityRole="header" style={type.section}>{relativeDay(day, now)}</Text>
                {['Today', 'Tomorrow'].includes(relativeDay(day, now)) &&
                  <Text style={type.secondary}>{dateLabel(day)}</Text>}
              </View>
              {items.map(item => renderRow(item))}
            </View>
          ))}
          {!!past.length && <View style={styles.section}>
            <Text accessibilityRole="header" style={type.section}>Past reminders</Text>
            {past.map(item => renderRow(item, true))}
          </View>}
        </>}
      </ScrollView>
      {!showSettled && <View style={styles.footer}>
        <Action onPress={onNew}>
          <Plus strokeWidth={2.5} size={19} color={color.white} />
          <ActionText>New reminder</ActionText>
        </Action>
      </View>}
    </>
  );
}

function Row({ item, now, past, focused, onFocus, onOpen, onSettle, onDelete }: {
  item: Reminder;
  now: number;
  past: boolean;
  focused: boolean;
  onFocus: () => void;
  onOpen: () => void;
  onSettle: () => Promise<boolean>;
  onDelete: () => Promise<boolean>;
}) {
  const attachment = item.attachments[0];
  const { url } = item;
  return (
    <View style={focused ? styles.focused : styles.collapsed}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: focused }} onPress={onFocus}
        accessibilityActions={[
          { name: 'settle', label: item.settledAt === undefined ? 'Settle reminder' : 'Restore reminder' },
          { name: 'delete', label: 'Delete reminder' },
        ]}
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'settle') void onSettle();
          if (event.nativeEvent.actionName === 'delete') void onDelete();
        }}
        style={({ pressed }) => [styles.row, focused && styles.focusedRow, pressed && styles.dimmed]}>
        {!focused && (attachment || url)
          ? <ReminderPreview reminder={item} compact />
          : <FileTile attachment={attachment} url={attachment ? null : url} idea={!url && !attachment} iconOnly />}
        <View style={styles.grow}>
          <Text numberOfLines={2} style={[type.label, focused && styles.focusedText]}>{item.title}</Text>
          <Text numberOfLines={1} style={[type.secondary, focused && styles.focusedSecondary]}>{reminderSource(item)}</Text>
        </View>
        <View style={styles.rowTime}>
          <Text style={[type.time, styles.alignEnd, focused && styles.focusedText]}>{timeLabel(item.dueAt)}</Text>
          <Text style={[type.secondary, styles.countdown, focused && styles.focusedSecondary]}>
            {item.settledAt === undefined ? countdownLabel(item.dueAt, now) : 'Settled'}
          </Text>
          {past && <Text style={[type.secondary, styles.alignEnd, focused && styles.focusedSecondary]}>{dateLabel(item.dueAt)}</Text>}
        </View>
      </Pressable>
      {focused && <View style={styles.focusedBody}>
        {(attachment || url) ? <ReminderPreview reminder={item} /> : <View style={styles.grow} />}
        <View style={styles.controls}>
          {url && <Pressable accessibilityRole="link" accessibilityLabel="Open link" onPress={() => openReminderLink(url)}
            style={({ pressed }) => [styles.control, pressed && styles.dimmed]}>
            <ExternalLink size={18} color={color.white} />
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel="View reminder details" onPress={onOpen}
            style={({ pressed }) => [styles.control, styles.details, pressed && styles.dimmed]}>
            <ChevronRight size={21} color={color.brand} />
          </Pressable>
        </View>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 22, paddingTop: 13, paddingBottom: 20 },
  grow: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionButton: {
    flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44,
    paddingHorizontal: 10, borderRadius: 11, backgroundColor: color.mint,
  },
  sectionButtonText: { color: color.brand, fontSize: 14, fontWeight: '700' },
  section: { marginTop: 24 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 9, gap: 10 },
  collapsed: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.edge },
  focused: { backgroundColor: color.brand, borderRadius: 16, padding: 12, marginVertical: 5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 65, paddingVertical: 8 },
  focusedRow: { minHeight: 44, paddingVertical: 0 },
  focusedText: { color: color.white },
  focusedSecondary: { color: '#C4E2D9' },
  focusedBody: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, marginTop: 12 },
  controls: { flexDirection: 'row', gap: 8 },
  control: {
    width: 46, height: 46, alignItems: 'center', justifyContent: 'center',
    borderRadius: 11, borderWidth: 1, borderColor: '#78A297',
  },
  details: { backgroundColor: color.mint, borderColor: color.mint },
  rowTime: { maxWidth: '43%', paddingRight: 8 },
  countdown: { textAlign: 'right', fontSize: 12, lineHeight: 16, marginTop: 2 },
  alignEnd: { textAlign: 'right' },
  dimmed: { opacity: 0.72 },
  empty: {
    marginTop: 25, borderRadius: 17, backgroundColor: color.mint, minHeight: 93, padding: 14,
    flexDirection: 'row', gap: 13, alignItems: 'center',
  },
  emptyIcon: { backgroundColor: color.paper, padding: 10, borderRadius: 12 },
  footer: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12 },
});
