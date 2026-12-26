import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { revalidatePath, revalidateTag } from 'next/cache';
import { recordRedirects } from '@/lib/redirects';
import { check, reqStr, optStr } from '@/lib/validate';

type Params = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await req.json();

  const err = check(() => {
    reqStr(body.slug, 'slug', 200);
    reqStr(body.name, 'name', 200);
    optStr(body.blurb, 'blurb', 2000);
  });
  if (err) return NextResponse.json({ error: err }, { status: 400 });

  const existing = await sql`SELECT slug, name, category_slug FROM subcategories WHERE id = ${id}`;
  if (!existing[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const prevSlug = existing[0].slug as string;
  const prevName = existing[0].name as string;
  const catSlug = (body.categorySlug as string | undefined) || (existing[0].category_slug as string | null);

  try {
    await sql`
      UPDATE subcategories SET
        slug = ${body.slug},
        name = ${body.name},
        blurb = ${body.blurb ?? ''},
        sort_order = ${body.order ?? 999},
        seo = ${body.seo ?? '{}'},
        updated_at = NOW()
      WHERE id = ${id}
    `;
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === '23505') {
      return NextResponse.json({ error: 'Another subcategory in this category already uses that name or URL.' }, { status: 409 });
    }
    throw e;
  }

  if (prevSlug !== body.slug || prevName !== body.name) {
    await sql`
      UPDATE products
      SET subcategory_slug = ${body.slug}, subcategory_name = ${body.name}
      WHERE subcategory_id = ${id}
    `;
    revalidateTag('products', 'max');
  }

  const slugChanged = prevSlug !== body.slug;
  if (slugChanged && catSlug) {
    await recordRedirects([[`/catalogue/${catSlug}/${prevSlug}`, `/catalogue/${catSlug}/${body.slug}`]]);
  }

  revalidateTag('categories', slugChanged ? { expire: 0 } : 'max');
  if (slugChanged) revalidateTag('products', { expire: 0 });
  revalidatePath('/');
  revalidatePath('/catalogue');
  if (catSlug) {
    revalidatePath(`/catalogue/${catSlug}`);
    revalidatePath(`/catalogue/${catSlug}/${body.slug}`);
    if (prevSlug !== body.slug) revalidatePath(`/catalogue/${catSlug}/${prevSlug}`);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const existing = await sql`SELECT slug, category_slug FROM subcategories WHERE id = ${id}`;
  if (!existing[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await sql`
    UPDATE products
    SET subcategory_slug = NULL, subcategory_name = NULL
    WHERE subcategory_id = ${id}
  `;
  await sql`DELETE FROM subcategories WHERE id = ${id}`;

  revalidateTag('categories', 'max');
  revalidateTag('products', 'max');
  revalidatePath('/');
  revalidatePath('/catalogue');
  if (existing[0].category_slug) {
    revalidatePath(`/catalogue/${existing[0].category_slug}`);
    revalidatePath(`/catalogue/${existing[0].category_slug}/${existing[0].slug}`);
  }
  return NextResponse.json({ ok: true });
}
