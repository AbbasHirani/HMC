'use client';
import { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { compressImageFile } from '@/lib/imageCompress';

const TAGS = ['Pump Repair', 'Filter Service', 'Motor Rewind', 'Compressor', 'Hydraulic', 'Reconditioning', 'Other'];

interface Props {
  mode: 'new' | 'edit';
  id?: string;
  initial?: {
    title: string;
    description: string;
    tag: string;
    order: number;
    imageUrl?: string;
    imagePublicId?: string;
    beforeImageUrl?: string;
    beforeImagePublicId?: string;
  };
}

export default function RepairJobForm({ mode, id, initial }: Props) {
  const router = useRouter();
  const beforeFileRef = useRef<HTMLInputElement>(null);
  const afterFileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [tag, setTag] = useState(initial?.tag ?? '');
  const [order, setOrder] = useState(initial?.order ?? 0);

  // Before photo
  const [beforeUrl, setBeforeUrl] = useState(initial?.beforeImageUrl ?? '');
  const [beforePublicId, setBeforePublicId] = useState(initial?.beforeImagePublicId ?? '');
  const [beforeFile, setBeforeFile] = useState<File | null>(null);
  const [beforePreview, setBeforePreview] = useState<string | null>(null);

  // After (completed) photo
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [imagePublicId, setImagePublicId] = useState(initial?.imagePublicId ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function handleBeforeFile(file: File) {
    if (beforePreview) URL.revokeObjectURL(beforePreview);
    setBeforeFile(file);
    setBeforePreview(URL.createObjectURL(file));
  }

  function removeBefore() {
    setBeforeUrl('');
    setBeforePublicId('');
    if (beforePreview) { URL.revokeObjectURL(beforePreview); setBeforePreview(null); }
    setBeforeFile(null);
  }

  function handleAfterFile(file: File) {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  function removeAfter() {
    setImageUrl('');
    setImagePublicId('');
    if (imagePreview) { URL.revokeObjectURL(imagePreview); setImagePreview(null); }
    setImageFile(null);
  }

  async function uploadPhoto(file: File, prefix: string): Promise<{ url: string; publicId: string }> {
    let toUpload = file;
    try {
      toUpload = await compressImageFile(file, { maxWidth: 1600, maxHeight: 1600, quality: 0.85, convertToWebp: true });
    } catch {
      // Fall back to original file if canvas compression is unavailable.
    }
    const fd = new FormData();
    fd.append('file', toUpload);
    fd.append('folder', 'repair-jobs');
    fd.append('publicId', `${prefix}-${Date.now()}`);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      throw new Error(data.error ?? 'Photo upload failed.');
    }
    return { url: data.url, publicId: data.publicId };
  }

  async function save() {
    if (!title.trim()) { setError('Title is required.'); return; }
    setSaving(true); setError('');

    let finalBeforeUrl = beforeUrl;
    let finalBeforePublicId = beforePublicId;
    let finalImageUrl = imageUrl;
    let finalImagePublicId = imagePublicId;

    try {
      if (beforeFile) {
        const uploaded = await uploadPhoto(beforeFile, 'repair-before');
        finalBeforeUrl = uploaded.url;
        finalBeforePublicId = uploaded.publicId;
      }
      if (imageFile) {
        const uploaded = await uploadPhoto(imageFile, 'repair-after');
        finalImageUrl = uploaded.url;
        finalImagePublicId = uploaded.publicId;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
      setSaving(false);
      return;
    }

    const body = {
      title: title.trim(),
      description,
      tag,
      order: Number(order),
      beforeImageUrl: finalBeforeUrl,
      beforeImagePublicId: finalBeforePublicId,
      imageUrl: finalImageUrl,
      imagePublicId: finalImagePublicId,
    };
    const url = mode === 'new' ? '/api/repair-jobs' : `/api/repair-jobs/${id}`;
    const method = mode === 'new' ? 'POST' : 'PUT';
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    setSaving(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? 'Save failed. Try again.');
      return;
    }
    router.push('/admin/repair-jobs');
    router.refresh();
  }

  const beforeSrc = beforePreview || beforeUrl;
  const afterSrc = imagePreview || imageUrl;

  return (
    <div className="adm-form">
      {error && <div className="adm-err" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="adm-form-section">
        <h3>Job details</h3>
        <div className="form-row">
          <div className="form-field">
            <label>Title</label>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="1HP Monoblock Pump — Full Reconditioning" />
          </div>
          <div className="form-field">
            <label>Tag / type</label>
            <select value={tag} onChange={e => setTag(e.target.value)}>
              <option value="">— none —</option>
              {TAGS.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <div className="form-row single">
          <div className="form-field">
            <label>Description <span className="opt">(optional — shown as a caption)</span></label>
            <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} placeholder="Stripped down, bearings replaced, motor rewound, pressure-tested." />
          </div>
        </div>
        <div className="form-row single">
          <div className="form-field" style={{ maxWidth: 180 }}>
            <label>Sort order</label>
            <input type="number" value={order} onChange={e => setOrder(Number(e.target.value))} min={0} />
          </div>
        </div>
      </div>

      <div className="adm-form-section">
        <h3>Before &amp; After Photos</h3>
        <p style={{ margin: '-8px 0 16px', fontSize: 13, color: 'var(--slate)', lineHeight: 1.5 }}>
          Upload both a <b>Before</b> and an <b>After</b> photo to display them side-by-side on the Services page.
        </p>

        <div className="form-row" style={{ marginBottom: 0 }}>
          {/* Before Repair Photo */}
          <div className="form-field">
            <label>Before repair <span className="opt">(optional)</span></label>
            {beforeSrc ? (
              <div className="adm-card" style={{ padding: 12 }}>
                <div style={{ width: '100%', height: 180, borderRadius: 8, background: '#fff', overflow: 'hidden', border: '1px solid var(--line)', marginBottom: 10, position: 'relative' }}>
                  <img src={beforeSrc} alt="Before repair preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  <span style={{ position: 'absolute', top: 8, left: 8, background: 'rgba(15,23,42,.85)', color: '#fff', fontSize: 10.5, fontWeight: 800, padding: '3px 8px', borderRadius: 999, letterSpacing: '.06em', textTransform: 'uppercase' }}>Before</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn-adm btn-adm-ghost btn-adm-sm" type="button" onClick={() => beforeFileRef.current?.click()}>Change</button>
                  <button className="btn-adm btn-adm-danger btn-adm-sm" type="button" onClick={removeBefore}>Remove</button>
                </div>
              </div>
            ) : (
              <div className="img-upload-zone" onClick={() => beforeFileRef.current?.click()}>
                <div style={{ fontSize: 26 }}>🛠️</div>
                <p>Upload &ldquo;Before&rdquo; photo</p>
                <p style={{ fontSize: 11.5, color: 'var(--muted)' }}>Shows condition brought in</p>
              </div>
            )}
            <input
              ref={beforeFileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={e => {
                if (e.target.files?.[0]) handleBeforeFile(e.target.files[0]);
                e.target.value = '';
              }}
            />
          </div>

          {/* After Repair Photo */}
          <div className="form-field">
            <label>After repair <span className="opt">(completed result)</span></label>
            {afterSrc ? (
              <div className="adm-card" style={{ padding: 12 }}>
                <div style={{ width: '100%', height: 180, borderRadius: 8, background: '#fff', overflow: 'hidden', border: '1px solid var(--line)', marginBottom: 10, position: 'relative' }}>
                  <img src={afterSrc} alt="After repair preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  <span style={{ position: 'absolute', top: 8, left: 8, background: 'var(--orange)', color: '#fff', fontSize: 10.5, fontWeight: 800, padding: '3px 8px', borderRadius: 999, letterSpacing: '.06em', textTransform: 'uppercase' }}>After</span>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn-adm btn-adm-ghost btn-adm-sm" type="button" onClick={() => afterFileRef.current?.click()}>Change</button>
                  <button className="btn-adm btn-adm-danger btn-adm-sm" type="button" onClick={removeAfter}>Remove</button>
                </div>
              </div>
            ) : (
              <div className="img-upload-zone" onClick={() => afterFileRef.current?.click()}>
                <div style={{ fontSize: 26 }}>✨</div>
                <p>Upload &ldquo;After&rdquo; photo</p>
                <p style={{ fontSize: 11.5, color: 'var(--muted)' }}>Shows finished, tested job</p>
              </div>
            )}
            <input
              ref={afterFileRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={e => {
                if (e.target.files?.[0]) handleAfterFile(e.target.files[0]);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </div>

      <div className="adm-form-actions">
        <button className="btn-adm btn-adm-primary" onClick={save} disabled={saving} type="button">
          {saving ? 'Saving…' : mode === 'new' ? 'Add job' : 'Save changes'}
        </button>
        <Link href="/admin/repair-jobs" className="btn-adm btn-adm-ghost">Cancel</Link>
      </div>
    </div>
  );
}
