import { createHash } from 'node:crypto';
import { replayRecord, MAX_QUESTION, type Reading } from '../lib/record.ts';
import { required, type Draw } from '../lib/materials.ts';

function digest(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('base64url');
}

// One receiver per service. Only build-pinned materials populate the sparse catalog.
// No user data enters the guide map, and the transport never treats text as code.
export function verifiedReceiver(edition: string, manifest: Record<string, string>) {
  const loaded = new Set<string>();
  const guides = new Map<string, string>();
  const delivered = new Set<string>();
  function read(value: unknown) {
    const draw = value as Draw & { materials: Record<string, unknown> };
    const { systemId, question, castAt, locale, materials, detail } = draw;
    if (
      Object.keys(draw).length !== 7 ||
      draw.schemaVersion !== 1 ||
      typeof question !== 'string' ||
      question.length > MAX_QUESTION ||
      (locale !== 'zh-Hans' && locale !== 'en') ||
      typeof castAt !== 'string' ||
      new Date(castAt).toISOString() !== castAt ||
      !materials ||
      typeof materials !== 'object' ||
      Array.isArray(materials)
    )
      throw new Error('Bad reading');
    const rows = required(draw);
    const keys = ['general', systemId, ...rows.keys()];
    if (Object.keys(materials).some((k) => !keys.includes(k)))
      throw new Error('Unexpected material');
    for (const key of keys) {
      if (!Object.hasOwn(materials, key) && loaded.has(key)) continue;
      const item = materials[key];
      if (!Object.hasOwn(manifest, key) || item === undefined || digest(item) !== manifest[key])
        throw new Error('Bad material');
      if (rows.has(key)) Object.assign(rows.get(key)!, item);
      else guides.set(key, item as string);
      loaded.add(key);
    }
    return replayRecord(
      {
        systemId,
        question,
        castAt,
        locale,
        detail,
        title: '',
        methodLabel: '',
        timeLabel: '',
        plainText: '',
      },
      locale,
    );
  }
  function prepare(record: Reading) {
    const pending = new Set<string>();
    const guidance: Record<string, string> = {};
    for (const name of ['general', record.systemId]) {
      if (delivered.has(name)) continue;
      guidance[name] = guides.get(name)!;
      pending.add(name);
    }
    function passage(block: { text: string }) {
      const ref = digest(block.text);
      const repeat = delivered.has(ref) || pending.has(ref);
      pending.add(ref);
      return { ...block, ref, text: repeat ? undefined : block.text };
    }
    const reading = {
      ...record,
      plainText: undefined,
      citations: record.citations.map(passage),
      support: record.support.map(passage),
    };
    return {
      fields: { guidance, reading },
      commit: () => {
        for (const key of pending) delivered.add(key);
      },
    };
  }
  return { edition, read, prepare };
}
