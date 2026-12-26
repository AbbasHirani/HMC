'use client';
import { useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const ICONS = ['drop', 'filter', 'wave', 'spray', 'gauge', 'wrench', 'shield', 'truck', 'check', 'phone'];

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

interface Sub { _id?: string; name: string; slug: string; order: number; isNew?: boolean; blurb?: string; imageUrl?: string; imagePublicId?: string; imageFile?: File; previewUrl?: string; seo?: { title?: string; description?: string; keywords?: string }; }
interface Props {
  mode: 'new' | 'edit';
  id?: string;
  initial?: {
    name: string; slug: string; icon: string; teaser: string; footText: string; order: number;
    imageUrl?: string; imagePublicId?: string;
    seo?: { title?: string; description?: string; keywords?: string };
  };
  initialSubs?: Sub[];
}

export default function CategoryForm({ mode, id, initial, initialSubs = [] }: Props) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? 'drop');
  const [teaser, setTeaser] = useState(initial?.teaser ?? '');
  const [footText, setFootText] = useState(initial?.footText ?? '');
  const [order, setOrder] = useState(initial?.order ?? 0);
  const [seoTitle, setSeoTitle] = useState(initial?.seo?.title ?? '');
  const [seoDescription, setSeoDescription] = useState(initial?.seo?.description ?? '');
  const [seoKeywords, setSeoKeywords] = useState(initial?.seo?.keywords ?? '');
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '');
  const [imagePublicId, setImagePublicId] = useState(initial?.imagePublicId ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);

  const [subs, setSubs] = useState<Sub[]>(initialSubs);
  const [deletedSubIds, setDeletedSubIds] = useState<string[]>([]);
  const [newSubName, setNewSubName] = useState('');
  const [newSubBlurb, setNewSubBlurb] = useState('');
  const [editSubId, setEditSubId] = useState<string | null>(null);
  const [editSubName, setEditSubName] = useState('');
  const [editSubBlurb, setEditSubBlurb] = useState('');
  const [editSubSeoTitle, setEditSubSeoTitle] = useState('');
  const [editSubSeoDescription, setEditSubSeoDescription] = useState('');

  // Set once a new category is created, so retrying a failed save updates it
  // instead of creating it twice.
  const [savedId, setSavedId] = useState(id);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [subAiBusy, setSubAiBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function onNameChange(v: string) {
    setName(v);
    if (mode === 'new') setSlug(slugify(v));
  }

  function handleFileSelect(file: File) {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  }

  function removeImage() {
    setImageUrl('');
    setImagePublicId('');
    if (imagePreviewUrl) { URL.revokeObjectURL(imagePreviewUrl); setImagePreviewUrl(null); }
    setImageFile(null);
  }

  function addSub() {
    if (!newSubName.trim()) return;
    setSubs(prev => [...prev, { name: newSubName.trim(), slug: slugify(newSubName), blurb: newSubBlurb.trim(), order: prev.length, isNew: true }]);
    setNewSubName('');
    setNewSubBlurb('');
  }

  function removeSub(idx: number) {
    const target = subs[idx];
    if (target?._id && !target.isNew) {
      setDeletedSubIds(prev => [...prev, target._id!]);
    }
    setSubs(prev => prev.filter((_, i) => i !== idx));
  }

  // The photo is kept on the row at once and uploaded when the category is saved.
  function setSubPhoto(idx: number, file: File | null) {
    setSubs(prev => prev.map((s, i) => {
      if (i !== idx) return s;
      if (s.previewUrl) URL.revokeObjectURL(s.previewUrl);
      return file
        ? { ...s, imageFile: file, previewUrl: URL.createObjectURL(file) }
        : { ...s, imageFile: undefined, previewUrl: undefined, imageUrl: '', imagePublicId: '' };
    }));
  }

  function startEditSub(idx: number) {
    setEditSubId(String(idx));
    setEditSubName(subs[idx].name);
    setEditSubBlurb(subs[idx].blurb ?? '');
    setEditSubSeoTitle(subs[idx].seo?.title ?? '');
    setEditSubSeoDescription(subs[idx].seo?.description ?? '');
  }

  function saveEditSub(idx: number) {
    setSubs(prev => prev.map((s, i) => i === idx ? {
      ...s,
      name: editSubName,
      // Only a real rename moves the URL; editing SEO or the blurb leaves it.
      slug: editSubName === s.name ? s.slug : slugify(editSubName),
      blurb: editSubBlurb,
      // Keep the SEO fields this form has no input for, such as keywords.
      seo: { ...s.seo, title: editSubSeoTitle, description: editSubSeoDescription },
    } : s));
    setEditSubId(null);
  }

  async function generateSeoWithAi() {
    if (!name.trim()) { setAiError('Fill in the category name first.'); return; }
    setAiBusy(true); setAiError('');
    try {
      const res = await fetch('/api/admin/category-seo-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          teaser,
          subs: subs.map(s => s.name),
        }),
      });
      const raw = await res.text();
      let data: { error?: string; title?: string; description?: string; keywords?: string; teaser?: string; footText?: string } = {};
      try { data = JSON.parse(raw); } catch { /* non-JSON error body */ }
      if (!res.ok) { setAiError(data.error ?? `AI generation failed (HTTP ${res.status}).`); return; }
      setSeoTitle(data.title ?? '');
      setSeoDescription(data.description ?? '');
      setSeoKeywords(data.keywords ?? '');
      if (data.teaser) setTeaser(data.teaser);
      if (data.footText) setFootText(data.footText);
    } catch {
      setAiError('Network error — could not reach the server.');
    } finally {
      setAiBusy(false);
    }
  }

  async function generateSubSeoWithAi() {
    if (!editSubName.trim()) return;
    setSubAiBusy(true);
    try {
      const res = await fetch('/api/admin/category-seo-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editSubName,
          teaser: editSubBlurb,
          subs: [],
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setEditSubSeoTitle(data.title ?? '');
        setEditSubSeoDescription(data.description ?? '');
        if (data.teaser) setEditSubBlurb(data.teaser);
      }
    } catch {
      // Silently fail for subcategories or show a toast if we had one
    } finally {
      setSubAiBusy(false);
    }
  }

  async function save() {
    if (!name || !slug) { setError('Name and slug are required.'); return; }
    setSaving(true); setError('');

    let finalImageUrl = imageUrl;
    let finalImagePublicId = imagePublicId;

    if (imageFile) {
      const fd = new FormData();
      fd.append('file', imageFile);
      fd.append('folder', 'categories');
      fd.append('publicId', slugify(slug || name || 'category') + '-' + Date.now());
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (!res.ok) { setError('Image upload failed.'); setSaving(false); return; }
      const data = await res.json();
      if (data.url) {
        finalImageUrl = data.url;
        finalImagePublicId = data.publicId;
        // Don't upload it again if a later step fails and the save is retried.
        setImageUrl(data.url);
        setImagePublicId(data.publicId);
        setImageFile(null);
      }
    }

    const body = { name, slug, icon, teaser, footText, order: Number(order), imageUrl: finalImageUrl, imagePublicId: finalImagePublicId, seo: { title: seoTitle, description: seoDescription, keywords: seoKeywords } };

    let catId = savedId;
    if (!catId) {
      const res = await fetch('/api/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? 'Save failed'); setSaving(false); return; }
      catId = data._id as string;
      setSavedId(catId);
    } else {
      const res = await fetch(`/api/categories/${catId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? 'Save failed');
        setSaving(false);
        return;
      }
    }

    const failures: string[] = [];

    // Delete subcategories removed in the editor
    const notDeleted: string[] = [];
    for (const subId of deletedSubIds) {
      const res = await fetch(`/api/subcategories/${subId}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 404) notDeleted.push(subId);
    }
    setDeletedSubIds(notDeleted);
    if (notDeleted.length) failures.push('some removed subcategories could not be deleted');

    // Sync remaining & new subcategories
    const synced = [...subs];
    for (const [i, sub] of subs.entries()) {
      let { imageUrl: subImageUrl = '', imagePublicId: subImagePublicId = '' } = sub;
      if (sub.imageFile) {
        const fd = new FormData();
        fd.append('file', sub.imageFile);
        fd.append('folder', 'subcategories');
        fd.append('publicId', `${sub.slug}-${Date.now()}`);
        const up = await fetch('/api/upload', { method: 'POST', body: fd });
        const uploaded = await up.json().catch(() => ({}));
        if (!up.ok || !uploaded.url) { failures.push(`"${sub.name}": photo upload failed`); continue; }
        subImageUrl = uploaded.url;
        subImagePublicId = uploaded.publicId;
        // Don't upload it again if the save is retried.
        synced[i] = { ...sub, imageUrl: subImageUrl, imagePublicId: subImagePublicId, imageFile: undefined };
      }
      const subBody = { categoryId: catId, categorySlug: slug, slug: sub.slug, name: sub.name, order: sub.order, blurb: sub.blurb, seo: sub.seo, imageUrl: subImageUrl, imagePublicId: subImagePublicId };
      const isNew = sub.isNew || !sub._id;
      const res = await fetch(isNew ? '/api/subcategories' : `/api/subcategories/${sub._id}`, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(subBody),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) failures.push(`"${sub.name}": ${data.error ?? `save failed (${res.status})`}`);
      else if (isNew) synced[i] = { ...synced[i], _id: data._id, isNew: false };
    }
    setSubs(synced);

    if (failures.length) {
      setError(`The category was saved, but ${failures.join('; ')}.`);
      setSaving(false);
      return;
    }

    router.push('/admin/categories');
    router.refresh();
  }

  return (
    <div className="adm-form">
      {error && <div className="adm-err" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Basic info */}
      <div className="adm-form-section">
        <h3>Basic info</h3>
        <div className="form-row">
          <div className="form-field">
            <label>Name</label>
            <input value={name} onChange={e => onNameChange(e.target.value)} placeholder="Water Pumps" />
          </div>
          <div className="form-field">
            <label>Slug</label>
            <input value={slug} onChange={e => setSlug(slugify(e.target.value))} placeholder="water-pumps" />
            <span className="hint">Auto-generated from name. URL: /catalogue/{slug || 'slug'}</span>
          </div>
        </div>
        <div className="form-row">
          <div className="form-field">
            <label>Icon</label>
            <select value={icon} onChange={e => setIcon(e.target.value)}>
              {ICONS.map(i => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label>Order <span className="opt">(for sorting)</span></label>
            <input type="number" value={order} onChange={e => setOrder(Number(e.target.value))} min={0} />
          </div>
        </div>
        <div className="form-row single">
          <div className="form-field">
            <label>Teaser <span className="opt">(short descriptive sentence for category card)</span></label>
            <textarea value={teaser} onChange={e => setTeaser(e.target.value)} placeholder="Explore our range of high-performance pumps suitable for industrial and residential applications." className="adm-input" style={{ minHeight: 60, padding: '7px 12px', resize: 'vertical' }} />
          </div>
        </div>
        <div className="form-row single">
          <div className="form-field">
            <label>Foot text <span className="opt">(appears at bottom of category card, e.g. &ldquo;12 types&rdquo;)</span></label>
            <input value={footText} onChange={e => setFootText(e.target.value)} placeholder="12 types" />
          </div>
        </div>
      </div>

      {/* Category SEO */}
      <div className="adm-form-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>SEO Settings <span style={{ fontWeight: 400, fontSize: 11, color: '#9ca3af', textTransform: 'none' }}>(optional)</span></h3>
          <button
            type="button"
            onClick={generateSeoWithAi}
            disabled={aiBusy}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '6px 12px', borderRadius: 6,
              background: aiBusy ? '#e5e7eb' : 'linear-gradient(135deg, #1E1D5C, #4338ca)',
              color: aiBusy ? '#9ca3af' : '#fff', border: 'none', cursor: aiBusy ? 'wait' : 'pointer',
              fontSize: 12, fontWeight: 600, transition: 'opacity .15s',
            }}
          >
            <span style={{ fontSize: 14 }}>✨</span>
            {aiBusy ? 'Generating…' : 'Auto-fill SEO & Copy'}
          </button>
        </div>
        {aiError && <div className="adm-err" style={{ marginBottom: 12 }}>{aiError}</div>}
        <div className="form-row single">
          <div className="form-field">
            <label>Custom Meta Title</label>
            <input value={seoTitle} onChange={e => setSeoTitle(e.target.value)} placeholder="e.g. Best Water Pumps in Chennai | Hirani Marketing" />
          </div>
        </div>
        <div className="form-row single">
          <div className="form-field">
            <label>Custom Meta Description</label>
            <textarea value={seoDescription} onChange={e => setSeoDescription(e.target.value)} placeholder="Write a compelling meta description under 160 characters..." style={{ minHeight: 60, padding: '7px 12px', resize: 'vertical' }} className="adm-input" />
          </div>
        </div>
        <div className="form-row single">
          <div className="form-field">
            <label>Meta Keywords</label>
            <input value={seoKeywords} onChange={e => setSeoKeywords(e.target.value)} placeholder="e.g. water pumps, ro systems, chennai (comma separated)" />
          </div>
        </div>
      </div>

      {/* Category image */}
      <div className="adm-form-section">
        <h3>Category image <span style={{ fontWeight: 400, fontSize: 11, color: '#9ca3af', textTransform: 'none' }}>(optional — used on category card)</span></h3>
        {imageUrl || imagePreviewUrl ? (
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <img src={(imagePreviewUrl || imageUrl)!} alt="Category" style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 8, border: '1px solid #e5e7eb' }} />
            <button className="btn-adm btn-adm-danger btn-adm-sm" onClick={removeImage} type="button">Remove</button>
          </div>
        ) : (
          <>
            <div
              className="img-upload-zone"
              onClick={() => fileRef.current?.click()}
            >
              <div style={{ fontSize: 28 }}>🖼</div>
              <p>Click to select category image</p>
              <p style={{ fontSize: 11, color: '#9ca3af' }}>Image will be uploaded on save.</p>
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={e => e.target.files?.[0] && handleFileSelect(e.target.files[0])} />
          </>
        )}
      </div>

      {/* Subcategories */}
      <div className="adm-form-section">
        <h3>Subcategories</h3>
        {subs.length > 0 && (
          <div className="sub-list">
            {subs.map((sub, i) => (
              <div className="sub-item" key={i}>
                {editSubId === String(i) ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 0, width: '100%' }}>
                    <div className="adm-inline-row">
                      <input
                        value={editSubName}
                        onChange={e => setEditSubName(e.target.value)}
                        className="adm-input"
                        autoFocus
                      />
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn-adm btn-adm-primary btn-adm-sm" type="button" onClick={() => saveEditSub(i)} style={{ flex: 1 }}>Save</button>
                        <button className="btn-adm btn-adm-ghost btn-adm-sm" type="button" onClick={() => setEditSubId(null)} style={{ flex: 1 }}>Cancel</button>
                      </div>
                    </div>
                    <textarea
                      value={editSubBlurb}
                      onChange={e => setEditSubBlurb(e.target.value)}
                      className="adm-input"
                      placeholder="Optional blurb/description for this subcategory..."
                      style={{ minHeight: 64, resize: 'vertical' }}
                    />
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', fontSize: 12 }}>
                      {(sub.previewUrl || sub.imageUrl) && (
                        <img src={sub.previewUrl || sub.imageUrl} alt="" style={{ width: 80, height: 60, objectFit: 'contain', borderRadius: 8, border: '1px solid #e5e7eb' }} />
                      )}
                      <label>
                        Card photo (optional){' '}
                        <input type="file" accept="image/*" onChange={e => { const file = e.target.files?.[0]; if (file) setSubPhoto(i, file); e.target.value = ''; }} />
                      </label>
                      {(sub.previewUrl || sub.imageUrl) && (
                        <button className="btn-adm btn-adm-danger btn-adm-sm" type="button" onClick={() => setSubPhoto(i, null)}>Remove photo</button>
                      )}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <input
                        value={editSubSeoTitle}
                        onChange={e => setEditSubSeoTitle(e.target.value)}
                        className="adm-input"
                        placeholder="Custom Meta Title..."
                      />
                      <input
                        value={editSubSeoDescription}
                        onChange={e => setEditSubSeoDescription(e.target.value)}
                        className="adm-input"
                        placeholder="Custom Meta Description..."
                      />
                      <div>
                        <button
                          type="button"
                          onClick={generateSubSeoWithAi}
                          disabled={subAiBusy}
                          className="btn-adm btn-adm-ghost btn-adm-sm"
                        >
                          <span>✨</span>
                          {subAiBusy ? 'Generating…' : 'Auto-fill SEO & Desc'}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 4, minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className="sub-item-name">{sub.name}</span>
                        <span className="sub-item-slug">{sub.slug}</span>
                      </div>
                      {sub.blurb && (
                        <span style={{ fontSize: 12, color: 'var(--slate)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {sub.blurb}
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button className="btn-adm btn-adm-ghost btn-adm-sm" type="button" onClick={() => startEditSub(i)}>Edit</button>
                      <button className="btn-adm btn-adm-danger btn-adm-sm" type="button" onClick={() => removeSub(i)} aria-label={`Remove ${sub.name}`}>×</button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="adm-inline-row">
            <input
              value={newSubName}
              onChange={e => setNewSubName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addSub())}
              placeholder="New subcategory name…"
              className="adm-input"
            />
            <button className="btn-adm btn-adm-ghost" type="button" onClick={addSub}>+ Add</button>
          </div>
          <textarea
            value={newSubBlurb}
            onChange={e => setNewSubBlurb(e.target.value)}
            placeholder="Optional blurb/description for the new subcategory..."
            className="adm-input"
            style={{ minHeight: 64, resize: 'vertical' }}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="adm-form-actions">
        <button className="btn-adm btn-adm-primary" onClick={save} disabled={saving} type="button">
          {saving ? 'Saving and uploading…' : mode === 'new' ? 'Create category' : 'Save changes'}
        </button>
        <Link href="/admin/categories" className="btn-adm btn-adm-ghost">Cancel</Link>
      </div>
    </div>
  );
}
