import { describe, expect, it } from 'vitest';
import { countByCategory, toCardProduct } from './catalogueData';
import type { Product } from './data';

const product = {
  _id: '1', slug: 'a', name: 'A', cat: 'pumps', sub: 's', subName: 'S',
  desc: '**Bold** start. ' + 'long '.repeat(200), spec: 'full text', price: null, tag: null, featured: false,
  images: [{ url: 'u', publicId: 'p', alt: 'long alt' }], specs: { Length: '1 m' }, seo: { title: 't' },
  brand: null,
} as Product;

describe('toCardProduct', () => {
  it('keeps only a short plain-text snippet and the image addresses', () => {
    const card = toCardProduct(product, ['farm']);
    expect(card.desc.startsWith('Bold start.')).toBe(true);
    expect(card.desc.length).toBeLessThanOrEqual(160);
    expect(card.images).toEqual([{ url: 'u', publicId: '' }]);
    expect(card.specs).toEqual({});
    expect(card.seo).toEqual({});
    expect(card.spec).toBeUndefined();
    expect(card.ucSlugs).toEqual(['farm']);
  });
});

describe('countByCategory', () => {
  it('counts products per category', () => {
    expect(countByCategory([product, product, { ...product, cat: 'tanks' }])).toEqual({ pumps: 2, tanks: 1 });
  });
});
