import assert from 'node:assert/strict';
import test from 'node:test';
import { countdownLabel } from '../src/countdown.ts';

test('uses calendar months and up to three readable units', () => {
  const start = new Date(2026, 0, 31, 10).getTime();
  const due = new Date(2026, 2, 2, 13).getTime();
  assert.equal(countdownLabel(due, start), '1 month, 2 days and 3 hours left');
  assert.equal(countdownLabel(start, due), '1 month, 2 days and 3 hours ago');
});

test('shows minutes close to the due time and handles the boundary', () => {
  const now = new Date(2026, 5, 3, 10).getTime();
  assert.equal(countdownLabel(now + 60_000, now), '1 minute left');
  assert.equal(countdownLabel(now + 59_999, now), 'Due in less than a minute');
  assert.equal(countdownLabel(now, now), 'Due now');
  assert.equal(countdownLabel(now - 1, now), 'Just now');
});
