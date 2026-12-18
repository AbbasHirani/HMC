'use client';
import { useState } from 'react';
import Link from 'next/link';
import ProdDeleteBtn from './ProdDeleteBtn';

export interface AdminProductRow {
  _id: string;
  name: string;
  slug: string;
  categoryName: string;
  subcategoryName: string;
  price: number | null;
  tag: string | null;
  featured: boolean;
  imageCount: number;
}

export default function ProductsTableClient({ products }: { products: AdminProductRow[] }) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const categories = [...new Set(products.map(p => p.categoryName).filter(Boolean))].sort();

  const q = query.trim().toLowerCase();
  const filtered = products.filter(p => {
    if (categoryFilter && p.categoryName !== categoryFilter) return false;
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      (p.categoryName ?? '').toLowerCase().includes(q) ||
      (p.subcategoryName ?? '').toLowerCase().includes(q)
    );
  });

  if (products.length === 0) {
    return (
      <div className="adm-table-wrap">
        <div className="adm-empty">
          <p>No products yet. Add categories first, then add products.</p>
          <Link href="/admin/products/new" className="btn-adm btn-adm-orange">Add first product</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="adm-table-wrap cards-mobile">
      <div className="adm-filter-row">
        <input
          type="search"
          className="adm-filter-search"
          placeholder="Search products by name, slug or category…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        {categories.length > 1 && (
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
          >
            <option value="">All categories ({products.length})</option>
            {categories.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}
        {(query || categoryFilter) && (
          <button
            type="button"
            className="btn-adm btn-adm-ghost btn-adm-sm"
            onClick={() => { setQuery(''); setCategoryFilter(''); }}
          >
            Clear
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="adm-empty">
          <p>No products match &ldquo;{query || categoryFilter}&rdquo;.</p>
        </div>
      ) : (
        <table className="adm-table adm-table-cards">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Subcategory</th>
              <th>Price</th>
              <th>Tag</th>
              <th>Featured</th>
              <th>Images</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(p => (
              <tr key={p._id}>
                <td className="cell-primary">
                  <div><b>{p.name}</b></div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2, wordBreak: 'break-all' }}>{p.slug}</div>
                </td>
                <td data-label="Category">{p.categoryName || '—'}</td>
                <td data-label="Subcategory">{p.subcategoryName || '—'}</td>
                <td data-label="Price">
                  {p.price ? <b>₹{p.price.toLocaleString('en-IN')}</b> : <span className="badge badge-gray">On request</span>}
                </td>
                <td data-label="Tag">{p.tag ? <span className="badge badge-orange">{p.tag}</span> : '—'}</td>
                <td data-label="Featured">{p.featured ? <span className="badge badge-green">Yes</span> : '—'}</td>
                <td data-label="Images"><span className="badge badge-blue">{p.imageCount}</span></td>
                <td className="cell-actions">
                  <div className="actions">
                    <Link href={`/admin/products/${p._id}/edit`} className="btn-adm btn-adm-ghost btn-adm-sm">Edit</Link>
                    <ProdDeleteBtn id={p._id} name={p.name} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
