import { expect, it } from 'vitest';
import { inReminders } from './noteFilters';

it('an archived note is with the reminders until its reminder has rung', () => {
  const at = (minutes) => new Date(Date.now() + minutes * 60e3).toISOString();
  expect(inReminders({ reminder_at: null })).toBe(false);
  expect(inReminders({ reminder_at: at(-60) })).toBe(true);
  expect(inReminders({ reminder_at: at(60), archived: true })).toBe(true);
  expect(inReminders({ reminder_at: at(-60), archived: true })).toBe(false);
  expect(inReminders({ reminder_at: at(-1), reminder_repeat: 'FREQ=DAILY', archived: true })).toBe(true); // it rings again
});
