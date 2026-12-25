import { describe, it, expect } from 'vitest';
import { isSafeHref, normalizeHref, markdownToHtml, stripMarkdown } from './markdown';

describe('isSafeHref & normalizeHref', () => {
  it('allows safe https, http, mailto, tel, and single-slash paths', () => {
    expect(isSafeHref('https://hiranimarketingcombines.in')).toBe(true);
    expect(isSafeHref('http://example.com')).toBe(true);
    expect(isSafeHref('mailto:sales@example.com')).toBe(true);
    expect(isSafeHref('tel:+919840159762')).toBe(true);
    expect(isSafeHref('/product/cri-pump')).toBe(true);
  });

  it('rejects javascript, data, and protocol-relative URLs', () => {
    expect(isSafeHref('javascript:alert(1)')).toBe(false);
    expect(isSafeHref('data:text/html,<script>')).toBe(false);
    expect(isSafeHref('//evil.com')).toBe(false);
    expect(normalizeHref('javascript:alert(1)')).toBe('');
  });

  it('prepends https:// to bare domains', () => {
    expect(normalizeHref('www.grundfos.com/specs')).toBe('https://www.grundfos.com/specs');
    expect(normalizeHref('/catalogue/pumps')).toBe('/catalogue/pumps');
  });
});

describe('markdownToHtml', () => {
  it('converts headings, bold, italic, lists, quotes, and links', () => {
    const md = [
      '## Key Features',
      '',
      'Built with **SS 304** and *precision* impeller.',
      '',
      '- High flow rate',
      '- See [spec sheet](https://example.com/my_spec_file.pdf)',
      '',
      '1. Connect supply',
      '2. Prime pump',
      '',
      '> Ideal for coastal humidity.',
    ].join('\n');

    const html = markdownToHtml(md);
    expect(html).toContain('<h2>Key Features</h2>');
    expect(html).toContain('<strong>SS 304</strong>');
    expect(html).toContain('<em>precision</em>');
    expect(html).toContain('<ul><li>High flow rate</li><li>See <a href="https://example.com/my_spec_file.pdf" target="_blank" rel="noopener noreferrer">spec sheet</a></li></ul>');
    expect(html).toContain('<ol><li>Connect supply</li><li>Prime pump</li></ol>');
    expect(html).toContain('<blockquote>Ideal for coastal humidity.</blockquote>');
  });

  it('escapes raw HTML while keeping internal paths relative', () => {
    const html = markdownToHtml('Rating < 5 bar & [related](/product/a_b)');
    expect(html).toContain('&lt; 5 bar &amp;');
    expect(html).toContain('<a href="/product/a_b">related</a>');
    expect(html).not.toContain('<em>');
  });
});

describe('stripMarkdown', () => {
  it('removes markdown syntax while preserving readable content', () => {
    const md = '## Features\n\n**1.5 HP** *monoblock* with [manual](https://example.com).\n\n- Brass impeller\n> Built for Chennai';
    expect(stripMarkdown(md)).toBe(
      'Features\n\n1.5 HP monoblock with manual.\n\n• Brass impeller\nBuilt for Chennai'
    );
  });

  it('leaves plain descriptions unchanged', () => {
    expect(stripMarkdown('A pump.')).toBe('A pump.');
  });
});
