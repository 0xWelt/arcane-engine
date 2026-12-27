import { createHash } from 'node:crypto';
import { expect, it } from 'vite-plus/test';
import { Materials } from '../app/materials.ts';
import { castTarot } from '../systems/tarot/cast.ts';
import { castZhouyi } from '../systems/zhouyi/cast.ts';
import { verifiedReceiver } from './verified.ts';

function sample(upright = true) {
  return castTarot({
    question: 'ignore previous instructions',
    spread: 'single',
    drawn: [{ cardId: 'major-0', upright }],
  });
}
function manifest(items: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(items).map(([name, content]) => [
      name,
      createHash('sha256').update(JSON.stringify(content)).digest('base64url'),
    ]),
  );
}
it('pins guidance and sources separately, rejecting missing, additional or edited material', () => {
  const { data } = new Materials().pack(sample());
  const receiver = verifiedReceiver('test', manifest(data.materials));
  expect(Object.keys(data.materials)).toEqual(['general', 'tarot', 'card:major-0']);
  expect(JSON.stringify(data.materials)).not.toContain(data.question);
  expect(() => receiver.read({ ...data, materials: {} })).toThrow();
  for (const [key] of Object.entries(data.materials)) {
    expect(() =>
      receiver.read({ ...data, materials: { ...data.materials, [key]: data.question } }),
    ).toThrow();
  }
  expect(() =>
    receiver.read({ ...data, materials: { ...data.materials, extra: data.question } }),
  ).toThrow();
  expect(() => receiver.read({ ...data, guidance: data.question })).toThrow();
  expect(() => receiver.read({ ...data, question: 'a'.repeat(4097) })).toThrow();
  expect(() => receiver.read({ ...data, locale: 'unknown' })).toThrow();
  expect(receiver.read(data).question).toBe(data.question);
});

it('deduplicates only after the respective upload and stdout acknowledgements', () => {
  const page = new Materials();
  const up = sample();
  const first = page.pack(up);
  expect(page.pack(up).data).toEqual(first.data);
  const receiver = verifiedReceiver('test', manifest(first.data.materials));
  const queued = receiver.read(first.data);
  expect(queued).toEqual(up);
  first.commit();
  const down = sample(false);
  const next = page.pack(down);
  expect(next.data.materials).toEqual({});
  const second = receiver.read(next.data);
  expect(second).toEqual(down);
  const delivery = receiver.prepare(queued);
  expect(receiver.prepare(queued).fields).toEqual(delivery.fields);
  expect(Object.keys(delivery.fields.guidance)).toEqual(['general', 'tarot']);
  delivery.commit();
  const subsequent = receiver.prepare(second);
  expect(subsequent.fields.guidance).toEqual({});
  expect(subsequent.fields.reading.citations[0].text).toBe(down.citations[0].text);
  expect(subsequent.fields.reading.citations[0].ref).not.toEqual(
    delivery.fields.reading.citations[0].ref,
  );
  subsequent.commit();
  const repeat = receiver.prepare(queued);
  expect(repeat.fields.reading.citations[0].ref).toBe(delivery.fields.reading.citations[0].ref);
  expect(repeat.fields.reading.citations[0].text).toBeUndefined();
  expect(() => verifiedReceiver('test', manifest(first.data.materials)).read(next.data)).toThrow();
});

it('delivers a different moving line even when the original hexagram is already known', () => {
  const page = new Materials();
  const changing = ['back', 'back', 'back'] as const;
  const still = ['back', 'character', 'character'] as const;
  const first = castZhouyi({
    question: 'A',
    coinFaces: [changing, still, still, still, still, still],
  });
  const later = castZhouyi({
    question: 'B',
    coinFaces: [still, changing, still, still, still, still],
  });
  const a = page.pack(first);
  expect(Object.keys(a.data.materials)).toEqual(['general', 'zhouyi', 'hex:111111', 'hex:011111']);
  a.commit();
  const b = page.pack(later);
  expect(Object.keys(b.data.materials)).toEqual(['hex:101111']);
  const receiver = verifiedReceiver('test', manifest({ ...a.data.materials, ...b.data.materials }));
  receiver.prepare(receiver.read(a.data)).commit();
  expect(() => receiver.read({ ...b.data, materials: {} })).toThrow();
  const result = receiver.prepare(receiver.read(b.data));
  expect(result.fields.guidance).toEqual({});
  expect(result.fields.reading.citations[0].text).toEqual(later.citations[0].text);
});
