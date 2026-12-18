'use client';
import { useState } from 'react';

export default function MigrateBtn() {
  const [status, setStatus] = useState<'idle' | 'running' | 'ok' | 'err'>('idle');

  async function run() {
    if (!confirm('Run DB migration? Safe to run multiple times.')) return;
    setStatus('running');
    try {
      const res = await fetch('/api/admin/migrate', { method: 'POST' });
      setStatus(res.ok ? 'ok' : 'err');
    } catch {
      setStatus('err');
    }
  }

  return (
    <div className="adm-card" style={{ marginTop: 24, maxWidth: 640 }}>
      <b style={{ fontSize: 14, color: 'var(--navy)' }}>Database Migration</b>
      <p style={{ margin: '4px 0 14px', fontSize: 13, color: 'var(--slate)', lineHeight: 1.5 }}>
        Run this after pulling new code that adds DB tables or columns. Safe to re-run.
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <button className="btn-adm btn-adm-ghost btn-adm-sm" onClick={run} disabled={status === 'running'}>
          {status === 'running' ? 'Running…' : 'Run migration'}
        </button>
        {status === 'ok' && <span style={{ color: '#16a34a', fontSize: 13, fontWeight: 700 }}>✓ Done</span>}
        {status === 'err' && <span style={{ color: '#dc2626', fontSize: 13, fontWeight: 700 }}>✗ Failed — check console</span>}
      </div>
    </div>
  );
}
