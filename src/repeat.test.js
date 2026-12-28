import { describe, expect, it } from 'vitest';
import { lastTime, nextTime, parseRule, ringsAt, ruleText, timesBetween } from './repeat';
import cases from './repeat.cases.json';

const iso = (ms) => new Date(ms).toISOString().replace('.000Z', 'Z');

// The same cases as the API's (Notes-backend tests/repeat_cases.json).
describe('when a repeating reminder rings', () => {
  it.each(cases.times)('$name', ({ rule: text, after, next }) => {
    const rule = parseRule(text);
    let at = Date.parse(after);
    for (const expected of next) {
      const from = at;
      at = nextTime(rule, at);
      expect(iso(at)).toBe(expected);
      expect(ringsAt(rule, at)).toBe(true);
      expect(lastTime(rule, at)).toBe(at);
      expect(timesBetween(rule, from + 1, at + 1)).toEqual([at]);
    }
    expect(ruleText(rule)).toBe(text);
  });
  it('writes a rule one way', () => cases.written.forEach(([text, canonical]) => expect(ruleText(parseRule(text))).toBe(canonical)));
  it.each(cases.no_rules)('is no rule: %j', (text) => expect(parseRule(text)).toBe(null));

  const daily = parseRule('FREQ=DAILY;DTSTART=20261228T090000;TZID=Asia/Singapore');
  it('tells its own times from one it was moved to', () => {
    expect(ringsAt(daily, Date.parse('2026-12-29T02:00:00Z'))).toBe(false);
    expect(ringsAt(daily, Date.parse('2026-12-27T01:00:00Z'))).toBe(false); // before it began
  });
  it('has no last time before it began', () => {
    expect(lastTime(daily, Date.parse('2026-12-28T00:59:59Z'))).toBe(null);
    expect(iso(lastTime(daily, Date.parse('2026-12-30T00:59:59Z')))).toBe('2026-12-29T01:00:00Z');
  });
});
