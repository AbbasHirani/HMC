import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminSession } from '@/lib/adminAuth';
import { getAllProductSlugs, getBrands, getCategories } from '@/lib/queries';
import { getIndexNowConfig, submitIndexNow } from '@/lib/indexnow';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  if (!(await hasValidAdminSession(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const cfg = getIndexNowConfig();
  return NextResponse.json({
    host: cfg.host,
    keyLocation: cfg.keyLocation,
    keyPreview: `${cfg.key.slice(0, 6)}…${cfg.key.slice(-4)}`,
  });
}

export async function POST(req: NextRequest) {
  if (!(await hasValidAdminSession(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let customUrls: string[] | undefined;
  try {
    const body = await req.json();
    if (Array.isArray(body?.urls)) {
      customUrls = body.urls.filter((u: unknown): u is string => typeof u === 'string');
    }
  } catch {
    // Empty body = submit all sitemap URLs
  }

  let paths: string[];
  if (customUrls && customUrls.length > 0) {
    paths = customUrls;
  } else {
    const [slugs, brands, categories] = await Promise.all([
      getAllProductSlugs().catch(() => [] as string[]),
      getBrands().catch(() => []),
      getCategories().catch(() => []),
    ]);

    paths = [
      '/',
      '/catalogue',
      '/services',
      '/ta',
      '/ta/services',
      '/brands',
      ...categories.map(c => `/catalogue/${c.slug}`),
      ...categories.flatMap(c => c.subs.map(s => `/catalogue/${c.slug}/${s.slug}`)),
      ...slugs.map(slug => `/product/${slug}`),
      ...brands.map(b => `/brand/${b.slug}`),
    ];
  }

  const reqOrigin = req.nextUrl.origin;
  const fallbackOrigin =
    !/localhost|127\.0\.0\.1/i.test(reqOrigin) ? reqOrigin : undefined;
  const siteOrigin = process.env.NEXT_PUBLIC_SITE_URL || fallbackOrigin;

  const result = await submitIndexNow(paths, { force: true, siteOrigin });
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
