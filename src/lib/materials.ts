import type { Reading } from './record.ts';
import { originalBits, changedBits } from '../systems/zhouyi/engine.ts';
import { lookupHexagram } from '../systems/zhouyi/catalog.ts';
import { cardById } from '../systems/tarot/catalog.ts';

export type Draw = Pick<
  Reading,
  'systemId' | 'castAt' | 'locale' | 'question' | 'schemaVersion' | 'detail'
>;

// The small bridge has only lookup keys here. The browser has the full edition.
export function required(draw: Draw) {
  const rows = new Map<string, object>();
  if (draw.systemId === 'zhouyi' && 'values' in draw.detail) {
    const values = draw.detail.values;
    if (!Array.isArray(values) || values.length !== 6) throw new Error('Invalid lines');
    for (const bits of [originalBits(values), changedBits(values)])
      rows.set('hex:' + bits, lookupHexagram(bits));
  } else if (draw.systemId === 'tarot' && 'cards' in draw.detail) {
    const cards = draw.detail.cards;
    if (!Array.isArray(cards) || ![1, 3].includes(cards.length)) throw new Error('Invalid spread');
    for (const { cardId } of cards) rows.set('card:' + cardId, cardById(cardId));
  } else throw new Error('Invalid system');
  return rows;
}
