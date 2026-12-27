import { describe, it, expect } from 'vitest';
import {
  DEFAULT_INDEXNOW_KEY,
  buildIndexNowUrlList,
  getIndexNowConfig,
} from './indexnow';

describe('getIndexNowConfig', () => {
  it('derives host and keyLocation from provided site URL', () => {
    const cfg = getIndexNowConfig('https://hiranimarketingcombines.in/');
    expect(cfg.site).toBe('https://hiranimarketingcombines.in');
    expect(cfg.host).toBe('hiranimarketingcombines.in');
    expect(cfg.key).toBe(DEFAULT_INDEXNOW_KEY);
    expect(cfg.keyLocation).toBe(
      `https://hiranimarketingcombines.in/${DEFAULT_INDEXNOW_KEY}.txt`
    );
  });

  it('keeps subdomains or host ports aligned between host and keyLocation', () => {
    const cfg = getIndexNowConfig('https://hiranimarketing.vercel.app');
    expect(cfg.host).toBe('hiranimarketing.vercel.app');
    expect(cfg.keyLocation).toBe(
      `https://hiranimarketing.vercel.app/${DEFAULT_INDEXNOW_KEY}.txt`
    );
  });
});

describe('buildIndexNowUrlList', () => {
  const cfg = getIndexNowConfig('https://hiranimarketingcombines.in');

  it('resolves relative paths, drops duplicates, and rejects foreign hosts', () => {
    const urls = buildIndexNowUrlList(
      [
        '/',
        '/product/cri-pump',
        '/product/cri-pump',
        'https://hiranimarketingcombines.in/catalogue',
        'https://evil.example.com/phishing',
        'not a valid url',
        '',
      ],
      cfg
    );

    expect(urls).toEqual([
      'https://hiranimarketingcombines.in/',
      'https://hiranimarketingcombines.in/product/cri-pump',
      'https://hiranimarketingcombines.in/catalogue',
    ]);
  });
});
