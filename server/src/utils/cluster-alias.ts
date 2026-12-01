/**
 * Old event addresses after a merge (ClusterAlias rows): follow fromKey →
 * toKey until a key that is not an alias. Merges can chain (A → B, later
 * B → C), so this follows several hops; a cycle, which a bad manual edit could
 * create, stops the walk instead of looping.
 */
export const MAX_ALIAS_HOPS = 8;

export async function followAlias(
  key: string,
  lookup: (fromKey: string) => Promise<string | null>,
): Promise<string | null> {
  const seen = new Set([key]);
  let current = key;
  for (let i = 0; i < MAX_ALIAS_HOPS; i++) {
    const next = await lookup(current);
    if (!next || seen.has(next)) break;
    seen.add(next);
    current = next;
  }
  return current === key ? null : current;
}
