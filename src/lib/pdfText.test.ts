import { describe, it, expect } from 'vitest';
import { parseDescription } from './pdfText';

describe('parseDescription', () => {
  it('keeps paragraphs, bold text and lists as separate blocks', () => {
    expect(parseDescription('Made of **SS 304** & brass.\n\n- One\n- Two\n\n1. First')).toEqual([
      { type: 'para', runs: [{ text: 'Made of ' }, { text: 'SS 304', bold: true }, { text: ' & brass.' }] },
      { type: 'item', marker: '•', runs: [{ text: 'One' }] },
      { type: 'item', marker: '•', runs: [{ text: 'Two' }] },
      { type: 'item', marker: '1.', runs: [{ text: 'First' }] },
    ]);
  });

  it('returns nothing for an empty description', () => {
    expect(parseDescription('')).toEqual([]);
  });
});
