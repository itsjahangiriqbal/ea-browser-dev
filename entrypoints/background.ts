import { defineBackground } from 'wxt/utils/define-background';
// Listener registration must stay synchronous at service worker start.
// WXT strips side-effect imports when it evaluates entrypoint options at build time, so main() stays empty.
import '@src/extension/index';
// Scheduled page watches: the alarm listener must be registered synchronously at worker start.
import '@src/watchers/alarms';
// The layer's test extension: checks, scenarios and the test panel's messages (developer-only).
import '@src/background/index';
import { rescheduleAll } from '@src/watchers/schedule';

export default defineBackground({
  main() {
    // Restore Chrome's alarms after a worker restart; stored rules are the source of truth.
    void rescheduleAll();
  },
});
