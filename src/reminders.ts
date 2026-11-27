import { instagramLink } from './instagram';
import * as Notifications from 'expo-notifications';
import { openDatabaseSync } from 'expo-sqlite';
import { requireNativeModule, type NativeModule } from 'expo';

export type Attachment = {
  id: string;
  name: string;
  mimeType: string;
  previewUri: string | null;
};

export type Draft = {
  id: string;
  shared: boolean;
  text: string;
  attachments: Attachment[];
  failed?: number;
};

export type Reminder = {
  id: string;
  title: string;
  text: string;
  note: string;
  url: string | null;
  attachments: Attachment[];
  dueAt: number;
  settledAt?: number;
};

type Share = { text: string | null; attachments: Attachment[]; failed: number };

type MediaModule = InstanceType<NativeModule<{ onShare: () => void }>> & {
  takeShare(): Promise<Share | null>;
  importFile(uri: string, name: string, mimeType?: string): Promise<Attachment>;
  deleteAttachment(id: string): Promise<boolean>;
  openAttachment(id: string, name: string, mimeType: string, share: boolean): Promise<void>;
  canScheduleExactly(): boolean;
  openAlarmSettings(): Promise<void>;
};

export const media = requireNativeModule<MediaModule>('RemindMedia');

let database: ReturnType<typeof openDatabaseSync> | undefined;
let operations: Promise<unknown> = Promise.resolve();

function serialize<T>(operation: () => Promise<T>) {
  const result = operations.then(operation);
  operations = result.catch(() => {});
  return result;
}

function getDatabase() {
  if (!database) {
    const db = openDatabaseSync('reminders.db');
    db.execSync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS reminders (
        id TEXT PRIMARY KEY,
        due_at INTEGER NOT NULL,
        data TEXT NOT NULL
      );
    `);
    database = db;
  }
  return database;
}

export function loadReminders(): Reminder[] {
  return getDatabase()
    .getAllSync<{ data: string }>('SELECT data FROM reminders ORDER BY due_at')
    .map(row => JSON.parse(row.data) as Reminder);
}

export function saveReminder(reminder: Reminder) {
  return serialize(() => saveAndSchedule(reminder));
}

async function saveAndSchedule(reminder: Reminder) {
  const db = getDatabase();
  db.runSync(
    'INSERT INTO reminders (id, due_at, data) VALUES (?, ?, ?)',
    reminder.id,
    reminder.dueAt,
    JSON.stringify(reminder),
  );
  try {
    await scheduleReminder(reminder);
  } catch (error) {
    db.runSync('DELETE FROM reminders WHERE id = ?', reminder.id);
    await Notifications.cancelScheduledNotificationAsync(reminder.id).catch(() => {});
    throw error;
  }
}

export function settleReminder(reminder: Reminder) {
  return serialize(async () => {
    const settled = { ...reminder, settledAt: Date.now() };
    const db = getDatabase();
    await Notifications.cancelScheduledNotificationAsync(reminder.id);
    try {
      db.runSync('UPDATE reminders SET data = ? WHERE id = ?', JSON.stringify(settled), reminder.id);
    } catch (error) {
      if (!reminder.settledAt && reminder.dueAt > Date.now()) await scheduleReminder(reminder).catch(() => {});
      throw error;
    }
    await Notifications.dismissNotificationAsync(reminder.id).catch(() => {});
    return settled;
  });
}

export function restoreReminder(reminder: Reminder) {
  return serialize(async () => {
    const restored = { ...reminder, settledAt: undefined };
    const db = getDatabase();
    db.runSync('UPDATE reminders SET data = ? WHERE id = ?', JSON.stringify(restored), reminder.id);
    try {
      if (restored.dueAt > Date.now()) await scheduleReminder(restored);
    } catch (error) {
      db.runSync('UPDATE reminders SET data = ? WHERE id = ?', JSON.stringify(reminder), reminder.id);
      await Notifications.cancelScheduledNotificationAsync(reminder.id).catch(() => {});
      throw error;
    }
    return restored;
  });
}

export function deleteReminder(reminder: Reminder) {
  return serialize(() => cancelAndDelete(reminder));
}

async function cancelAndDelete(reminder: Reminder) {
  await Notifications.cancelScheduledNotificationAsync(reminder.id);
  const db = getDatabase();
  try {
    db.runSync('DELETE FROM reminders WHERE id = ?', reminder.id);
  } catch (error) {
    if (!reminder.settledAt && reminder.dueAt > Date.now()) await scheduleReminder(reminder).catch(() => {});
    throw error;
  }
  await Notifications.dismissNotificationAsync(reminder.id).catch(() => {});
  removeAttachments(reminder.attachments);
}

export function removeAttachments(attachments: Attachment[]) {
  for (const attachment of attachments) {
    void media.deleteAttachment(attachment.id).catch(() => {});
  }
}

const channelId = 'reminders';

export function prepareNotifications() {
  return Notifications.setNotificationChannelAsync(channelId, {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'default',
    enableVibrate: true,
  });
}

export async function scheduleReminder(reminder: Reminder) {
  const body = reminder.note || (
    reminder.url ? (isReel(reminder.url) ? 'Instagram Reel' : hostName(reminder.url))
      : reminder.attachments[0]?.name
  ) || reminder.text;
  await Notifications.scheduleNotificationAsync({
    identifier: reminder.id,
    content: {
      title: reminder.title,
      body: body && body !== reminder.title ? shorten(body, 180) : undefined,
      data: { reminderId: reminder.id },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: reminder.dueAt,
      channelId,
    },
  });
}

export function refreshSchedules() {
  return serialize(async () => {
    await prepareNotifications();
    const now = Date.now();
    for (const reminder of loadReminders()) {
      if (!reminder.settledAt && reminder.dueAt > now) await scheduleReminder(reminder).catch(() => {});
    }
  });
}

export function findUrl(text: string) {
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/gi)) {
    const candidate = match[0].replace(/[.,!?;:)\]}]+$/, '');
    try {
      return new URL(candidate).href;
    } catch {
      continue;
    }
  }
  return null;
}

export function isReel(url?: string | null): boolean {
  return instagramLink(url)?.reel ?? false;
}

export function hostName(url: string) {
  return new URL(url).hostname.replace(/^www\./, '');
}

export function fileType(attachment: Attachment) {
  const { mimeType, name } = attachment;
  if (mimeType === 'application/pdf') return 'PDF';
  if (mimeType.startsWith('image/')) return 'Photo';
  if (mimeType.startsWith('video/')) return 'Video';
  if (mimeType.startsWith('audio/')) return 'Audio';
  return name.match(/\.([a-z0-9]{1,7})$/i)?.[1].toUpperCase() ?? 'File';
}

export function shorten(text: string, max: number) {
  const characters = Array.from(text.trim());
  return characters.length > max ? characters.slice(0, max - 1).join('').trimEnd() + '…' : text.trim();
}

export function timeLabel(value: Date | number) {
  return new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function dateLabel(value: Date | number) {
  const date = new Date(value);
  return date.toLocaleDateString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short',
    year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
  });
}

export function localDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function relativeDay(value: Date | number, now: Date | number = Date.now()) {
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const day = localDay(new Date(value));
  if (day === localDay(new Date(now))) return 'Today';
  if (day === localDay(tomorrow)) return 'Tomorrow';
  return dateLabel(value);
}

export function timeChoices(now: Date) {
  const evening = new Date(now);
  evening.setHours(18, 30, 0, 0);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  return [
    { key: 'hour', label: 'In 1 hour', date: new Date(now.getTime() + 60 * 60 * 1000) },
    ...(evening > now ? [{ key: 'evening', label: 'This evening', date: evening }] : []),
    { key: 'tomorrow', label: 'Tomorrow', date: tomorrow },
  ];
}
