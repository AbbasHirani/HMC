import Link from 'next/link';
import { sql } from '@/lib/db';
import { getIndexNowConfig } from '@/lib/indexnow';
import MigrateBtn from './MigrateBtn';
import IndexNowBtn from './IndexNowBtn';

async function getStats() {
  try {
    const [cats, subs, prods, featured, newEnq] = await Promise.all([
      sql`SELECT COUNT(*) AS count FROM categories`,
      sql`SELECT COUNT(*) AS count FROM subcategories`,
      sql`SELECT COUNT(*) AS count FROM products`,
      sql`SELECT COUNT(*) AS count FROM products WHERE featured = true`,
      sql`SELECT COUNT(*) AS count FROM enquiries WHERE status = 'new' AND source IN ('quote', 'chat')`.catch(() => [{ count: 0 }]),
    ]);
    return {
      cats: Number(cats[0].count),
      subs: Number(subs[0].count),
      prods: Number(prods[0].count),
      featured: Number(featured[0].count),
      newEnq: Number(newEnq[0].count),
    };
  } catch {
    return { cats: 0, subs: 0, prods: 0, featured: 0, newEnq: 0 };
  }
}

export default async function AdminDashboard() {
  const stats = await getStats();
  const indexNow = getIndexNowConfig();

  return (
    <>
      <div className="adm-topbar"><h1>Dashboard</h1></div>
      <div className="adm-content">
        <div className="adm-ph">
          <div>
            <h2>Overview</h2>
            <p className="adm-ph-sub">Quick summary of your catalogue and incoming leads.</p>
          </div>
          <Link href="/admin/products/new" className="btn-adm btn-adm-orange">+ Add product</Link>
        </div>

        <div className="adm-stats">
          <Link href="/admin/products" className="adm-stat">
            <b>{stats.prods}</b>
            <span>Products ({stats.featured} featured)</span>
          </Link>
          <Link href="/admin/categories" className="adm-stat">
            <b>{stats.cats}</b>
            <span>Categories ({stats.subs} types)</span>
          </Link>
          <Link href="/admin/enquiries" className={`adm-stat${stats.newEnq > 0 ? ' accent' : ''}`}>
            <b>{stats.newEnq}</b>
            <span>New enquiries</span>
          </Link>
        </div>

        <div className="adm-quick-grid">
          <Link href="/admin/products/new" className="btn-adm btn-adm-orange" style={{ padding: '14px' }}>
            + Add product
          </Link>
          <Link href="/admin/categories/new" className="btn-adm btn-adm-primary" style={{ padding: '14px' }}>
            + Add category
          </Link>
          <Link href="/admin/brands/new" className="btn-adm btn-adm-ghost" style={{ padding: '13px' }}>
            + Add brand
          </Link>
          <Link href="/admin/repair-jobs/new" className="btn-adm btn-adm-ghost" style={{ padding: '13px' }}>
            + Add repair job
          </Link>
        </div>

        <MigrateBtn />

        <IndexNowBtn keyLocation={indexNow.keyLocation} keyFilePath={`/${indexNow.key}.txt`} />

        {stats.prods === 0 && (
          <div style={{ marginTop: 24, padding: 20, background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, maxWidth: 640 }}>
            <b style={{ color: '#92400e' }}>No products yet</b>
            <p style={{ color: '#78350f', margin: '6px 0 0', fontSize: 13.5, lineHeight: 1.5 }}>
              Start by adding categories and subcategories, then add your products.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
