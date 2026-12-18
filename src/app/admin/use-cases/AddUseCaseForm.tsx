'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export default function AddUseCaseForm() {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  async function add() {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true); setError('');
    const res = await fetch('/api/use-cases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trimmed, slug: slugify(trimmed) }),
    });
    setSaving(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j.error ?? 'Already exists or failed');
      return;
    }
    setName('');
    router.refresh();
  }

  return (
    <div>
      {error && <div className="adm-err" style={{ marginBottom: 10 }}>{error}</div>}
      <div className="adm-inline-row">
        <input
          className="adm-input"
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && add()}
          placeholder="e.g. Home Use, Agriculture, Car Washing…"
        />
        <button
          type="button"
          className="btn-adm btn-adm-primary"
          onClick={add}
          disabled={saving || !name.trim()}
        >
          {saving ? 'Adding…' : '+ Add'}
        </button>
      </div>
      <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted)' }}>
        Press Enter or tap Add. Slug is auto-generated.
      </p>
    </div>
  );
}
