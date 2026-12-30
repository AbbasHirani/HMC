import type { Category, Product } from './data';
import { stripMarkdown } from './markdown';

// The catalogue pages hand their data to a client component, so all of it is
// written into the page. Keep only what a card, a filter and the search box use:
// every extra byte is re-saved each time the page changes (Vercel ISR writes).

const SNIPPET_LENGTH = 160;

export function toCardProduct(p: Product, ucSlugs: string[] = []): Product {
  return {
    _id: p._id,
    slug: p.slug,
    name: p.name,
    cat: p.cat,
    sub: p.sub,
    subName: p.subName,
    desc: stripMarkdown(p.desc ?? '').slice(0, SNIPPET_LENGTH),
    price: p.price,
    tag: p.tag,
    featured: p.featured,
    images: p.images.map(i => ({ url: i.url, publicId: '' })),
    brand: p.brand,
    brandName: p.brandName,
    brandLogo: p.brandLogo,
    specs: {},
    seo: {},
    ucSlugs,
  };
}

/** Categories without the search-engine text, which only the server needs. */
export function toNavCategories(categories: Category[]): Category[] {
  return categories.map(c => ({ ...c, seo: {}, subs: c.subs.map(s => ({ ...s, seo: {} })) }));
}

export function countByCategory(products: Product[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of products) counts[p.cat] = (counts[p.cat] ?? 0) + 1;
  return counts;
}
