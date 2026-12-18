'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

interface Enquiry {
  _id: string;
  productName: string | null;
  productSlug: string | null;
  name: string | null;
  phone: string | null;
  email: string | null;
  message: string | null;
  source: string;
  status: string;
  createdAt: string;
}

const STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  new:       { bg: '#fef3c7', fg: '#92400e' },
  contacted: { bg: '#dbeafe', fg: '#1e40af' },
  closed:    { bg: '#e5e7eb', fg: '#4b5563' },
};

function fmtDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ' ' +
         d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export default function EnquiryRow({ enquiry: e }: { enquiry: Enquiry }) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function setStatus(status: string) {
    setBusy(true);
    await fetch(`/api/enquiries/${e._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    setBusy(false);
    router.refresh();
  }

  async function del() {
    if (!confirm('Delete this enquiry?')) return;
    setBusy(true);
    await fetch(`/api/enquiries/${e._id}`, { method: 'DELETE' });
    router.refresh();
  }

  const ss = STATUS_STYLES[e.status] ?? STATUS_STYLES.new;

  return (
    <tr style={{ opacity: busy ? 0.5 : 1 }}>
      <td data-label="When" style={{ whiteSpace: 'nowrap', fontSize: 12.5, color: 'var(--slate)' }}>{fmtDate(e.createdAt)}</td>
      <td data-label="Via">
        <span style={{
          display: 'inline-block', padding: '3px 10px', borderRadius: 999,
          fontSize: 11.5, fontWeight: 800, letterSpacing: '.02em',
          background: e.source === 'chat' ? '#ede9fe' : '#e0f2fe',
          color: e.source === 'chat' ? '#6d28d9' : '#0369a1',
        }}>
          {e.source === 'chat' ? 'Hira' : 'Form'}
        </span>
      </td>
      <td data-label="Product">
        {e.productSlug
          ? <a href={`/product/${e.productSlug}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--navy)', fontWeight: 700, textDecoration: 'underline', textUnderlineOffset: 2 }}>{e.productName ?? e.productSlug}</a>
          : <b>{e.productName ?? '—'}</b>}
      </td>
      <td className="cell-primary"><b>{e.name ?? 'Customer'}</b></td>
      <td data-label="Contact" style={{ fontSize: 13 }}>
        <div>
          {e.phone && <a href={`tel:${e.phone}`} style={{ display: 'block', color: 'var(--navy)', fontWeight: 700 }}>{e.phone}</a>}
          {e.email && <a href={`mailto:${e.email}`} style={{ display: 'block', color: 'var(--slate)', wordBreak: 'break-all' }}>{e.email}</a>}
          {!e.phone && !e.email && '—'}
        </div>
      </td>
      <td data-label="Message" className="cell-stack" style={{ maxWidth: 280, fontSize: 13, color: 'var(--slate)' }}>
        <span style={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={e.message ?? ''}>
          {e.message ?? '—'}
        </span>
      </td>
      <td data-label="Status">
        <select
          value={e.status}
          disabled={busy}
          onChange={ev => setStatus(ev.target.value)}
          style={{
            padding: '7px 12px', borderRadius: 999, border: 'none',
            background: ss.bg, color: ss.fg, fontWeight: 700, fontSize: 13,
            cursor: 'pointer', appearance: 'auto', minHeight: 34,
          }}
        >
          <option value="new">New</option>
          <option value="contacted">Contacted</option>
          <option value="closed">Closed</option>
        </select>
      </td>
      <td className="cell-actions">
        <div className="actions">
          {e.phone && (
            <a href={`tel:${e.phone}`} className="btn-adm btn-adm-ghost btn-adm-sm">Call</a>
          )}
          <button className="btn-adm btn-adm-danger btn-adm-sm" onClick={del} disabled={busy}>Delete</button>
        </div>
      </td>
    </tr>
  );
}
