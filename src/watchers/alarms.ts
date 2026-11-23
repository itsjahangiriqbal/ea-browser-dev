// Worker-side alarm handler. Registered at service-worker start so a scheduled watch still fires when no panel is open.
import { notifyWatchChange } from '@src/extension/notify';
import { checkWatch } from './check';
import { watchersStorage } from './model';
import { ruleIdFromAlarm } from './schedule';

async function onAlarm(alarm: chrome.alarms.Alarm): Promise<void> {
  const ruleId = ruleIdFromAlarm(alarm.name);
  if (!ruleId) return;
  const rule = (await watchersStorage.get()).find(item => item.id === ruleId);
  if (!rule) return;
  const result = await checkWatch(rule);
  // A failed fetch is a reported result on the rule; it is not worth waking the user with a notification.
  if (!result.error && result.changed) await notifyWatchChange(rule.id, result.summary, rule.url);
}

if (globalThis.chrome?.alarms) {
  chrome.alarms.onAlarm.addListener(alarm => {
    void onAlarm(alarm).catch(() => undefined);
  });
}
