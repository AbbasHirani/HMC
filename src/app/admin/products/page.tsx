import Link from 'next/link';
import { sql } from '@/lib/db';
import ProductsTableClient, { type AdminProductRow } from './ProductsTableClient';

async function getProducts(): Promise<AdminProductRow[]> {
  try {
    const rows = await sql`
      SELECT id, name, slug, category_name, subcategory_name, price, tag, featured, images
      FROM products ORDER BY created_at DESC
    `;
    return rows.map(p => ({
      _id: p.id as string,
      name: p.name as string,
      slug: p.slug as string,
      categoryName: (p.category_name as string | null) ?? '',
      subcategoryName: (p.subcategory_name as string | null) ?? '',
      // NUMERIC arrives as a string from the driver — see lib/queries.ts.
      price: p.price == null ? null : Number(p.price),
      tag: p.tag as string | null,
      featured: p.featured as boolean,
      imageCount: Array.isArray(p.images) ? p.images.length : 0,
    }));
  } catch { return []; }
}

export default async function ProductsPage() {
  const products = await getProducts();

  return (
    <>
      <div className="adm-topbar"><h1>Products</h1></div>
      <div className="adm-content">
        <div className="adm-ph">
          <h2>All products ({products.length})</h2>
          <Link href="/admin/products/new" className="btn-adm btn-adm-orange">+ Add product</Link>
        </div>

        <ProductsTableClient products={products} />
      </div>
    </>
  );
}
