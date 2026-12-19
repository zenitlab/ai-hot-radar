import { afterEach, describe, expect, it, vi } from 'vitest';
import { TwitterService } from '../services/twitter.service';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('TwitterService provider routing', () => {
  it('reads a nested timeline and sends only the selected key', async () => {
    vi.stubEnv('BLIPBIRD_API_KEY', 'new');
    vi.stubEnv('TWITTER_API_KEY', 'old');
    const tweet = { id: '42', text: 'post', author: { name: 'Ada' } };
    const get = vi.fn().mockResolvedValue(Response.json({ data: { tweets: [tweet] } }));
    vi.stubGlobal('fetch', get);
    const rows = await new TwitterService().getUserTweets('ada');
    expect(rows[0].sourceId).toBe('42');
    const [url, options] = get.mock.calls[0];
    expect(url).toBe('https://api.blipbird.com/twitter/user/last_tweets?userName=ada');
    expect(options.headers['X-API-Key']).toBe('new');
    expect(options.redirect).toBe('error');
  });

  it('retains the legacy host and reports discontinued reads', async () => {
    vi.stubEnv('BLIPBIRD_API_KEY', '');
    vi.stubEnv('TWITTER_API_KEY', 'old');
    const get = vi.fn().mockResolvedValue(new Response(null, { status: 410 }));
    vi.stubGlobal('fetch', get);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await new TwitterService().getTrends()).toEqual([]);
    expect(new URL(get.mock.calls[0][0]).origin).toBe('https://api.twitterapi.io');
    expect(log.mock.calls[0][1].message).toContain('410');
  });

  it('does not contact a provider when disabled', async () => {
    vi.stubEnv('BLIPBIRD_API_KEY', '');
    vi.stubEnv('TWITTER_API_KEY', '');
    const get = vi.fn();
    vi.stubGlobal('fetch', get);
    expect(await new TwitterService().getUserTweets('ada')).toEqual([]);
    expect(get).not.toHaveBeenCalled();
  });
});
