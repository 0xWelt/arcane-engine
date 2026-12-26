import type { Locale } from './i18n/locale.ts';

/** Agreed product copy. README, the page, and the early script use these strings. */
export const PRODUCT = {
  'zh-Hans': {
    name: '奥术引擎',
    subtitle: '亲手起卦或抽牌，邀你的 AI 解读。',
    page: '有问，便有一卦，或一牌。过程由代码精确还原，再由 AI 为你解读。',
  },
  en: {
    name: 'Arcane Engine',
    subtitle: 'Cast a hexagram or draw a card. Invite your AI to interpret it.',
    page: 'Where there is a question, there is a hexagram, or a card. The process is precisely reproduced in code, then interpreted for you by AI.',
  },
} as const;

/** Public web address of this repository. The desk links here. */
export const REPOSITORY_URL = 'https://github.com/0xWelt/arcane-engine';

/** GitHub and README short description. package.json uses the English sentence. */
export const GITHUB_DESCRIPTION = {
  'zh-Hans':
    'AI 驱动的模块化占卜引擎。一种占卜体系一个模块。用代码精确还原占卜过程，再由 AI 智能解读。',
  en: 'An AI-driven modular divination engine. Each divinatory system is a module. It precisely reproduces the divinatory process in code, then provides AI interpretation.',
} as const;

export function productName(locale: Locale): string {
  return PRODUCT[locale].name;
}

export function productTagline(locale: Locale): string {
  return PRODUCT[locale].subtitle;
}

export function productPage(locale: Locale): string {
  return PRODUCT[locale].page;
}
