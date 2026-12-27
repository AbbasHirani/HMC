import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { revalidatePath, revalidateTag } from 'next/cache';
import { recordRedirects } from '@/lib/redirects';
import { deleteFromCloudinary } from '@/lib/cloudinary';
import { scheduleIndexNow } from '@/lib/indexnow';
import { check, reqStr, optStr, optHttpUrl } from '@/lib/validate';

type Params = { params: Promise<{ id: string }> };

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await req.json();

  const err = check(() => {
    reqStr(body.slug, 'slug', 200);
    reqStr(body.name, 'name', 200);
    optStr(body.blurb, 'blurb', 2000);
    optHttpUrl(body.imageUrl, 'imageUrl');
  });
  if (err) return NextResponse.json({ error: err }, { status: 400 });

  const existing = await sql`SELECT slug, name, category_slug, image_url, image_public_id FROM subcategories WHERE id = ${id}`;
  if (!existing[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const prevSlug = existing[0].slug as string;
  const prevName = existing[0].name as string;
  const catSlug = (body.categorySlug as string | undefined) || (existing[0].category_slug as string | null);

  // A request that doesn't mention the photo leaves it as it is.
  const prevImageId = (existing[0].image_public_id as string | null) ?? null;
  const imageSent = body.imageUrl !== undefined;
  const imageUrl = imageSent ? body.imageUrl || null : existing[0].image_url;
  const imagePublicId = imageSent ? body.imagePublicId || null : prevImageId;

  try {
    await sql`
      UPDATE subcategories SET
        slug = ${body.slug},
        name = ${body.name},
        blurb = ${body.blurb ?? ''},
        sort_order = ${body.order ?? 999},
        seo = ${body.seo ?? '{}'},
        image_url = ${imageUrl},
        image_public_id = ${imagePublicId},
        updated_at = NOW()
      WHERE id = ${id}
    `;
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === '23505') {
      return NextResponse.json({ error: 'Another subcategory in this category already uses that name or URL.' }, { status: 409 });
    }
    throw e;
  }

  // Delete the replaced photo only after the DB update succeeds.
  if (prevImageId && prevImageId !== imagePublicId) await deleteFromCloudinary(prevImageId);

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
  scheduleIndexNow([
    '/',
    '/catalogue',
    catSlug ? `/catalogue/${catSlug}` : '',
    catSlug ? `/catalogue/${catSlug}/${body.slug}` : '',
    catSlug && prevSlug !== body.slug ? `/catalogue/${catSlug}/${prevSlug}` : '',
  ]);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const existing = await sql`SELECT slug, category_slug, image_public_id FROM subcategories WHERE id = ${id}`;
  if (!existing[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await sql`
    UPDATE products
    SET subcategory_slug = NULL, subcategory_name = NULL
    WHERE subcategory_id = ${id}
  `;
  await sql`DELETE FROM subcategories WHERE id = ${id}`;
  if (existing[0].image_public_id) await deleteFromCloudinary(existing[0].image_public_id as string);

  revalidateTag('categories', 'max');
  revalidateTag('products', 'max');
  revalidatePath('/');
  revalidatePath('/catalogue');
  if (existing[0].category_slug) {
    revalidatePath(`/catalogue/${existing[0].category_slug}`);
    revalidatePath(`/catalogue/${existing[0].category_slug}/${existing[0].slug}`);
  }
  scheduleIndexNow([
    '/',
    '/catalogue',
    existing[0].category_slug ? `/catalogue/${existing[0].category_slug}` : '',
    existing[0].category_slug ? `/catalogue/${existing[0].category_slug}/${existing[0].slug}` : '',
  ]);
  return NextResponse.json({ ok: true });
}
