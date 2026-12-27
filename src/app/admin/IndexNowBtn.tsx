'use client';
import { useState } from 'react';

interface Props {
  keyLocation: string;
  keyFilePath: string;
}

interface SyncResult {
  ok: boolean;
  status?: number;
  submitted?: number;
  host?: string;
  error?: string;
}

export default function IndexNowBtn({ keyLocation, keyFilePath }: Props) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);

  async function submitAll() {
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch('/api/admin/indexnow', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      setResult({
        ok: Boolean(data.ok),
        status: data.status ?? res.status,
        submitted: data.submitted ?? 0,
        host: data.host,
        error: data.error,
      });
    } catch {
      setResult({ ok: false, error: 'Network error reaching admin API.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="adm-card" style={{ marginTop: 16, maxWidth: 640 }}>
      <b style={{ fontSize: 14, color: 'var(--navy)' }}>Search Indexing (IndexNow · Bing / Yandex)</b>
      <p style={{ margin: '4px 0 12px', fontSize: 13, color: 'var(--slate)', lineHeight: 1.5 }}>
        New and updated products, categories, brands, and repair jobs ping IndexNow automatically in production.
        Verification key hosted at{' '}
        <a
          href={keyFilePath}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--navy)', fontWeight: 600, wordBreak: 'break-all' }}
        >
          {keyLocation}
        </a>.
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn-adm btn-adm-ghost btn-adm-sm" type="button" onClick={submitAll} disabled={busy}>
          {busy ? 'Submitting URLs…' : 'Submit all URLs to IndexNow'}
        </button>
        {result && result.ok && (
          <span style={{ color: '#16a34a', fontSize: 13, fontWeight: 700 }}>
            ✓ Submitted {result.submitted} URLs to {result.host} (HTTP {result.status ?? 200})
          </span>
        )}
        {result && !result.ok && (
          <span style={{ color: '#dc2626', fontSize: 13, fontWeight: 600 }}>
            ✗ {result.error || `Failed (HTTP ${result.status ?? '?'})`}
          </span>
        )}
      </div>
    </div>
  );
}
