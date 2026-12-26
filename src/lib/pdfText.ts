import { markdownToHtml } from './markdown';

export type DescRun = { text: string; bold?: boolean; italic?: boolean };
export type DescBlock = { type: 'para' | 'heading' | 'item'; marker?: string; runs: DescRun[] };

const ENTITIES: Record<string, string> = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&amp;': '&' };

/**
 * Turns a Markdown description into the blocks the PDF can draw. It goes through
 * `markdownToHtml` so the sheet reads the Markdown the same way the editor does,
 * and only has to understand the handful of tags that function emits.
 */
export function parseDescription(md: string | null | undefined): DescBlock[] {
  const blocks: DescBlock[] = [];
  let block: DescBlock | null = null;
  let list: 'ul' | 'ol' = 'ul';
  let count = 0;
  let bold = 0;
  let italic = 0;

  for (const [, close, tag, text] of markdownToHtml(md ?? '').matchAll(/<(\/?)([a-z0-9]+)[^>]*>|([^<]+)/g)) {
    if (text !== undefined) {
      block?.runs.push({
        text: text.replace(/&(lt|gt|quot|amp);/g, e => ENTITIES[e]),
        ...(bold > 0 && { bold: true }),
        ...(italic > 0 && { italic: true }),
      });
    } else if (tag === 'strong') {
      bold += close ? -1 : 1;
    } else if (tag === 'em') {
      italic += close ? -1 : 1;
    } else if (tag === 'br') {
      block?.runs.push({ text: '\n' });
    } else if (tag === 'ul' || tag === 'ol') {
      list = tag;
      count = 0;
    } else if (tag === 'p' || tag === 'blockquote' || tag === 'h2' || tag === 'h3' || tag === 'li') {
      if (close) {
        if (block?.runs.length) blocks.push(block);
        block = null;
      } else if (tag === 'li') {
        block = { type: 'item', marker: list === 'ol' ? `${++count}.` : '•', runs: [] };
      } else {
        block = { type: tag.startsWith('h') ? 'heading' : 'para', runs: [] };
      }
    }
  }

  return blocks;
}
