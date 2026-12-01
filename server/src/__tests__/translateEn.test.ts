import { describe, it, expect } from 'vitest';
import {
  acceptSummaryEn,
  acceptTitleEn,
  buildTranslateEnMessages,
  parseTranslationsEn,
  translationEnNeeds,
  type TranslateEnItem,
} from '../utils/translate-en.js';
import { unsupportedTermsEn, isEnglishText, groundSummaryEn } from '../utils/writing-rules.js';

const item = (over: Partial<TranslateEnItem> = {}): TranslateEnItem => ({
  id: 'a',
  title: '腾讯发布AI原生语音助手Chatterfly，首发上线四端',
  titleZh: '腾讯发布AI原生语音助手Chatterfly，首发上线四端',
  summary: '腾讯发布 AI 原生语音助手 Chatterfly，首发覆盖手机、电脑等四端。',
  content: '腾讯今天发布AI原生语音助手Chatterfly，首发上线iOS、安卓、Windows和Mac四端，支持实时语音对话与任务执行。'.repeat(4),
  source: 'rss_ithome',
  authorName: 'IT之家',
  ...over,
});

describe('translationEnNeeds', () => {
  it('asks for an English title only when the original is not English', () => {
    expect(translationEnNeeds(item()).title).toBe(true);
    expect(translationEnNeeds(item({ title: 'Anthropic denies Claude was trained to sabotage work' })).title).toBe(false);
  });

  it('skips fields that are already written', () => {
    expect(translationEnNeeds(item({ titleEn: 'x', summaryEn: 'y' }))).toEqual({ title: false, summary: false });
  });
});

describe('unsupportedTermsEn', () => {
  const src = item().content;
  it('accepts names from the source and English names of Chinese companies', () => {
    expect(unsupportedTermsEn('Tencent launches AI-native voice assistant Chatterfly on four platforms', src)).toEqual([]);
  });

  it('flags versions and variant names the source does not contain', () => {
    expect(unsupportedTermsEn('Tencent launches Chatterfly 2.0 with Hunyuan-T2', src)).toEqual(expect.arrayContaining(['2.0', 'T2']));
    expect(unsupportedTermsEn('Tencent launches Chatterfly Pro', src)).toEqual(['Pro']);
    expect(unsupportedTermsEn('IBIDEN plans a new plant', src)).toEqual(['IBIDEN']);
  });

  it('accepts unit conversions, title case and translated place names (live-run cases)', () => {
    const trendforce = '集邦咨询：今年全球 AR 眼镜出货将达 131 万台，2030 年有望增至 3211 万台，TrendForce';
    expect(unsupportedTermsEn('TrendForce Forecasts 1.31 Million Global AR Glasses Shipments, 32.11 Million by 2030', trendforce)).toEqual([]);
    expect(unsupportedTermsEn('IBIDEN plans 171.5 billion yen investment in Gifu Prefecture', '日企 IBIDEN 宣布投资 1715 亿日元，岐阜县')).toEqual([]);
  });

  it('accepts versioned names written as in the source', () => {
    expect(unsupportedTermsEn('OpenAI releases GPT-6.2 Astra and Sol', 'OpenAI 发布 GPT-6.2 Astra 和 Sol 模型')).toEqual([]);
  });
});

describe('acceptTitleEn', () => {
  const src = item().content + item().title;
  it('keeps a faithful headline', () => {
    expect(acceptTitleEn('"Tencent launches AI-native voice assistant Chatterfly."', src)).toBe('Tencent launches AI-native voice assistant Chatterfly');
  });

  it('rejects Chinese, invented names and invented years', () => {
    expect(acceptTitleEn('腾讯发布 Chatterfly', src)).toBe('');
    expect(acceptTitleEn('Tencent launches Chatterfly Pro', src)).toBe('');
    expect(acceptTitleEn('Tencent launches Chatterfly in 2026', src)).toBe('');
  });
});

describe('acceptSummaryEn', () => {
  const src = item().content;
  it('drops filler sentences about reactions', () => {
    const s = acceptSummaryEn('Tencent launched the voice assistant Chatterfly on four platforms. The launch sparked wide discussion online.', src, src.length);
    expect(s).toBe('Tencent launched the voice assistant Chatterfly on four platforms.');
  });

  it('does not split sentences at decimal points', () => {
    const s = 'Google released a guide using Gemini 3.1 Pro as the teacher model. It raised $1.5 billion.';
    expect(groundSummaryEn(s, 'x'.repeat(400), 400)).toBe(s);
  });

  it('keeps one sentence for a thin source', () => {
    expect(groundSummaryEn('One. Two.', 'short', 5)).toBe('One.');
  });

  it('rejects summaries about the article itself', () => {
    expect(acceptSummaryEn('The article describes how Tencent launched Chatterfly.', src, src.length)).toBe('');
  });
});

describe('parseTranslationsEn', () => {
  it('keeps passing fields and drops failing ones', () => {
    const items = [item(), item({ id: 'b' })];
    const raw = JSON.stringify([
      { i: 1, titleEn: 'Tencent launches AI-native voice assistant Chatterfly', summaryEn: 'Tencent launched the AI-native voice assistant Chatterfly on iOS, Android, Windows and Mac.' },
      { i: 2, titleEn: 'Tencent launches Chatterfly Ultra 3', summaryEn: 'Tencent launched Chatterfly.' },
    ]);
    const out = parseTranslationsEn(`Here you go:\n${raw}`, items);
    expect(out.get('a')).toEqual({
      titleEn: 'Tencent launches AI-native voice assistant Chatterfly',
      summaryEn: 'Tencent launched the AI-native voice assistant Chatterfly on iOS, Android, Windows and Mac.',
    });
    expect(out.get('b')).toEqual({ summaryEn: 'Tencent launched Chatterfly.' });
  });

  it('survives garbage', () => {
    expect(parseTranslationsEn('no json', [item()]).size).toBe(0);
  });
});

describe('buildTranslateEnMessages', () => {
  it('marks feed text as untrusted and lists the fields to write', () => {
    const [sys, user] = buildTranslateEnMessages([item()]);
    expect(sys.content).toContain('不可信');
    expect(user.content).toContain('Write: titleEn, summaryEn');
  });

  it('isEnglishText tells English from Chinese', () => {
    expect(isEnglishText('GPT-6.2 Astra and Sol')).toBe(true);
    expect(isEnglishText('OpenAI 发布 GPT-6.2')).toBe(false);
  });
});
