// The schedule is deliberately boring: a name derived from the rule id, a fixed number of minutes, and a safe default
// for rules saved before scheduling existed. These are the parts that can be checked without a real Chrome alarm.
import { describe, expect, it } from 'vitest';
import { cadenceMinutes, mergeWatchers, type WatchRule } from '../model';
import { alarmName, ruleIdFromAlarm } from '../schedule';

const rule: WatchRule = {
  id: 'w-123',
  url: 'https://example.edu/fees',
  name: 'Fees page',
  createdAt: '2026-11-01T12:00:00.000Z',
  revision: 0,
  changes: [],
};

describe('watch cadence', () => {
  it('maps each choice to minutes, with off meaning no alarm', () => {
    expect(cadenceMinutes('off')).toBe(0);
    expect(cadenceMinutes(undefined)).toBe(0);
    expect(cadenceMinutes('hourly')).toBe(60);
    expect(cadenceMinutes('daily')).toBe(1_440);
    expect(cadenceMinutes('weekly')).toBe(10_080);
  });

  it('round-trips an alarm name to its rule id and ignores other alarms', () => {
    expect(ruleIdFromAlarm(alarmName(rule.id))).toBe(rule.id);
    expect(ruleIdFromAlarm('some-other-alarm')).toBeNull();
  });

  it('gives an older rule a manual cadence without changing its other fields', () => {
    const [merged] = mergeWatchers([rule]);
    expect(merged.cadence).toBe('off');
    expect(merged.url).toBe(rule.url);
  });

  it('keeps a cadence that was saved', () => {
    const [merged] = mergeWatchers([{ ...rule, cadence: 'daily' }]);
    expect(merged.cadence).toBe('daily');
  });

  it('repairs a rule stored without its change history or revision', () => {
    const [merged] = mergeWatchers([{ id: 'w-1', url: 'https://example.edu', createdAt: '' }]);
    expect(merged.changes).toEqual([]);
    expect(merged.revision).toBe(0);
    expect(merged.name).toBe('https://example.edu');
  });

  it('drops stored entries that are not rules', () => {
    expect(mergeWatchers([null, 5, rule])).toHaveLength(1);
  });

  it('ignores stored data that is not a rule list', () => {
    expect(mergeWatchers(undefined)).toEqual([]);
    expect(mergeWatchers('watchers')).toEqual([]);
  });
});
