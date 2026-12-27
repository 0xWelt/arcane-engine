import general from '../../.agents/skills/arcane-engine/references/interpretation.md?raw';
import zhouyi from '../../.agents/skills/zhouyi/SKILL.md?raw';
import tarot from '../../.agents/skills/tarot/SKILL.md?raw';
import type { Reading } from '../lib/record.ts';
import { required } from '../lib/materials.ts';

export class Materials {
  private accepted = new Set<string>();
  pack(reading: Reading) {
    const { systemId, question, castAt, locale, schemaVersion, detail } = reading;
    const draw = { systemId, question, castAt, locale, schemaVersion, detail };
    const rows = required(draw);
    const items: [string, unknown][] = [
      ['general', general],
      [systemId, { zhouyi, tarot }[systemId]],
      ...rows,
    ];
    const additions = items.filter(([key]) => !this.accepted.has(key));
    return {
      data: { ...draw, materials: Object.fromEntries(additions) },
      commit: () => {
        for (const [key] of additions) this.accepted.add(key);
      },
    };
  }
}

export class NativeMaterials {
  private accepted = new Set<string>();
  async pack(reading: Reading) {
    const { systemId, citations, support, plainText: _plainText, ...record } = reading;
    const added = new Set<string>();
    const guidance: Record<string, string> = {};
    for (const [name, text] of Object.entries({
      general,
      [systemId]: { zhouyi, tarot }[systemId],
    })) {
      if (this.accepted.has(name)) continue;
      guidance[name] = text.replaceAll('\r\n', '\n');
      added.add(name);
    }
    const passages = async (blocks: { text: string }[]) => {
      const result = [];
      for (const block of blocks) {
        const bytes = new TextEncoder().encode(JSON.stringify(block.text));
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
        const ref = btoa(String.fromCharCode(...hash))
          .replaceAll('+', '-')
          .replaceAll('/', '_')
          .replaceAll('=', '');
        const repeat = this.accepted.has(ref) || added.has(ref);
        result.push({ ...block, ref, text: repeat ? undefined : block.text });
        added.add(ref);
      }
      return result;
    };
    return {
      data: {
        ...record,
        systemId,
        guidance,
        citations: await passages(citations),
        support: await passages(support),
      },
      commit: () => {
        for (const name of added) this.accepted.add(name);
      },
    };
  }
}
