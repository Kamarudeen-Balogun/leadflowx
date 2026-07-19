// ─── Client Usage Tracker ────────────────────────────────────────────────────
// Lightweight, batched, fire-and-forget product-usage telemetry. Buffers events
// and flushes them to /api/events/track via sendBeacon (survives navigation) or
// a keepalive fetch fallback. Never blocks the UI and never throws.
//
// Two ways to emit:
//   trackEvent('feature_click', { label: 'create-lead' })
//   trackPageView('/dashboard')
// Plus a delegated click listener that auto-captures any element with a
// `data-track` attribute (see initClickTracking), so tagging a button is just:
//   <button data-track="export-leads">Export</button>

interface QueuedEvent {
  event: 'page_view' | 'feature_click';
  path?: string;
  label?: string;
  metadata?: Record<string, unknown>;
}

const ENDPOINT = '/api/events/track';
const FLUSH_DELAY = 2000; // batch window
const MAX_QUEUE = 20;

let queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

function flush() {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0 || typeof window === 'undefined') return;

  const batch = queue.slice(0, MAX_QUEUE);
  queue = queue.slice(MAX_QUEUE);
  const payload = JSON.stringify({ events: batch });

  try {
    // sendBeacon is ideal: it survives page unload/navigation.
    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      const ok = navigator.sendBeacon(ENDPOINT, blob);
      if (ok) {
        if (queue.length > 0) scheduleFlush();
        return;
      }
    }
    // Fallback: keepalive fetch, errors swallowed.
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Telemetry is best-effort; never surface errors.
  }
  if (queue.length > 0) scheduleFlush();
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(flush, FLUSH_DELAY);
}

function enqueue(e: QueuedEvent) {
  if (typeof window === 'undefined') return;
  queue.push(e);
  if (queue.length >= MAX_QUEUE) flush();
  else scheduleFlush();
}

export function trackEvent(
  label: string,
  opts: { metadata?: Record<string, unknown> } = {},
) {
  enqueue({ event: 'feature_click', label, metadata: opts.metadata });
}

export function trackPageView(path: string) {
  enqueue({ event: 'page_view', path });
}

// Delegated click capture: any element (or ancestor) carrying `data-track="..."`
// emits a feature_click with that value as the label. Returns a cleanup fn.
let clickListenerAttached = false;
export function initClickTracking(): () => void {
  if (typeof window === 'undefined' || clickListenerAttached) return () => {};
  clickListenerAttached = true;

  const handler = (ev: MouseEvent) => {
    const target = ev.target as HTMLElement | null;
    const el = target?.closest?.('[data-track]') as HTMLElement | null;
    if (!el) return;
    const label = el.getAttribute('data-track');
    if (label) trackEvent(label);
  };

  document.addEventListener('click', handler, { capture: true });

  // Flush anything pending when the tab is hidden or unloaded.
  const flushOnHide = () => flush();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
  window.addEventListener('pagehide', flushOnHide);

  return () => {
    document.removeEventListener('click', handler, { capture: true });
    window.removeEventListener('pagehide', flushOnHide);
    clickListenerAttached = false;
  };
}
