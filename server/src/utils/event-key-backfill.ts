import { UNTRUSTED_NOTE } from './writing-rules';
import { normalizeEventKey } from './title-cluster';

/**
 * Event slugs for rows stored before scoring returned one, used by
 * regroup-recent-clusters.ts. One call labels a whole batch of headlines, and
 * because the model sees them together it gives reports of the same event the
 * same slug. Not reader-facing text: the slug is only a grouping key.
 */
export const EVENT_KEY_BATCH = 40;

export function buildEventKeyMessages(titles: string[]): Array<{ role: 'system' | 'user'; content: string }> {
  return [
    {
      role: 'system',
      content: `你给新闻标题标注事件标识，用来把不同媒体对同一件事的报道归为一组。
${UNTRUSTED_NOTE}
规则：
- 每条输出一个 eventKey：全小写英文单词、连字符连接，3-6 个词，只写核心主体 + 核心动作 + 核心对象
- 同一件事（无论中文英文、怎么改写）必须输出【完全相同】的 eventKey；不同的事不能相同
- 动词用常见原形（release / launch / acquire / sue / deny / raise），不写国家、日期、数量、媒体名
只输出 JSON：{"keys": ["...", "..."]}，顺序和条数与输入一致。`,
    },
    { role: 'user', content: titles.map((t, i) => `${i + 1}. ${t.replace(/\s+/gu, ' ').slice(0, 200)}`).join('\n') },
  ];
}

/** Slugs in input order; undefined where the model gave nothing usable or the count is off. */
export function parseEventKeys(raw: string, count: number): Array<string | undefined> {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return Array(count).fill(undefined);
  try {
    const keys = JSON.parse(match[0]).keys;
    if (!Array.isArray(keys) || keys.length !== count) return Array(count).fill(undefined);
    return keys.map((k: unknown) => normalizeEventKey(k));
  } catch {
    return Array(count).fill(undefined);
  }
}
