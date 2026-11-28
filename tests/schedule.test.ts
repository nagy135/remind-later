import assert from 'node:assert/strict';
import test from 'node:test';
import { timeChoices } from '../src/schedule.ts';

test('keeps every date preset at 9 AM when today’s default has passed', () => {
  const choices = timeChoices(new Date(2026, 10, 28, 15));
  assert.deepEqual(choices.map(choice => choice.label), ['Today', 'Tomorrow', 'Next week', 'Next month']);
  assert.deepEqual(choices.map(choice => choice.date), [
    new Date(2026, 10, 28, 9),
    new Date(2026, 10, 29, 9),
    new Date(2026, 11, 5, 9),
    new Date(2026, 11, 28, 9),
  ]);
});

test('clamps the next-month preset to the last day of a shorter month', () => {
  const nextMonth = timeChoices(new Date(2028, 0, 31)).find(choice => choice.key === 'month');
  assert.deepEqual(nextMonth?.date, new Date(2028, 1, 29, 9));
});
