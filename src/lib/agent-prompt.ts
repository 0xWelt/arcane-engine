import type { Locale } from '../i18n/locale.ts';

/** First lines of `plainText` / `--format text`, the record a person pastes to an agent. */
export const AGENT_PROMPT =
  '请根据下面这份记录帮助解释。对照所问、方法、位置和当读的原文，按传统读法说明这次的倾向。';

export const AGENT_PROMPT_EN =
  'Please help interpret the record below. Set the question, the method, the positions, and the texts to be read beside one another, and state the tendency of this cast in the traditional way of reading.';

/** Closing sentence of copied and exported text. It is not shown on the result desk. */
export const CAVEAT_ZH = '按传统读法对照记录里的原文。';

export const CAVEAT_EN =
  'Set this beside the original texts in the record, in the traditional way of reading.';

export function agentPrompt(locale: Locale = 'zh-Hans'): string {
  return locale === 'en' ? AGENT_PROMPT_EN : AGENT_PROMPT;
}

export function caveatSentence(locale: Locale = 'zh-Hans'): string {
  return locale === 'en' ? CAVEAT_EN : CAVEAT_ZH;
}
