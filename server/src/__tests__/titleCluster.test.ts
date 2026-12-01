import { describe, it, expect } from 'vitest';
import {
  tokenizeTitle,
  computeClusterKey,
  eventKeyToClusterKey,
  jaccardSimilarity,
  overlapCoefficient,
  matchTokens,
  eventKeyWords,
  normalizeEventKey,
  isRoundupTitle,
} from '../utils/title-cluster.js';
import { resolveClusterKey, resolveBatchKeys, type ClusterClaim } from '../utils/authority.js';

describe('tokenizeTitle', () => {
  it('drops latin stopwords and short tokens', () => {
    const tokens = tokenizeTitle('The new OpenAI agent');
    expect(tokens).toContain('openai');
    expect(tokens).toContain('agent');
    expect(tokens).not.toContain('the');
    expect(tokens).not.toContain('new');
  });

  it('builds CJK character bigrams within runs', () => {
    const tokens = tokenizeTitle('开源代理');
    expect(tokens).toEqual(expect.arrayContaining(['开源', '源代', '代理']));
  });

  it('is order-independent as a set', () => {
    const a = new Set(tokenizeTitle('OpenAI 发布 编码代理'));
    const b = new Set(tokenizeTitle('编码代理 OpenAI 发布'));
    expect([...a].sort()).toEqual([...b].sort());
  });
});

describe('computeClusterKey (方案1)', () => {
  it('collapses reordered titles to the same key', () => {
    expect(computeClusterKey('OpenAI 发布编码代理'))
      .toBe(computeClusterKey('发布编码代理 OpenAI'));
  });

  it('separates unrelated titles', () => {
    expect(computeClusterKey('OpenAI 开源编码代理'))
      .not.toBe(computeClusterKey('微软发布 .NET 官方库'));
  });
});

describe('jaccardSimilarity', () => {
  it('is 1 for identical token sets and 0 for disjoint', () => {
    expect(jaccardSimilarity(['a', 'b'], ['a', 'b'])).toBe(1);
    expect(jaccardSimilarity(['a'], ['b'])).toBe(0);
  });
});

describe('resolveClusterKey (方案2)', () => {
  const claim = (tokens: string[]): ClusterClaim => ({ authority: 100, tokens });

  it('returns exact key when already claimed', () => {
    const claims = new Map([['k1', claim(['x', 'y', 'z', 'w'])]]);
    expect(resolveClusterKey(['anything'], 'k1', claims)).toBe('k1');
  });

  it('merges into a similar existing cluster above threshold', () => {
    const aTokens = tokenizeTitle('OpenAI 开源轻量级编码代理 codex');
    const bTokens = tokenizeTitle('OpenAI 开源轻量级编码代理工具 codex');
    const claims = new Map([['existing', claim(aTokens)]]);
    expect(resolveClusterKey(bTokens, 'newkey', claims)).toBe('existing');
  });

  it('does not merge dissimilar titles (keeps its own key)', () => {
    const aTokens = tokenizeTitle('OpenAI 开源轻量级编码代理 codex');
    const bTokens = tokenizeTitle('微软发布 .NET 官方机器学习库 release');
    const claims = new Map([['existing', claim(aTokens)]]);
    expect(resolveClusterKey(bTokens, 'newkey', claims)).toBe('newkey');
  });

  it('skips fuzzy matching for very short titles', () => {
    const claims = new Map([['existing', claim(tokenizeTitle('OpenAI 发布编码代理 codex'))]]);
    expect(resolveClusterKey(tokenizeTitle('codex'), 'newkey', claims)).toBe('newkey');
  });
});

describe('overlapCoefficient', () => {
  it('scores a short title fully contained in a longer one as 1', () => {
    expect(overlapCoefficient(['a', 'b'], ['a', 'b', 'c', 'd', 'e', 'f'])).toBe(1);
  });
  it('is 0 for disjoint sets', () => {
    expect(overlapCoefficient(['a'], ['b'])).toBe(0);
  });
});

describe('resolveClusterKey overlap matching', () => {
  const claim = (tokens: string[]): ClusterClaim => ({ authority: 100, tokens });

  it('merges a short headline into a longer rewrite of the same event', () => {
    const longer = tokenizeTitle('重磅：OpenAI 正式发布 GPT-5.7 模型，推理速度提升 40%，API 价格下调');
    const shorter = tokenizeTitle('OpenAI 正式发布 GPT-5.7 模型');
    const claims = new Map([['existing', claim(longer)]]);
    expect(resolveClusterKey(shorter, 'newkey', claims)).toBe('existing');
  });

  it('still keeps unrelated titles from the same company apart', () => {
    const a = tokenizeTitle('OpenAI 正式发布 GPT-5.7 模型');
    const b = tokenizeTitle('OpenAI 宣布完成新一轮 400 亿美元融资');
    const claims = new Map([['existing', claim(a)]]);
    expect(resolveClusterKey(b, 'newkey', claims)).toBe('newkey');
  });
});

describe('eventKeyToClusterKey', () => {
  it('maps the same eventKey to the same cluster key regardless of title wording', () => {
    const ek = 'anthropic-claude-mythos-critical-infrastructure';
    const a = eventKeyToClusterKey(ek, 'Anthropic scales Claude Mythos to critical infrastructure in 15 countries');
    const b = eventKeyToClusterKey(ek, 'Anthropic将Claude Mythos安全程序扩展至15国关键基础设施');
    expect(a).toBe(b);
  });

  it('produces different keys for different events', () => {
    expect(eventKeyToClusterKey('openai-gpt5-launch', 't1'))
      .not.toBe(eventKeyToClusterKey('anthropic-claude-opus', 't2'));
  });

  it('falls back to token-md5 cluster key when eventKey is missing or too short', () => {
    const title = 'OpenAI releases a new coding agent';
    expect(eventKeyToClusterKey(undefined, title)).toBe(computeClusterKey(title));
    expect(eventKeyToClusterKey('', title)).toBe(computeClusterKey(title));
    expect(eventKeyToClusterKey('ab', title)).toBe(computeClusterKey(title));
  });

  it('is case-insensitive on the eventKey', () => {
    expect(eventKeyToClusterKey('OpenAI-GPT5', 't')).toBe(eventKeyToClusterKey('openai-gpt5', 't'));
  });
});

describe('event matching across languages and wording', () => {
  const claim = (title: string, eventKey?: string): ClusterClaim => ({
    hotspotId: 'h1', authority: 100, tokens: matchTokens('', title), eventWords: eventKeyWords(eventKey),
  });

  it('compares the Chinese titles, not English vs Chinese originals', () => {
    const claims = new Map([['embo', claim('机器人初创公司 Embo 完成 1.1 亿美元种子轮融资')]]);
    const tokens = matchTokens('Robotics startup Embo raises $110M seed', '机器人初创公司 Embo 获 1.1 亿美元种子轮融资');
    expect(resolveClusterKey(tokens, 'new', claims)).toBe('embo');
  });

  it('joins differently worded reports when the event slugs agree', () => {
    const claims = new Map([['anth', claim('Anthropic 否认 Claude 被训练用于破坏工作', 'anthropic-deny-claude-sabotage')]]);
    const tokens = matchTokens('', 'Anthropic否认Claude破坏AI编码工作');
    expect(resolveClusterKey(tokens, 'new', claims)).toBe('new'); // title alone is too weak (0.36)
    expect(resolveClusterKey(tokens, 'new', claims, { eventWords: eventKeyWords('anthropic-denies-claude-sabotage-claims') })).toBe('anth');
  });

  it('keeps similar-looking but different events apart', () => {
    const claims = new Map([['libre', claim('LibreDB Studio：支持本地模型的开源浏览器数据库 IDE', 'libredb-studio-launch')]]);
    const tokens = matchTokens('', 'WebBrain：支持本地模型的开源浏览器智能体');
    expect(resolveClusterKey(tokens, 'new', claims, { eventWords: eventKeyWords('webbrain-browser-agent-launch') })).toBe('new');
  });

  it('needs some title overlap even when slugs share words', () => {
    const claims = new Map([['a', claim('OpenAI 发布 GPT-6 模型', 'openai-gpt-6-release')]]);
    const tokens = matchTokens('', '作家集体起诉 OpenAI 侵犯版权');
    expect(resolveClusterKey(tokens, 'new', claims, { eventWords: eventKeyWords('openai-gpt-6-lawsuit') })).toBe('new');
  });
});

describe('resolveBatchKeys', () => {
  it('lets two reports of one event in the same batch share a cluster', () => {
    const t = matchTokens('', '教育部印发《中小学生人工智能素养框架（2026年版）》');
    const t2 = matchTokens('', '教育部印发《中小学生人工智能素养框架（2026年版）》，将AI素养纳入综合素质评价');
    const keys = resolveBatchKeys([
      { tokens: t, eventWords: [], baseKey: 'k1', passes: true },
      { tokens: t2, eventWords: [], baseKey: 'k2', passes: true },
    ], new Map());
    expect(keys).toEqual(['k1', 'k1']);
  });

  it('does not let an item that will not be stored start an event', () => {
    const t = matchTokens('', '教育部印发《中小学生人工智能素养框架（2026年版）》');
    const keys = resolveBatchKeys([
      { tokens: t, eventWords: [], baseKey: 'k1', passes: false },
      { tokens: t, eventWords: [], baseKey: 'k2', passes: true },
    ], new Map());
    expect(keys[1]).toBe('k2');
  });

  it('does not modify the claims it was given', () => {
    const claims = new Map<string, ClusterClaim>();
    resolveBatchKeys([{ tokens: ['a', 'b', 'c', 'd'], eventWords: [], baseKey: 'k', passes: true }], claims);
    expect(claims.size).toBe(0);
  });
});

describe('normalizeEventKey', () => {
  it('slugifies and rejects junk', () => {
    expect(normalizeEventKey(' Anthropic Deny  Claude_Sabotage ')).toBe('anthropic-deny-claude-sabotage');
    expect(normalizeEventKey('中文')).toBeUndefined();
    expect(normalizeEventKey(42)).toBeUndefined();
  });
});

describe('parseEventKeys', () => {
  it('returns slugs in order and rejects a wrong count', async () => {
    const { parseEventKeys } = await import('../utils/event-key-backfill.js');
    expect(parseEventKeys('{"keys":["A b","embo-raise-seed"]}', 2)).toEqual(['a-b', 'embo-raise-seed']);
    expect(parseEventKeys('{"keys":["a-b-c"]}', 2)).toEqual([undefined, undefined]);
    expect(parseEventKeys('nonsense', 1)).toEqual([undefined]);
  });
});

describe('same-source and roundup guards', () => {
  it('keeps one outlet\'s template-worded items apart', () => {
    const claims = new Map<string, ClusterClaim>([['a', {
      authority: 1, source: 'rss_aws_ml', tokens: matchTokens('', '使用 Amazon Bedrock Agentic Retrieve 构建具备记忆能力的 AI 智能体'),
    }]]);
    const tokens = matchTokens('', '使用 Amazon Bedrock AgentCore 构建 WhatsApp AI 智能体');
    expect(resolveClusterKey(tokens, 'new', claims, { source: 'rss_aws_ml' })).toBe('new');
    // The same pair from different outlets is judged by the normal rules.
    expect(resolveClusterKey(tokens, 'new', claims, { source: 'rss_other' })).toBe(resolveClusterKey(tokens, 'new', claims));
  });

  it('still joins a near-copy from the same outlet', () => {
    const claims = new Map<string, ClusterClaim>([['a', {
      authority: 1, source: 'rss_ithome', tokens: matchTokens('', '腾讯发布AI原生语音助手Chatterfly，首发上线四端'),
    }]]);
    expect(resolveClusterKey(matchTokens('', '腾讯发布 AI 原生语音助手 Chatterfly，首发上线四端'), 'new', claims, { source: 'rss_ithome' })).toBe('a');
  });

  it('treats different authors on a community source as different outlets', () => {
    const claims = new Map<string, ClusterClaim>([['a', {
      authority: 1, source: 'hackernews', tokens: matchTokens('', 'Anthropic 数学家称借助 Claude 证明黎曼猜想'),
    }]]);
    expect(resolveClusterKey(matchTokens('', 'Anthropic数学家声称借助Claude证明黎曼猜想'), 'new', claims, { source: 'hackernews' })).toBe('a');
  });

  it('never merges roundups', () => {
    const news = matchTokens('', 'OpenAI 公布 GPT-6.2 Astra 反蒸馏防护进展');
    const roundup = matchTokens('', 'IT早报：Anthropic研究员预测2027年AI比肩顶尖专家；OpenAI公布反蒸馏防护进展');
    expect(isRoundupTitle('IT早报：Anthropic研究员预测')).toBe(true);
    const claims = new Map<string, ClusterClaim>([['news', { authority: 1, tokens: news }]]);
    expect(resolveClusterKey(roundup, 'r', claims, { roundup: true })).toBe('r');
    const claims2 = new Map<string, ClusterClaim>([['r', { authority: 1, tokens: roundup, roundup: true }]]);
    expect(resolveClusterKey(news, 'news', claims2)).toBe('news');
  });
});
