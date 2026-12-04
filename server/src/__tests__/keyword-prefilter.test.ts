import { describe, it, expect } from 'vitest';
import { looksLikeNonNewsPage, titleLooksAiRelated, needsKeywordPrefilter } from '../utils/keyword-prefilter';

describe('looksLikeNonNewsPage', () => {
  it('blocks portal/login URLs', () => {
    expect(looksLikeNonNewsPage('https://partnerhub.anthropic.com/signin', 'Welcome to EULER!')).toBe(true);
    expect(looksLikeNonNewsPage('https://app.example.com/login', 'Sign In')).toBe(true);
    expect(looksLikeNonNewsPage('https://console.openai.com/dashboard', 'Dashboard')).toBe(true);
    expect(looksLikeNonNewsPage('https://hub.example.com/auth/', 'Auth Portal')).toBe(true);
  });

  it('blocks welcome/auth titles', () => {
    expect(looksLikeNonNewsPage('https://example.com/news', 'Welcome to EULER! - Anthropic')).toBe(true);
    expect(looksLikeNonNewsPage('https://example.com/page', 'Sign in to continue')).toBe(true);
    expect(looksLikeNonNewsPage('https://example.com/zh', '欢迎使用控制台')).toBe(true);
    expect(looksLikeNonNewsPage('https://example.com/zh', '登录您的账户')).toBe(true);
  });

  it('allows normal news URLs and titles', () => {
    expect(looksLikeNonNewsPage('https://www.anthropic.com/news/claude-opus', 'Anthropic Releases Claude Opus 4')).toBe(false);
    expect(looksLikeNonNewsPage('https://blog.openai.com/gpt5', 'OpenAI launches GPT-5')).toBe(false);
    expect(looksLikeNonNewsPage('https://news.example.com/ai-breakthrough', 'New AI breakthrough announced')).toBe(false);
  });
});

describe('titleLooksAiRelated', () => {
  it('matches AI keywords', () => {
    expect(titleLooksAiRelated('OpenAI 发布 GPT-5')).toBe(true);
    expect(titleLooksAiRelated('Anthropic Claude Opus reaches AGI')).toBe(true);
    expect(titleLooksAiRelated('大模型训练成本下降')).toBe(true);
  });

  it('rejects non-AI titles', () => {
    expect(titleLooksAiRelated('政策解读：经济形势分析')).toBe(false);
    expect(titleLooksAiRelated('Stock market updates for today')).toBe(false);
  });

  it('matches short acronyms as words, in Chinese text and in lowercase', () => {
    expect(titleLooksAiRelated('华为发布AI芯片')).toBe(true);
    expect(titleLooksAiRelated('Microsoft Releases MAI-Transcribe-2.5')).toBe(true);
    expect(titleLooksAiRelated('Why GenAI pilots stall')).toBe(true);
    expect(titleLooksAiRelated('best ai coding tool for beginners?')).toBe(true);
    expect(titleLooksAiRelated('Comparing open LLMs for RAG pipelines')).toBe(true);
    expect(titleLooksAiRelated('GPT4o vs Claude')).toBe(true);
    expect(titleLooksAiRelated('AIGC 应用增长')).toBe(true);
    expect(titleLooksAiRelated('智元创新（AGIBOT）与蓝思科技达成战略合作')).toBe(true);
  });

  it('ignores acronyms hidden inside ordinary words', () => {
    // Real Joho no Todai and InfoQ titles that used to pass on "ai"/"agi"/"rag" substrings.
    expect(titleLooksAiRelated('Windows 11’s Once-a-Month Restart Schedule Is Coming to Managed PCs', 'The company said the change applies to managed devices.')).toBe(false);
    expect(titleLooksAiRelated('GOG Invites Players to Put Game Boxes and Their Memories on a World Map', 'Players can add an image to a page.')).toBe(false);
    expect(titleLooksAiRelated('Cloudflare Moves Its Post-Quantum Migration Deadline to the End of 2027', 'Storage and average latency details.')).toBe(false);
    expect(titleLooksAiRelated('Airbnb 借助 Chronon 将推荐延迟从两天缩短至秒级')).toBe(false);
  });
});

describe('needsKeywordPrefilter', () => {
  it('returns true for generic news sources', () => {
    expect(needsKeywordPrefilter('ithome')).toBe(true);
    expect(needsKeywordPrefilter('36kr')).toBe(true);
  });

  it('returns false for AI-focused sources', () => {
    expect(needsKeywordPrefilter('openai')).toBe(false);
    expect(needsKeywordPrefilter('anthropic')).toBe(false);
  });
});
