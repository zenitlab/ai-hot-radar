import type { Locale } from './i18n';

/**
 * English names and descriptions for the topics defined (in Chinese) in
 * server/src/topics/topics.config.ts, keyed by slug. The API stays
 * Chinese-only; English pages look the copy up here. A topic missing from
 * this table falls back to its Chinese name, so adding a topic on the server
 * never breaks the English site; add its line here when you do.
 */
const TOPICS_EN: Record<string, { name: string; description: string }> = {
  openai: { name: 'OpenAI / ChatGPT', description: 'Everything OpenAI: GPT models, ChatGPT, Codex, Sora and company news.' },
  anthropic: { name: 'Anthropic / Claude', description: 'Everything Anthropic: Claude models, Claude Code, safety research and company news.' },
  google: { name: 'Google / Gemini', description: 'Google and DeepMind: Gemini, Gemma, Veo and research.' },
  meta: { name: 'Meta / Llama', description: "Meta's AI news: the open Llama models, FAIR research and products." },
  microsoft: { name: 'Microsoft / Copilot', description: "Microsoft's AI news: Copilot, Azure AI and model partnerships." },
  nvidia: { name: 'NVIDIA', description: 'NVIDIA: GPUs, CUDA, AI infrastructure and company news.' },
  xai: { name: 'xAI / Grok', description: "xAI's Grok models and products." },
  apple: { name: 'Apple', description: "Apple's AI news: Apple Intelligence, Siri and on-device models." },
  mistral: { name: 'Mistral AI', description: 'Model releases and products from Mistral AI.' },
  deepseek: { name: 'DeepSeek', description: "DeepSeek's model releases, API and open-source work." },
  qwen: { name: 'Alibaba / Qwen', description: "Alibaba and Alibaba Cloud's AI news: the Qwen models and products." },
  bytedance: { name: 'ByteDance / Doubao', description: "ByteDance's AI news: Doubao, Volcano Engine, the Seed models and products." },
  moonshot: { name: 'Moonshot AI / Kimi', description: "Moonshot AI's Kimi models and products." },
  zhipu: { name: 'Zhipu / GLM', description: "Zhipu AI's GLM models, Qingyan and open-source work." },
  minimax: { name: 'MiniMax', description: 'Model releases and products from MiniMax.' },
  tencent: { name: 'Tencent / Hunyuan', description: "Tencent's AI news: the Hunyuan models, Yuanbao and products." },
  baidu: { name: 'Baidu / ERNIE', description: "Baidu's AI news: the ERNIE models and products." },

  agent: { name: 'Agents', description: 'Agents, multi-agent systems, MCP and computer use.' },
  coding: { name: 'AI coding', description: 'AI coding tools and practice: Claude Code, Cursor, Codex, Copilot and more.' },
  reasoning: { name: 'Reasoning & math', description: 'Model reasoning, chain of thought and mathematical proof.' },
  inference: { name: 'Inference & infra', description: 'Serving, acceleration, quantization and deployment of large models.' },
  multimodal: { name: 'Multimodal', description: 'Vision-language models and multimodal understanding.' },
  image: { name: 'Image generation', description: 'Text-to-image and image editing models and tools.' },
  video: { name: 'AI video', description: 'Video generation models and tools.' },
  audio: { name: 'Speech & audio', description: 'Speech recognition, text-to-speech, voice and music models.' },
  robotics: { name: 'Embodied AI', description: 'Robotics and embodied intelligence.' },
  'open-source': { name: 'Open source', description: 'Open models, open-source tools and the ecosystem around them.' },
  chips: { name: 'Chips & compute', description: 'AI chips, data centers and compute supply.' },
  safety: { name: 'Safety & alignment', description: 'AI safety, alignment and security research.' },
  policy: { name: 'Policy & regulation', description: 'AI laws, regulation and government policy.' },
  funding: { name: 'Funding & capital', description: 'Funding rounds, IPOs and deals in AI.' },
  'model-release': { name: 'Model releases', description: 'New models and model updates.' },
  product: { name: 'Products', description: 'AI product launches and updates.' },
  research: { name: 'Research papers', description: 'Papers and research results.' },
  industry: { name: 'Industry', description: 'Company news, partnerships and the business of AI.' },
  tutorial: { name: 'Tutorials', description: 'Guides, tips and hands-on practice.' },
  community: { name: 'Community', description: 'What developers and the community are discussing.' },
};

const GROUPS_EN: Record<string, { name: string; description: string }> = {
  company: { name: 'Companies & models', description: 'Follow models, products and company news by vendor' },
  direction: { name: 'Technical directions', description: 'Follow progress by field' },
  type: { name: 'Content types', description: 'Browse by kind of content' },
};

export function topicCopy(slug: string, zh: { name: string; description: string }, locale: Locale) {
  return locale === 'en' ? TOPICS_EN[slug] ?? zh : zh;
}

export function topicGroupCopy(group: string, zh: { name: string; description: string }, locale: Locale) {
  return locale === 'en' ? GROUPS_EN[group] ?? zh : zh;
}
