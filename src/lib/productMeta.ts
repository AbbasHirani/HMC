// The automatic meta title and description of a product page. Shared by the
// page itself and the admin's Google preview, so the two cannot drift apart.
import { stripMarkdown } from './markdown';

const MAX_TITLE = 60;
const SUFFIX = ' — Buy in Chennai';

/** Keeps the title within 60 characters, dropping the brand first, then words. */
export function autoProductTitle(name: string, brandName?: string | null): string {
  const brand = brandName ? ` by ${brandName}` : '';
  const full = `${name}${brand}${SUFFIX}`;
  if (full.length <= MAX_TITLE) return full;
  if (full.length - brand.length <= MAX_TITLE) return `${name}${SUFFIX}`;
  return `${name.slice(0, MAX_TITLE - SUFFIX.length).replace(/\s\S*$/, '')}${SUFFIX}`;
}

export function autoProductDescription(name: string, desc: string): string {
  const plain = stripMarkdown(desc);
  // Cut at a word boundary so the appended sentence doesn't look broken.
  const base = plain.length > 140 ? plain.slice(0, 140).replace(/\s+\S*$/, '') + '…' : plain;
  return base
    ? `${base} Available at Hirani Marketing Combines, Parrys, Chennai.`
    : `Buy ${name} in Chennai at Hirani Marketing Combines. Genuine product, expert advice, workshop servicing available.`;
}
