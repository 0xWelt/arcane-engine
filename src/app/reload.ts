import type { Invitation } from '../lib/channel.ts';

export type Grant = {
  invite: Invitation;
  expires: number;
  peer?: string;
  accepted: [string, string][];
};

const marker = 'arcane-engine.reload';
function script() {
  return new URL(
    (import.meta.env?.BASE_URL ?? '/arcane-engine/') + 'connect/relay.js',
    location.origin,
  );
}

// Register only after explicit copy. Private browsing or disabled workers must
// never prevent normal pairing, nor cause a fallback to persistent credentials.
export async function prepareReload() {
  try {
    if (!navigator.serviceWorker) return;
    const url = script();
    return await navigator.serviceWorker.register(url);
  } catch {
    return;
  }
}

export function handoff(registration: ServiceWorkerRegistration | undefined, grant: Grant) {
  try {
    const worker = registration?.active;
    if (!worker || worker.scriptURL !== script().href || worker.state !== 'activated') return false;
    // The slot does not exist while the tab is usable, so duplicate tabs and
    // opener copies of sessionStorage cannot acquire it from a live desk.
    const id = crypto.randomUUID();
    sessionStorage.setItem(marker, id);
    worker.postMessage({ id, grant });
    return true;
  } catch {
    return false;
  }
}

export async function takeHandoff(): Promise<Grant | undefined> {
  try {
    const id = sessionStorage.getItem(marker);
    if (!id) return;
    sessionStorage.removeItem(marker);
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    if (navigation?.type !== 'reload' || !navigator.serviceWorker) return;
    const url = script();
    const worker = (await navigator.serviceWorker.getRegistration(url.href))?.active;
    if (!worker || worker.scriptURL !== url.href) return;
    const { port1, port2 } = new MessageChannel();
    try {
      return await new Promise<Grant | undefined>((resolve) => {
        const timer = setTimeout(resolve, 1500);
        port1.onmessage = ({ data }) => {
          clearTimeout(timer);
          resolve(data);
        };
        worker.postMessage({ id }, [port2]);
      });
    } finally {
      port1.close();
    }
  } catch {
    return;
  }
}
