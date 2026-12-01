import { describe, it, expect } from 'vitest';
import { followAlias } from '../utils/cluster-alias.js';

const table = (rows: Record<string, string>) => async (k: string) => rows[k] ?? null;

describe('followAlias', () => {
  it('returns null for a key that is not an alias', async () => {
    expect(await followAlias('a', table({}))).toBeNull();
  });

  it('follows a chain of merges to the surviving event', async () => {
    expect(await followAlias('a', table({ a: 'b', b: 'c' }))).toBe('c');
  });

  it('stops on a cycle instead of looping', async () => {
    expect(await followAlias('a', table({ a: 'b', b: 'a' }))).toBe('b');
    expect(await followAlias('a', table({ a: 'a' }))).toBeNull();
  });
});
