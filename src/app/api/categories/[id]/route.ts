import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { sql } from '@/lib/db';
import { deleteFromCloudinary } from '@/lib/cloudinary';
import { check, reqStr, optStr, optHttpUrl } from '@/lib/validate';

type Params = { params: Promise<{ id: string }> };

export async function GET(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const rows = await sql`SELECT * FROM categories WHERE id = ${id}`;
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ...rows[0], _id: rows[0].id });
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await req.json();

  const err = check(() => {
    reqStr(body.slug, 'slug', 200);
    reqStr(body.name, 'name', 200);
    optStr(body.teaser, 'teaser', 2000);
    optStr(body.footText, 'footText', 2000);
    optHttpUrl(body.imageUrl, 'imageUrl');
  });
  if (err) return NextResponse.json({ error: err }, { status: 400 });

  const existing = await sql`SELECT slug, name, image_public_id FROM categories WHERE id = ${id}`;
  if (!existing[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const prevSlug = existing[0].slug as string;
  const prevName = existing[0].name as string;
  const prevImagePublicId = (existing[0].image_public_id as string | null) ?? null;

  await sql`
    UPDATE categories SET
      slug = ${body.slug},
      name = ${body.name},
      icon = ${body.icon ?? ''},
      teaser = ${body.teaser ?? ''},
      foot_text = ${body.footText ?? ''},
      image_url = ${body.imageUrl || null},
      image_public_id = ${body.imagePublicId || null},
      sort_order = ${body.order ?? 999},
      seo = ${body.seo ?? '{}'},
      updated_at = NOW()
    WHERE id = ${id}
  `;

  // Keep denormalised copies in sync when a category is renamed or re-slugged.
  if (prevSlug !== body.slug || prevName !== body.name) {
    if (prevSlug !== body.slug) {
      await sql`UPDATE subcategories SET category_slug = ${body.slug} WHERE category_id = ${id}`;
    }
    await sql`
      UPDATE products
      SET category_slug = ${body.slug}, category_name = ${body.name}
      WHERE category_id = ${id}
    `;
    revalidateTag('products', 'max');
  }

  // Delete replaced/removed Cloudinary asset only after the DB update succeeds.
  if (prevImagePublicId && prevImagePublicId !== (body.imagePublicId ?? null)) {
    await deleteFromCloudinary(prevImagePublicId);
  }

  revalidateTag('categories', 'max');
  revalidatePath('/');
  revalidatePath('/catalogue');
  revalidatePath(`/catalogue/${body.slug}`);
  if (prevSlug !== body.slug) revalidatePath(`/catalogue/${prevSlug}`);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const rows = await sql`SELECT slug, image_public_id FROM categories WHERE id = ${id}`;
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Clear denormalised copies on products before FK ON DELETE SET NULL clears the ids.
  await sql`
    UPDATE products
    SET category_slug = NULL, category_name = NULL, subcategory_slug = NULL, subcategory_name = NULL
    WHERE category_id = ${id}
  `;
  // subcategories cascade-delete via FK
  await sql`DELETE FROM categories WHERE id = ${id}`;

  if (rows[0].image_public_id) await deleteFromCloudinary(rows[0].image_public_id as string);

  revalidateTag('categories', 'max');
  revalidateTag('products', 'max');
  revalidatePath('/');
  revalidatePath('/catalogue');
  revalidatePath(`/catalogue/${rows[0].slug}`);
  return NextResponse.json({ ok: true });
}
