// No fetch handler or storage. Hold one pagehide handoff in memory for at most 20s.
// This worker's registration is scoped to /connect/, never to the desk.
const slots = new Map();
self.addEventListener('message', (event) => {
  const { id, grant } = event.data ?? {};
  const source = event.source;
  if (
    event.origin !== self.location.origin ||
    source?.type !== 'window' ||
    source.frameType !== 'top-level' ||
    !/^[0-9a-f-]{36}$/.test(id)
  )
    return;
  if (grant) {
    if (slots.has(id)) return;
    const deadline = Date.now() + 20000;
    event.waitUntil(
      new Promise((resolve) => {
        const drop = () => {
          clearTimeout(timer);
          slots.delete(id);
          resolve();
        };
        const timer = setTimeout(drop, 20000);
        slots.set(id, { grant, deadline, drop, source: source.id });
      }),
    );
    return;
  }
  const slot = slots.get(id);
  if (!slot || slot.source === source.id || slot.deadline <= Date.now()) return;
  slot.drop();
  event.ports[0]?.postMessage(slot.grant);
});
