import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { hasValidAdminSession } from '@/lib/adminAuth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!await hasValidAdminSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Core tables, needed on a brand-new database. Must match sql/neon_schema.sql.
  await sql`
    CREATE TABLE IF NOT EXISTS categories (
      id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug            TEXT UNIQUE NOT NULL,
      name            TEXT NOT NULL,
      icon            TEXT,
      teaser          TEXT,
      foot_text       TEXT,
      image_url       TEXT,
      image_public_id TEXT,
      sort_order      INT DEFAULT 999,
      created_at      TIMESTAMPTZ DEFAULT now(),
      updated_at      TIMESTAMPTZ DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS subcategories (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      category_id   UUID REFERENCES categories(id) ON DELETE CASCADE,
      category_slug TEXT,
      slug          TEXT NOT NULL,
      name          TEXT NOT NULL,
      blurb         TEXT,
      sort_order    INT DEFAULT 999,
      created_at    TIMESTAMPTZ DEFAULT now(),
      updated_at    TIMESTAMPTZ DEFAULT now(),
      UNIQUE (category_id, slug)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS products (
      id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug             TEXT UNIQUE NOT NULL,
      name             TEXT NOT NULL,
      description      TEXT,
      category_id      UUID REFERENCES categories(id) ON DELETE SET NULL,
      subcategory_id   UUID REFERENCES subcategories(id) ON DELETE SET NULL,
      category_slug    TEXT,
      subcategory_slug TEXT,
      category_name    TEXT,
      subcategory_name TEXT,
      price            NUMERIC,
      tag              TEXT,
      featured         BOOLEAN DEFAULT false,
      images           JSONB DEFAULT '[]'::jsonb,
      specs            JSONB DEFAULT '{}'::jsonb,
      created_at       TIMESTAMPTZ DEFAULT now(),
      updated_at       TIMESTAMPTZ DEFAULT now()
    )
  `;

  await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS brand text`;
  await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS seo JSONB DEFAULT '{}'::jsonb`;
  await sql`ALTER TABLE products ADD COLUMN IF NOT EXISTS videos JSONB DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE categories ADD COLUMN IF NOT EXISTS seo JSONB DEFAULT '{}'::jsonb`;
  await sql`ALTER TABLE subcategories ADD COLUMN IF NOT EXISTS seo JSONB DEFAULT '{}'::jsonb`;
  await sql`ALTER TABLE subcategories ADD COLUMN IF NOT EXISTS image_url TEXT`;
  await sql`ALTER TABLE subcategories ADD COLUMN IF NOT EXISTS image_public_id TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS brands (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      logo_url TEXT,
      logo_public_id TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  // brands gained description/seo after the table shape above was first
  // written, so they have to be ALTERs — the CREATE above is a no-op on any
  // database that already exists. Without these, POST /api/brands fails on a
  // freshly migrated database because it inserts both columns.
  await sql`ALTER TABLE brands ADD COLUMN IF NOT EXISTS description TEXT`;
  await sql`ALTER TABLE brands ADD COLUMN IF NOT EXISTS seo JSONB DEFAULT '{}'::jsonb`;
  await sql`
    CREATE TABLE IF NOT EXISTS repair_jobs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title TEXT NOT NULL,
      description TEXT,
      tag TEXT,
      image_url TEXT,
      image_public_id TEXT,
      before_image_url TEXT,
      before_image_public_id TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await sql`ALTER TABLE repair_jobs ADD COLUMN IF NOT EXISTS before_image_url TEXT`;
  await sql`ALTER TABLE repair_jobs ADD COLUMN IF NOT EXISTS before_image_public_id TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS use_cases (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS product_use_cases (
      product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      use_case_id UUID NOT NULL REFERENCES use_cases(id) ON DELETE CASCADE,
      PRIMARY KEY (product_id, use_case_id)
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS enquiries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      product_name TEXT,
      product_slug TEXT,
      name TEXT,
      phone TEXT,
      email TEXT,
      message TEXT,
      source TEXT NOT NULL DEFAULT 'quote',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS redirects (
      from_path TEXT PRIMARY KEY,
      to_path TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  return NextResponse.json({ ok: true, message: 'Migration complete' });
}
