import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, Linking, StyleSheet, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Agenda } from './src/Agenda';
import { Composer } from './src/Composer';
import { ReminderDetails } from './src/ReminderDetails';
import {
  deleteReminder, loadReminders, media, prepareNotifications, refreshSchedules, restoreReminder, saveReminder, settleReminder,
  type Draft, type Reminder,
} from './src/reminders';
import { color, type } from './src/theme';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <RemindLater />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function RemindLater() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [now, setNow] = useState(Date.now);
  const [exact, setExact] = useState(() => media.canScheduleExactly());
  const [initialImport, setInitialImport] = useState(true);
  const [databaseError, setDatabaseError] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const draft = drafts[0];
  const selected = reminders.find(item => item.id === selectedId);

  useEffect(() => {
    try {
      const items = loadReminders();
      setReminders(items);
      void refreshSchedules().catch(() => {});
    } catch {
      setDatabaseError(true);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let draining = false;
    let requested = false;
    async function drain() {
      requested = true;
      if (draining) return;
      draining = true;
      try {
        while (mounted && requested) {
          requested = false;
          let share = await media.takeShare();
          while (mounted && share) {
            const { text, attachments, failed } = share;
            setSelectedId(undefined);
            setDrafts(items => [...items, {
              id: randomUUID(), shared: true, text: text ?? '', attachments, failed,
            }]);
            share = await media.takeShare();
          }
        }
      } catch {
        if (mounted) Alert.alert('Couldn’t import shared content', 'Try sharing it again.');
      } finally {
        draining = false;
        if (mounted) setInitialImport(false);
      }
    }
    const listener = media.addListener('onShare', () => void drain());
    void drain();
    return () => {
      mounted = false;
      listener.remove();
    };
  }, []);

  useEffect(() => {
    const onResponse = ({ notification }: Notifications.NotificationResponse) => {
      const id = notification.request.content.data?.reminderId;
      if (typeof id === 'string') setSelectedId(id);
      void Notifications.clearLastNotificationResponseAsync().catch(() => {});
    };
    const response = Notifications.getLastNotificationResponse();
    if (response) onResponse(response);
    const listener = Notifications.addNotificationResponseReceivedListener(onResponse);
    return () => listener.remove();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') {
        setNow(Date.now());
        const canSchedule = media.canScheduleExactly();
        if (canSchedule !== exact) {
          setExact(canSchedule);
          void refreshSchedules().catch(() => {});
        }
      }
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, [exact]);

  useEffect(() => {
    if (!selected) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busyRef.current) setSelectedId(undefined);
      return true;
    });
    return () => listener.remove();
  }, [selected]);

  function closeDraft() {
    setDrafts(items => items.slice(1));
  }

  async function save(item: Reminder) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const channel = await prepareNotifications();
      let permission = await Notifications.getPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) {
        permission = await Notifications.requestPermissionsAsync();
      }
      if (!permission.granted || channel?.importance === Notifications.AndroidImportance.NONE) {
        Alert.alert('Allow reminder notifications', 'Turn on notifications to save this reminder.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open settings', onPress: () => void Linking.openSettings() },
        ]);
        return;
      }
      if (item.dueAt <= Date.now()) {
        Alert.alert('Choose a future time');
        return;
      }
      await saveReminder(item);
      setReminders(items => [...items, item].sort((a, b) => a.dueAt - b.dueAt));
      setNow(Date.now());
      closeDraft();
    } catch {
      Alert.alert('Couldn’t save the reminder', 'Try saving it again.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function settle(item: Reminder) {
    if (busyRef.current) return false;
    busyRef.current = true;
    const restoring = item.settledAt !== undefined;
    try {
      const updated = await (restoring ? restoreReminder(item) : settleReminder(item));
      setReminders(items => items.map(reminder => reminder.id === item.id ? updated : reminder));
      setNow(Date.now());
      return true;
    } catch {
      Alert.alert(restoring ? 'Couldn’t restore the reminder' : 'Couldn’t settle the reminder', 'Try again.');
      return false;
    } finally {
      busyRef.current = false;
    }
  }

  async function remove(item: Reminder) {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    try {
      await deleteReminder(item);
      setReminders(items => items.filter(reminder => reminder.id !== item.id));
      setSelectedId(id => id === item.id ? undefined : id);
      return true;
    } catch {
      Alert.alert('Couldn’t delete the reminder', 'Try deleting it again.');
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (databaseError) {
    return <View style={styles.center}><Text style={type.body}>Couldn’t open your reminders. Restart the app to try again.</Text></View>;
  }
  if (initialImport && !draft) {
    return <View style={styles.center}><ActivityIndicator accessibilityLabel="Opening reminders" color={color.brand} /></View>;
  }
  return (
    <>
      {draft && <View style={selected ? styles.hidden : styles.panel}>
        <Composer key={draft.id} draft={draft} busy={busy} exact={exact} active={!selected}
          onDiscard={closeDraft} onSave={item => void save(item)} />
      </View>}
      {!draft && <View style={selected ? styles.hidden : styles.panel}>
        <Agenda reminders={reminders} now={now} active={!selected} onSettle={settle} onDelete={remove} onOpen={setSelectedId} onNew={() =>
          setDrafts(items => [...items, { id: randomUUID(), shared: false, text: '', attachments: [] }])} />
      </View>}
      {selected && <ReminderDetails reminder={selected} busy={busy} onClose={() => setSelectedId(undefined)}
        onDelete={() => void remove(selected)} />}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  panel: { flex: 1 },
  hidden: { display: 'none' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 },
});
