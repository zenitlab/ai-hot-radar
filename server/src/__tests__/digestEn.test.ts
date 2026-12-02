import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { DigestService, type DigestData } from '../digest/digest.service.js';
import {
  assembleDigestEn,
  chunkSegments,
  digestSegments,
  parseDigestEn,
  reportsByUrl,
  ruleDigestEn,
  type DigestReport,
} from '../utils/digest-en.js';

const reports: DigestReport[] = [
  {
    url: 'https://a.example/qwen',
    title: '阿里发布 Qwen4-Max，API 价格下调 50%',
    titleZh: null,
    titleEn: 'Alibaba releases Qwen4-Max and cuts API prices by 50%',
    summary: '阿里云发布 Qwen4-Max 模型，API 价格下调 50%。',
    summaryEn: 'Alibaba Cloud released Qwen4-Max and cut its API price by 50%.',
    content: '阿里云今天发布 Qwen4-Max 模型，API 价格下调 50%。',
  },
  {
    url: 'https://b.example/claude',
    title: 'Anthropic ships Claude Code 3 with background agents',
    titleZh: 'Anthropic 发布 Claude Code 3，支持后台智能体',
    titleEn: null,
    summary: 'Claude Code 3 可在后台运行多个智能体。',
    summaryEn: null,
    content: 'Anthropic today shipped Claude Code 3, which runs several agents in the background.',
  },
  {
    url: 'https://c.example/brief',
    title: '某创业公司完成融资',
    titleZh: null,
    titleEn: null,
    summary: null,
    summaryEn: null,
    content: '',
  },
];

const data: DigestData = {
  summary: '阿里降价，Anthropic 发力编程智能体',
  highlights: [
    {
      title: '阿里发布 Qwen4-Max 并降价 50%',
      summary: '阿里云发布 Qwen4-Max，API 价格下调一半。',
      whyImportant: '国内大模型价格战继续，开发者调用成本下降。',
      affects: ['中文LLM', 'API 成本'],
      source: 'rss_ithome',
      url: 'https://a.example/qwen',
    },
    {
      title: 'Anthropic 发布 Claude Code 3',
      summary: 'Claude Code 3 支持后台运行多个智能体。',
      whyImportant: '',
      affects: [],
      source: 'rss_anthropic',
      url: 'https://b.example/claude',
    },
  ],
  domestic: [{ title: '某创业公司完成融资', summary: '', source: 'rss_36kr', url: 'https://c.example/brief' }],
  international: [],
  modelIntel: [{ model: 'Qwen4-Max', change: '降价', detail: 'API 价格下调 50%', impact: '降低调用成本' }],
  products: [],
  community: [],
  papers: [],
  briefs: [{ title: 'Anthropic 发布 Claude Code 3，支持后台智能体', source: 'rss_anthropic', url: 'https://b.example/claude' }],
  generatedAt: '2026-12-02T00:05:00.000Z',
  itemCount: 3,
};

const byUrl = reportsByUrl(reports);

describe('digest English segments', () => {
  const segments = digestSegments(data, byUrl);
  const ids = segments.map((s) => s.id);

  it('covers every text field, translating fixed change labels by rule', () => {
    expect(ids).toContain('summary');
    expect(ids).toContain('h0.why');
    expect(ids).toContain('h0.affects');
    expect(ids).not.toContain('h1.why'); // empty
    expect(ids).not.toContain('model0.change'); // 降价 → Price cut by rule
    expect(ids).not.toContain('model0.model'); // already Latin
    expect(segments.find((s) => s.id === 'h1.title')?.hint).toBe(reports[1].title);
  });

  it('chunks long digests', () => {
    const chunks = chunkSegments(segments, 3);
    expect(chunks.every((c) => c.length <= 3)).toBe(true);
    expect(chunks.flat()).toEqual(segments);
  });

  it('rejects invented numbers and names, and Chinese left in', () => {
    const got = parseDigestEn(
      JSON.stringify({
        summary: 'Alibaba cuts prices while Anthropic pushes coding agents',
        'h0.title': 'Alibaba releases Qwen4-Max and cuts prices by 50%',
        'h0.summary': 'Alibaba Cloud released Qwen4-Max and cut API prices by 70%.', // 70 is invented
        'h0.why': 'The price war among Chinese models continues, lowering costs for developers.',
        'h0.affects': 'Chinese LLMs | API costs',
        'h1.title': 'Anthropic releases Claude Code 3 and GPT-7', // GPT-7 is invented
        'h1.summary': 'Claude Code 3 运行多个智能体', // still Chinese
        'model0.detail': 'API prices down 50%',
        'model0.impact': 'Lower costs for callers',
      }),
      segments,
    );
    expect(got.get('h0.title')).toBe('Alibaba releases Qwen4-Max and cuts prices by 50%');
    expect(got.has('h0.summary')).toBe(false);
    expect(got.has('h1.title')).toBe(false);
    expect(got.has('h1.summary')).toBe(false);
    expect(got.get('h0.affects')).toBe('Chinese LLMs | API costs');
  });

  it('assembles with fallbacks and never keeps Chinese', () => {
    const en = assembleDigestEn(
      data,
      new Map([
        ['summary', 'Alibaba cuts prices while Anthropic pushes coding agents'],
        ['h0.title', 'Alibaba releases Qwen4-Max and cuts prices by 50%'],
        ['h0.affects', 'Chinese LLMs | API costs'],
        ['model0.detail', 'API prices down 50%'],
      ]),
      byUrl,
    );
    expect(en.highlights[0]).toMatchObject({
      title: 'Alibaba releases Qwen4-Max and cuts prices by 50%',
      summary: reports[0].summaryEn, // rejected summary → report's English summary
      affects: ['Chinese LLMs', 'API costs'],
      url: 'https://a.example/qwen',
    });
    expect(en.highlights[1].title).toBe(reports[1].title); // English original title
    expect(en.domestic).toEqual([]); // no English anywhere for it
    expect(en.modelIntel[0]).toMatchObject({ model: 'Qwen4-Max', change: 'Price cut' });
    expect(en.briefs?.map((b) => b.title)).toEqual([reports[1].title]);
    expect(en.fromGeneratedAt).toBe(data.generatedAt);
    expect(JSON.stringify(en.highlights) + JSON.stringify(en.briefs) + en.summary).not.toMatch(/[一-鿿]/u);
  });

  it('builds a rule-based English digest without the model', () => {
    const en = ruleDigestEn({ ...data, fallback: true }, byUrl);
    expect(en.summary).toBe('');
    expect(en.modelIntel).toEqual([]);
    expect(en.highlights.map((h) => h.title)).toEqual([reports[0].titleEn, reports[1].title]);
  });
});

describe('digest English schedule', () => {
  it('runs translateRecentEn hourly at :45', () => {
    const fn = (DigestService.prototype as unknown as Record<string, object>).translateRecentEn;
    expect((Reflect.getMetadata('SCHEDULE_CRON_OPTIONS', fn) as { cronTime?: string })?.cronTime).toBe('0 45 * * * *');
  });
});
