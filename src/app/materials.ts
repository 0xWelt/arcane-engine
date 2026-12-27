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
