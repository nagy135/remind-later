import assert from 'node:assert/strict';
import test from 'node:test';
import { timeChoices } from '../src/schedule.ts';

test('keeps every date preset at 9 AM when today’s default has passed', () => {
  const choices = timeChoices(new Date(2026, 10, 28, 15));
  assert.deepEqual(choices.map(choice => choice.label), ['Today', 'Tomorrow', 'Next week', 'Next month']);
  assert.deepEqual(choices.map(choice => choice.date), [
    new Date(2026, 10, 28, 9),
    new Date(2026, 10, 29, 9),
    new Date(2026, 10, 30, 9),
    new Date(2026, 11, 1, 9),
  ]);
});

test('selects the following Monday when today is Monday', () => {
  const nextWeek = timeChoices(new Date(2026, 10, 30, 8)).find(choice => choice.key === 'week');
  assert.deepEqual(nextWeek?.date, new Date(2026, 11, 7, 9));
});

test('starts next month on January 1 across a year boundary', () => {
  const nextMonth = timeChoices(new Date(2026, 11, 31)).find(choice => choice.key === 'month');
  assert.deepEqual(nextMonth?.date, new Date(2027, 0, 1, 9));
});
