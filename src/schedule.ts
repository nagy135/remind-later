export function timeChoices(now: Date) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const daysUntilNextMonday = ((7 - now.getDay()) % 7) + 1;
  return [
    { key: 'today', label: 'Today', date: new Date(year, month, day, 9) },
    { key: 'tomorrow', label: 'Tomorrow', date: new Date(year, month, day + 1, 9) },
    { key: 'week', label: 'Next week', date: new Date(year, month, day + daysUntilNextMonday, 9) },
    { key: 'month', label: 'Next month', date: new Date(year, month + 1, 1, 9) },
  ];
}
