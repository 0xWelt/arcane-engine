import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';
import { Foyer } from '../app/Foyer.tsx';
import { TopBar } from '../app/TopBar.tsx';
import { GITHUB_DESCRIPTION, PRODUCT, REPOSITORY_URL } from '../branding.ts';
import { PAGES_BASE } from '../siteBase.ts';
import { CARDS } from '../systems/tarot/catalog.ts';
import { HEXAGRAMS } from '../systems/zhouyi/catalog.ts';
import { LocaleProvider } from './context.tsx';
import { deskCopy } from './copy.ts';
import {
  CARD_NAME_VARIANTS,
  HEXAGRAM_READINGS,
  MAJOR_ZH,
  RANK_ZH,
  SUIT_ZH,
  TERMS,
  hexagramReading,
  minorNameZh,
} from './glossary.ts';
import { LOCALE_KEY, localeFromLanguage, readLocale, type Locale } from './locale.ts';

const RETIRED = [
  '留下可核对的占问记录',
  '提问，起卦，留下可核对的记录。',
  '周易为先，其后可及更多体系',
  'Zhouyi first; more to come.',
];

function page(locale: Locale, node: ReactNode) {
  return renderToStaticMarkup(createElement(LocaleProvider, { initial: locale }, node));
}

describe('locale choice', () => {
  it('uses a saved choice, and otherwise follows the browser language', () => {
    expect(readLocale('en', 'zh-CN')).toBe('en');
    expect(readLocale('zh-Hans', 'en-US')).toBe('zh-Hans');
    expect(readLocale(null, 'zh-TW')).toBe('zh-Hans');
    expect(readLocale('', 'zh')).toBe('zh-Hans');
    expect(readLocale('sepia', 'fr-FR')).toBe('en');
    expect(readLocale(null, undefined)).toBe('en');
    expect(localeFromLanguage('zh-Hans')).toBe('zh-Hans');
    expect(localeFromLanguage('en')).toBe('en');
  });

  it('shares the storage key and the page copy with the anti-flash script', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    expect(html).toContain(LOCALE_KEY);
    expect(html).toContain("indexOf('zh') === 0");
    expect(html).toContain(PRODUCT['zh-Hans'].name);
    expect(html).toContain(PRODUCT.en.name);
    expect(html).toContain(PRODUCT['zh-Hans'].page);
    expect(html).toContain(PRODUCT.en.page);
  });

  it.each(['/', PAGES_BASE])('sets the localized tab before React starts at %s', (base) => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    const boot = html.match(/<script>([\s\S]*?)<\/script>/)![1].replace('%BASE_URL%', base);
    for (const locale of ['en', 'zh-Hans'] as const) {
      const en = locale === 'en';
      const paths = [
        ['', ''],
        ['zhouyi/', en ? 'Zhouyi' : '周易'],
        ['tarot', en ? 'Tarot' : '塔罗'],
        ['tarot/missing', deskCopy(locale).missingTitle],
      ];
      for (const [page, prefix] of paths) {
        const root = { lang: '', setAttribute() {} };
        const document = { documentElement: root, title: '', querySelector: () => null };
        runInNewContext(boot, {
          document,
          location: { pathname: base + page },
          navigator: { language: en ? 'zh-CN' : 'en-US' },
          localStorage: { getItem: (key: string) => (key === LOCALE_KEY ? locale : null) },
        });
        expect(root.lang).toBe(locale);
        expect(document.title).toBe([prefix, PRODUCT[locale].name].filter(Boolean).join(' · '));
      }
    }
  });
});

describe('repository link in the top bar', () => {
  function bar(locale: Locale) {
    return page(
      locale,
      createElement(TopBar, {
        currentId: locale === 'en' ? 'tarot' : null,
        foyerCurrent: locale !== 'en',
        choice: 'system',
        href: (target) => target,
        onNavigate: () => {},
        onScheme: () => {},
        onHistory: () => {},
        count: 0,
      }),
    );
  }

  it('links to the repository with an accessible name in both locales', () => {
    expect(REPOSITORY_URL).toBe('https://github.com/0xWelt/arcane-engine');
    const zh = bar('zh-Hans');
    const en = bar('en');
    for (const markup of [zh, en]) {
      expect(markup).toContain(`href="${REPOSITORY_URL}"`);
      expect(markup).toContain('target="_blank"');
      expect(markup).toContain('rel="noreferrer noopener"');
      expect(markup).toContain('class="github"');
    }
    expect(zh).toContain('aria-label="奥术引擎 · 返回首页"');
    expect(en).toContain('aria-label="Arcane Engine · Home"');
    expect(zh).toContain(`aria-label="${deskCopy('zh-Hans').viewOnGitHub}"`);
    expect(en).toContain(`aria-label="${deskCopy('en').viewOnGitHub}"`);
    expect(deskCopy('zh-Hans').viewOnGitHub).toBe('在 GitHub 上查看');
    expect(deskCopy('en').viewOnGitHub).toBe('View on GitHub');
    expect(zh).not.toContain('View on GitHub');
    expect(en).not.toContain('在 GitHub 上查看');
  });
});

describe('agreed foyer copy', () => {
  it('renders the Chinese page', () => {
    const markup = page(
      'zh-Hans',
      createElement(Foyer, {
        missing: false,
        href: (target) => target,
        onNavigate: () => {},
      }),
    );
    expect(markup).toContain(PRODUCT['zh-Hans'].name);
    expect(markup).toContain(PRODUCT['zh-Hans'].subtitle);
    expect(markup).toContain('选择一个体系，进入它自己的房间。');
    expect(markup).not.toContain('门厅');
    expect(markup).not.toContain(PRODUCT['zh-Hans'].page);
    expect(markup).toContain('周易');
    expect(markup).toContain('塔罗');
    const bar = page(
      'zh-Hans',
      createElement(TopBar, {
        currentId: null,
        foyerCurrent: true,
        choice: 'system',
        href: (target) => target,
        onNavigate: () => {},
        onScheme: () => {},
        onHistory: () => {},
        count: 0,
      }),
    );
    expect(bar).toContain('中文');
    expect(bar).toContain('>EN<');
    expect(bar).toContain('跟随系统');
  });

  it('renders the English page', () => {
    const markup = page(
      'en',
      createElement(Foyer, {
        missing: false,
        href: (target) => target,
        onNavigate: () => {},
      }),
    );
    expect(markup).toContain(PRODUCT.en.name);
    expect(markup).toContain(PRODUCT.en.subtitle);
    expect(markup).toContain('Choose a system and enter its own room.');
    expect(markup).not.toContain('Foyer');
    expect(markup).not.toContain(PRODUCT.en.page);
    expect(markup).toContain('Zhouyi');
    expect(markup).toContain('Tarot');
    expect(markup).not.toContain(PRODUCT['zh-Hans'].page);
    const bar = page(
      'en',
      createElement(TopBar, {
        currentId: null,
        foyerCurrent: true,
        choice: 'system',
        href: (target) => target,
        onNavigate: () => {},
        onScheme: () => {},
        onHistory: () => {},
        count: 0,
      }),
    );
    expect(bar).toContain('Follow the system');
    expect(bar).toContain('>EN<');
    expect(markup).toContain('Waite&#x27;s text');
    expect(markup).not.toContain('\u2019');
  });

  it('uses an apostrophe that does not offer a line break in short English chrome', () => {
    const summary = deskCopy('en').tarotSummary;
    expect(summary).toContain("Waite's text");
    expect(summary).not.toContain('\u2019');
    for (const value of Object.values(deskCopy('en'))) {
      if (typeof value === 'string') expect(value).not.toContain('\u2019');
    }
  });

  it('does not keep the retired phrases', () => {
    const files = [
      'README.md',
      'README.zh-CN.md',
      'package.json',
      'src/branding.ts',
      'index.html',
    ].map((file) => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'));
    const joined = files.join('\n');
    for (const phrase of RETIRED) expect(joined).not.toContain(phrase);
    expect(
      JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).description,
    ).toBe(GITHUB_DESCRIPTION.en);
    expect(readFileSync(new URL('../../README.md', import.meta.url), 'utf8')).toContain(
      GITHUB_DESCRIPTION.en,
    );
    expect(readFileSync(new URL('../../README.zh-CN.md', import.meta.url), 'utf8')).toContain(
      GITHUB_DESCRIPTION['zh-Hans'],
    );
  });
});

describe('glossary', () => {
  it('names every King Wen hexagram, with the readings that are easy to get wrong', () => {
    expect(HEXAGRAM_READINGS.map((item) => item.name)).toEqual(HEXAGRAMS.map((item) => item.name));
    expect(hexagramReading('否')?.pinyin).toBe('Pǐ');
    expect(hexagramReading('贲')?.pinyin).toBe('Bì');
    expect(hexagramReading('解')?.pinyin).toBe('Xiè');
    expect(hexagramReading('屯')?.pinyin).toBe('Zhūn');
    expect(hexagramReading('观')?.pinyin).toBe('Guān');
    expect(hexagramReading('噬嗑')?.pinyin).toBe('Shì Hé');
    expect(hexagramReading('艮')?.pinyin).toBe('Gèn');
    expect(hexagramReading('兑')?.pinyin).toBe('Duì');
    expect(hexagramReading('巽')?.pinyin).toBe('Xùn');
    expect(hexagramReading('夬')?.pinyin).toBe('Guài');
    expect(hexagramReading('姤')?.pinyin).toBe('Gòu');
    expect(hexagramReading('遁')?.pinyin).toBe('Dùn');
    expect(hexagramReading('小畜')?.pinyin).toBe('Xiǎo Xù');
    expect(hexagramReading('大畜')?.pinyin).toBe('Dà Xù');
  });

  it('gives every structural term a Chinese form, an English form, and a source', () => {
    for (const entry of Object.values(TERMS)) {
      expect(entry.zh.length).toBeGreaterThan(0);
      expect(entry.en.length).toBeGreaterThan(0);
      expect(entry.source.length).toBeGreaterThan(0);
    }
    expect(TERMS.originalHexagram.en).toBe('original hexagram');
    expect(TERMS.changedHexagram.en).toBe('changed hexagram');
    expect(TERMS.figureStatement.zh).toBe('卦辞');
    expect(TERMS.upright.en).toBe('upright');
    expect(TERMS.reversed.en).toBe('reversed');
    expect(TERMS.past.en).toBe('Past');
    expect(TERMS.outcome.en).toBe('Outcome');
    expect(TERMS.zhouyi.en).toBe('Zhouyi');
  });

  it('keeps the Chinese card names inside the attested set', () => {
    const majors = new Set<string>(MAJOR_ZH);
    const minors = new Set(
      SUIT_ZH.flatMap((suit) => RANK_ZH.map((rank) => minorNameZh(suit, rank))),
    );
    for (const card of CARDS) {
      if (card.arcana === 'major') expect(majors.has(card.nameZh)).toBe(true);
      else expect(minors.has(card.nameZh)).toBe(true);
    }
    expect(CARD_NAME_VARIANTS.join(' ')).toContain('女皇 / 皇后');
    expect(CARD_NAME_VARIANTS.join(' ')).toContain('王牌 / 首牌');
  });
});
