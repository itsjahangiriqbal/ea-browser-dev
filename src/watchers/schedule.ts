// Scheduling for page watchers. Chrome's alarm API survives worker restarts, so a check still happens when the panel is
// closed. Nothing here calls a model; the alarm runs the same deterministic check the "Check now" button runs.
import { cadenceMinutes, watchersStorage, type WatchRule } from './model';

export const WATCH_ALARM_PREFIX = 'ea-watch:';

export function alarmName(ruleId: string): string {
  return `${WATCH_ALARM_PREFIX}${ruleId}`;
}

export function ruleIdFromAlarm(name: string): string | null {
  return name.startsWith(WATCH_ALARM_PREFIX) ? name.slice(WATCH_ALARM_PREFIX.length) : null;
}

export async function scheduleWatch(rule: WatchRule, now = Date.now()): Promise<void> {
  if (!globalThis.chrome?.alarms) return;
  const name = alarmName(rule.id);
  await chrome.alarms.clear(name);
  const minutes = cadenceMinutes(rule.cadence);
  if (!minutes) return;
  // A fresh start after a long sleep checks once soon, then keeps the chosen rhythm.
  const last = rule.lastCheckedAt ? Date.parse(rule.lastCheckedAt) : Number.NaN;
  const elapsed = Number.isFinite(last) ? Math.max(0, now - last) / 60_000 : minutes;
  const delay = elapsed >= minutes ? 1 : minutes - elapsed;
  await chrome.alarms.create(name, { delayInMinutes: Math.max(1, delay), periodInMinutes: minutes });
}

export async function unscheduleWatch(ruleId: string): Promise<void> {
  if (!globalThis.chrome?.alarms) return;
  await chrome.alarms.clear(alarmName(ruleId));
}

/** Remove every watcher alarm, including ones whose rule was deleted while the worker was asleep. */
export async function clearAllWatchAlarms(): Promise<void> {
  if (!globalThis.chrome?.alarms) return;
  for (const alarm of await chrome.alarms.getAll()) {
    if (alarm.name.startsWith(WATCH_ALARM_PREFIX)) await chrome.alarms.clear(alarm.name);
  }
}

/** After a worker restart or a settings change, make Chrome's alarms match the stored rules exactly. */
export async function rescheduleAll(): Promise<void> {
  await clearAllWatchAlarms();
  for (const rule of await watchersStorage.get()) await scheduleWatch(rule);
}
