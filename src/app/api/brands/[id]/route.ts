import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { sql } from '@/lib/db';
import { recordRedirects } from '@/lib/redirects';
import { deleteFromCloudinary } from '@/lib/cloudinary';
import { scheduleIndexNow } from '@/lib/indexnow';
import { check, reqStr, optHttpUrl } from '@/lib/validate';

type Params = { params: Promise<{ id: string }> };

export async function GET(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const rows = await sql`SELECT * FROM brands WHERE id = ${id}`;
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ...rows[0], _id: rows[0].id });
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await req.json();

  const err = check(() => {
    reqStr(body.name, 'name', 200);
    reqStr(body.slug, 'slug', 200);
    optHttpUrl(body.logoUrl, 'logoUrl');
  });
  if (err) return NextResponse.json({ error: err }, { status: 400 });

  const existing = await sql`SELECT logo_public_id, slug FROM brands WHERE id = ${id}`;
  if (!existing[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const prevSlug = existing[0].slug as string;
  const prevLogoPublicId = (existing[0].logo_public_id as string | null) ?? null;

  await sql`
    UPDATE brands SET
      name = ${body.name},
      slug = ${body.slug},
      logo_url = ${body.logoUrl || null},
      logo_public_id = ${body.logoPublicId || null},
      sort_order = ${body.order ?? 0},
      description = ${body.description ?? null},
      seo = ${body.seo ? JSON.stringify(body.seo) : null}
    WHERE id = ${id}
  `;

  if (prevSlug !== body.slug) {
    await sql`UPDATE products SET brand = ${body.slug} WHERE LOWER(brand) = ${prevSlug.toLowerCase()}`;
    await recordRedirects([[`/brand/${prevSlug}`, `/brand/${body.slug}`]]);
  }

  // Delete replaced/removed logo only after the DB update succeeds.
  if (prevLogoPublicId && prevLogoPublicId !== (body.logoPublicId ?? null)) {
    await deleteFromCloudinary(prevLogoPublicId);
  }

  const profile = prevSlug !== body.slug ? { expire: 0 } : 'max';
  revalidateTag('brands', profile);
  revalidateTag('products', profile);
  revalidatePath('/');
  revalidatePath('/brands');
  revalidatePath('/catalogue');
  revalidatePath(`/brand/${body.slug}`);
  if (prevSlug !== body.slug) {
    revalidatePath(`/brand/${prevSlug}`);
  }

  scheduleIndexNow([
    '/',
    '/brands',
    '/catalogue',
    `/brand/${body.slug}`,
    prevSlug !== body.slug ? `/brand/${prevSlug}` : '',
  ]);

  return NextResponse.json({ ok: true });
}

export async function DELETE(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const rows = await sql`SELECT logo_public_id, slug FROM brands WHERE id = ${id}`;
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await sql`DELETE FROM brands WHERE id = ${id}`;
  if (rows[0].logo_public_id) {
    await deleteFromCloudinary(rows[0].logo_public_id as string);
  }

  revalidateTag('brands', 'max');
  revalidateTag('products', 'max');
  revalidatePath('/');
  revalidatePath('/brands');
  revalidatePath('/catalogue');
  if (rows[0].slug) revalidatePath(`/brand/${rows[0].slug}`);

  scheduleIndexNow([
    '/',
    '/brands',
    '/catalogue',
    rows[0].slug ? `/brand/${rows[0].slug}` : '',
  ]);

  return NextResponse.json({ ok: true });
}
