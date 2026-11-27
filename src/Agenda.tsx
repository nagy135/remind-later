import { CalendarDays, Plus } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Action, ActionText, FileTile, reminderSource } from './components';
import { dateLabel, localDay, relativeDay, timeLabel, type Reminder } from './reminders';
import { color, type } from './theme';

export function Agenda({
  reminders, now, onNew, onOpen,
}: {
  reminders: Reminder[];
  now: number;
  onNew: () => void;
  onOpen: (id: string) => void;
}) {
  const upcoming = reminders.filter(item => item.dueAt > now);
  const past = reminders.filter(item => item.dueAt <= now).reverse();
  const featured = upcoming[0];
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
        <Text accessibilityRole="header" style={type.title}>Remind Later</Text>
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
            {items.map(item => item === featured
              ? <Featured key={item.id} item={item} onPress={() => onOpen(item.id)} />
              : <Row key={item.id} item={item} onPress={() => onOpen(item.id)} />)}
          </View>
        ))}
        {!!past.length && <View style={styles.section}>
          <Text accessibilityRole="header" style={type.section}>Past reminders</Text>
          {past.map(item => <Row key={item.id} item={item} past onPress={() => onOpen(item.id)} />)}
        </View>}
      </ScrollView>
      <View style={styles.footer}>
        <Action onPress={onNew}>
          <Plus strokeWidth={2.5} size={19} color={color.white} />
          <ActionText>New reminder</ActionText>
        </Action>
      </View>
    </>
  );
}

function Featured({ item, onPress }: { item: Reminder; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.featured, pressed && styles.dimmed]}>
      <View pointerEvents="none" style={[styles.ring, styles.outerRing]} />
      <View pointerEvents="none" style={[styles.ring, styles.innerRing]} />
      <View style={styles.grow}>
        <Text style={styles.featureTime}>{timeLabel(item.dueAt)}</Text>
        <View style={styles.featureIdentity}>
          {!item.attachments.length && <FileTile url={item.url} idea={!item.url} />}
          <View style={styles.grow}>
            <Text style={styles.featureTitle} numberOfLines={2}>{item.title}</Text>
            <Text style={styles.featureSource} numberOfLines={1}>{reminderSource(item)}</Text>
          </View>
        </View>
      </View>
      {!!item.attachments.length && <FileTile attachment={item.attachments[0]} large />}
    </Pressable>
  );
}

function Row({ item, past, onPress }: { item: Reminder; past?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.dimmed]}>
      <FileTile attachment={item.attachments[0]} url={item.attachments.length ? null : item.url} idea={!item.url && !item.attachments.length} />
      <View style={styles.grow}>
        <Text numberOfLines={2} style={type.label}>{item.title}</Text>
        <Text numberOfLines={1} style={type.secondary}>{reminderSource(item)}</Text>
      </View>
      <View style={styles.rowTime}>
        <Text style={[type.time, styles.alignEnd]}>{timeLabel(item.dueAt)}</Text>
        {!!past && <Text style={[type.secondary, styles.alignEnd]}>{dateLabel(item.dueAt)}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 22, paddingTop: 13, paddingBottom: 20 },
  grow: { flex: 1 },
  section: { marginTop: 24 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 9, gap: 10 },
  featured: {
    overflow: 'hidden', backgroundColor: color.brand, borderRadius: 17, minHeight: 123,
    paddingVertical: 12, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  ring: {
    position: 'absolute', borderWidth: 1, borderColor: '#DBEFE733', borderRadius: 90,
    right: -58, top: -87, height: 168, width: 168,
  },
  outerRing: { height: 190, width: 190, borderRadius: 100 },
  innerRing: { right: -51 },
  featureTime: {
    fontSize: 38, fontWeight: '800', letterSpacing: -1.65, color: color.white,
    fontVariant: ['tabular-nums'], marginBottom: 5,
  },
  featureIdentity: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  featureTitle: { color: color.white, fontSize: 15, fontWeight: '700' },
  featureSource: { color: '#C4E2D9', fontSize: 13, marginTop: 2 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 65, paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.edge,
  },
  rowTime: { maxWidth: '35%' },
  alignEnd: { textAlign: 'right' },
  dimmed: { opacity: 0.72 },
  empty: {
    marginTop: 25, borderRadius: 17, backgroundColor: color.mint, minHeight: 93, padding: 14,
    flexDirection: 'row', gap: 13, alignItems: 'center',
  },
  emptyIcon: { backgroundColor: color.paper, padding: 10, borderRadius: 12 },
  footer: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12 },
});
