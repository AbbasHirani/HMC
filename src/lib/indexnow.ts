import { after } from 'next/server';

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/IndexNow';
export const DEFAULT_INDEXNOW_KEY = '6a382e41db2548b58ff26dc82c9bc177';
const MAX_URLS_PER_BATCH = 10_000;

export interface IndexNowConfig {
  site: string;
  host: string;
  key: string;
  keyLocation: string;
}

export interface IndexNowResult {
  ok: boolean;
  status?: number;
  skipped?: boolean;
  submitted: number;
  host: string;
  keyLocation: string;
  error?: string;
}

export function getIndexNowConfig(siteOverride?: string): IndexNowConfig {
  const rawSite = (siteOverride || process.env.NEXT_PUBLIC_SITE_URL || 'https://hiranimarketingcombines.in').trim();
  const normalized = /^https?:\/\//i.test(rawSite) ? rawSite : `https://${rawSite}`;
  const site = normalized.replace(/\/+$/, '');
  const parsed = new URL(site);
  const key = (process.env.INDEXNOW_KEY || DEFAULT_INDEXNOW_KEY).trim();

  return {
    site: parsed.origin,
    host: parsed.host,
    key,
    keyLocation: `${parsed.origin}/${key}.txt`,
  };
}

/**
 * Normalizes site-relative paths (`/product/foo`) and same-host URLs into a
 * deduplicated list of full HTTPS URLs belonging strictly to `config.host`.
 */
export function buildIndexNowUrlList(pathsOrUrls: string[], config: IndexNowConfig): string[] {
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of pathsOrUrls) {
    const item = raw?.trim();
    if (!item) continue;

    let fullUrl: string;
    if (item.startsWith('/')) {
      fullUrl = `${config.site}${item}`;
    } else {
      try {
        const u = new URL(item);
        if (u.host !== config.host) continue;
        fullUrl = u.toString();
      } catch {
        continue;
      }
    }

    if (!seen.has(fullUrl)) {
      seen.add(fullUrl);
      out.push(fullUrl);
    }
  }

  return out;
}

/**
 * Submits changed URLs to IndexNow in batches of up to 10,000 URLs.
 * Never throws; returns structured status for diagnostics or manual admin sync.
 */
export async function submitIndexNow(
  pathsOrUrls: string[],
  options: { force?: boolean; siteOrigin?: string } = {}
): Promise<IndexNowResult> {
  const config = getIndexNowConfig(options.siteOrigin);
  const urlList = buildIndexNowUrlList(pathsOrUrls, config);

  if (urlList.length === 0) {
    return {
      ok: true,
      skipped: true,
      submitted: 0,
      host: config.host,
      keyLocation: config.keyLocation,
    };
  }

  const isLocalHost = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(config.host);
  const allowAuto =
    options.force ||
    (process.env.NODE_ENV === 'production' && !isLocalHost) ||
    (process.env.INDEXNOW_ENABLE_DEV === '1' && !isLocalHost);

  if (!allowAuto) {
    return {
      ok: true,
      skipped: true,
      submitted: 0,
      host: config.host,
      keyLocation: config.keyLocation,
    };
  }

  if (isLocalHost) {
    return {
      ok: false,
      status: 422,
      submitted: 0,
      host: config.host,
      keyLocation: config.keyLocation,
      error: 'Cannot submit localhost URLs to IndexNow. Set NEXT_PUBLIC_SITE_URL to your live domain.',
    };
  }

  let submitted = 0;
  let lastStatus = 200;

  for (let i = 0; i < urlList.length; i += MAX_URLS_PER_BATCH) {
    const batch = urlList.slice(i, i + MAX_URLS_PER_BATCH);
    try {
      const res = await fetch(INDEXNOW_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          host: config.host,
          key: config.key,
          keyLocation: config.keyLocation,
          urlList: batch,
        }),
        signal: AbortSignal.timeout(8000),
      });
      lastStatus = res.status;
      if (!res.ok) {
        const bodyText = await res.text().catch(() => '');
        return {
          ok: false,
          status: res.status,
          submitted,
          host: config.host,
          keyLocation: config.keyLocation,
          error: bodyText || `IndexNow returned HTTP ${res.status}`,
        };
      }
      submitted += batch.length;
    } catch (err) {
      return {
        ok: false,
        submitted,
        host: config.host,
        keyLocation: config.keyLocation,
        error: err instanceof Error ? err.message : 'Network error reaching IndexNow',
      };
    }
  }

  return {
    ok: true,
    status: lastStatus,
    submitted,
    host: config.host,
    keyLocation: config.keyLocation,
  };
}

/**
 * Schedules a non-blocking IndexNow ping via Next.js `after()` so mutation API
 * responses return immediately while serverless workers still finish the call.
 */
export function scheduleIndexNow(pathsOrUrls: string[]): void {
  const unique = pathsOrUrls.filter(Boolean);
  if (unique.length === 0) return;

  try {
    after(async () => {
      const res = await submitIndexNow(unique);
      if (!res.ok && !res.skipped) {
        console.warn('IndexNow submission failed:', res.status, res.error);
      }
    });
  } catch {
    // Fallback if called outside a Next.js request lifecycle
    void submitIndexNow(unique);
  }
}
