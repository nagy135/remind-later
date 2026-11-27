const minute = 60_000;
const day = 86_400_000;

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  const originalDay = result.getDate();
  result.setDate(1);
  result.setMonth(result.getMonth() + months);
  const end = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(originalDay, end));
  return result;
}

export function countdownLabel(dueAt: number, now: number) {
  if (dueAt === now) return 'Due now';
  const elapsed = dueAt < now;
  const start = new Date(Math.min(now, dueAt));
  const end = new Date(Math.max(now, dueAt));
  let months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
  if (addMonths(start, months) > end) months--;

  const afterMonths = addMonths(start, months);
  const calendarDay = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  let days = (calendarDay(end) - calendarDay(afterMonths)) / day;
  let afterDays = new Date(afterMonths);
  afterDays.setDate(afterDays.getDate() + days);
  if (afterDays > end) {
    days--;
    afterDays = new Date(afterMonths);
    afterDays.setDate(afterDays.getDate() + days);
  }

  const minutes = Math.floor((end.getTime() - afterDays.getTime()) / minute);
  const quantities = [
    [Math.floor(months / 12), 'year'],
    [months % 12, 'month'],
    [days, 'day'],
    [Math.floor(minutes / 60), 'hour'],
    [minutes % 60, 'minute'],
  ] as const;
  const parts = quantities.filter(([amount]) => amount > 0).slice(0, 3)
    .map(([amount, unit]) => `${amount} ${unit}${amount === 1 ? '' : 's'}`);
  if (!parts.length) return elapsed ? 'Just now' : 'Due in less than a minute';
  const last = parts.pop();
  const duration = parts.length ? `${parts.join(', ')} and ${last}` : last;
  return elapsed ? `${duration} ago` : `${duration} left`;
}
