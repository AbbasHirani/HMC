// Cloudinary delivery optimization: f_auto serves WebP/AVIF where supported,
// q_auto picks a visually-lossless compression level. maxWidth adds a
// c_limit cap (never upscales, only shrinks originals bigger than that) so
// `next/image` — which runs with `unoptimized: true` and therefore does no
// resizing of its own — doesn't ship a full-resolution original to a phone
// screen. Idempotent and safe on non-Cloudinary URLs (returned untouched).
// The PDF renderer can only draw JPEG and PNG, and silently leaves a gap for
// anything else, so ask Cloudinary for a JPEG (transparency flattened to white)
// at print size. Non-Cloudinary URLs are returned untouched.
export function pdfImage(url: string): string {
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  return url.replace('/upload/', '/upload/f_jpg,q_auto:good,b_white,w_1000,c_limit/');
}

export function cdn(url: string | null | undefined, maxWidth?: number): string {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  if (/\/upload\/[^/]*\bf_auto\b/.test(url)) return url;
  const transform = maxWidth ? `f_auto,q_auto,w_${maxWidth},c_limit` : 'f_auto,q_auto';
  return url.replace('/upload/', `/upload/${transform}/`);
}

/** The sizes the storefront asks for: gallery thumbnail, product card and main photo. */
export const STOREFRONT_WIDTHS = [240, 800, 1400];

// Cloudinary builds a resized copy the first time it is requested, which makes
// the first visitor wait. Requesting each size right after upload avoids that.
export async function warmImage(url: string): Promise<void> {
  await Promise.allSettled(
    STOREFRONT_WIDTHS.map(async w => {
      const res = await fetch(cdn(url, w), { headers: { Accept: 'image/avif,image/webp,image/*' } });
      await res.arrayBuffer();
    })
  );
}
