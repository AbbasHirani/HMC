import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { sql } from '@/lib/db';
import { recordRedirects } from '@/lib/redirects';
import { deleteFromCloudinary } from '@/lib/cloudinary';
import { scheduleIndexNow } from '@/lib/indexnow';
import { check, reqStr, optStr, optNum, optArrayMax } from '@/lib/validate';

type Params = { params: Promise<{ id: string }> };

async function isAssetReferencedElsewhere(
  excludeProductId: string,
  column: 'images' | 'videos',
  publicId: string
): Promise<boolean> {
  const rows =
    column === 'images'
      ? await sql`SELECT 1 FROM products WHERE id <> ${excludeProductId} AND STRPOS(images::text, ${publicId}) > 0 LIMIT 1`
      : await sql`SELECT 1 FROM products WHERE id <> ${excludeProductId} AND STRPOS(videos::text, ${publicId}) > 0 LIMIT 1`;
  return rows.length > 0;
}

export async function GET(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const rows = await sql`SELECT * FROM products WHERE id = ${id}`;
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const ucRows = await sql`SELECT use_case_id FROM product_use_cases WHERE product_id = ${id}`;
  const useCaseIds = ucRows.map(r => r.use_case_id as string);
  return NextResponse.json({ ...rows[0], _id: rows[0].id, useCaseIds });
}

export async function PUT(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await req.json();

  const err = check(() => {
    reqStr(body.slug, 'slug', 200);
    reqStr(body.name, 'name', 300);
    optStr(body.desc, 'desc', 10000);
    optStr(body.tag, 'tag', 100);
    optNum(body.price, 'price');
    optArrayMax(body.images, 'images', 30);
    optStr(body.seo?.title, 'seo.title', 200);
    optStr(body.seo?.description, 'seo.description', 500);
    optStr(body.seo?.keywords, 'seo.keywords', 1000);
  });
  if (err) return NextResponse.json({ error: err }, { status: 400 });

  const existing = await sql`
    SELECT images, videos, slug, brand, category_slug, subcategory_slug
    FROM products WHERE id = ${id}
  `;
  if (!existing[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  try {
    await sql`
      UPDATE products SET
        slug = ${body.slug},
        name = ${body.name},
        description = ${body.desc ?? ''},
        category_id = ${body.categoryId},
        subcategory_id = ${body.subcategoryId},
        category_slug = ${body.categorySlug},
        subcategory_slug = ${body.subcategorySlug},
        category_name = ${body.categoryName},
        subcategory_name = ${body.subcategoryName},
        price = ${body.price ?? null},
        tag = ${body.tag ?? null},
        featured = ${body.featured ?? false},
        images = ${JSON.stringify(body.images ?? [])}::jsonb,
        videos = ${JSON.stringify(body.videos ?? [])}::jsonb,
        specs = ${JSON.stringify(body.specs ?? {})}::jsonb,
        brand = ${body.brand ?? null},
        seo = ${JSON.stringify(body.seo ?? {})}::jsonb,
        updated_at = NOW()
      WHERE id = ${id}
    `;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === '23505') {
      return NextResponse.json({ error: 'A product with this slug already exists. Change the slug and try again.' }, { status: 409 });
    }
    if (code === '42703') {
      return NextResponse.json({ error: 'Database schema is out of date — click "Run migration" on the Admin Dashboard and try again.' }, { status: 500 });
    }
    console.error('PUT /api/products/[id] DB error:', err);
    return NextResponse.json({ error: 'Database error while updating product.' }, { status: 500 });
  }

  await sql`DELETE FROM product_use_cases WHERE product_id = ${id}`;
  if (Array.isArray(body.useCaseIds) && body.useCaseIds.length) {
    for (const ucId of body.useCaseIds as string[]) {
      await sql`
        INSERT INTO product_use_cases (product_id, use_case_id)
        VALUES (${id}, ${ucId})
        ON CONFLICT DO NOTHING
      `;
    }
  }

  // Delete removed Cloudinary assets only after the DB update succeeds and only
  // when no other product references the same shared URL / publicId.
  if (existing[0].images && Array.isArray(existing[0].images) && existing[0].images.length) {
    const newIds = new Set((body.images ?? []).map((i: { publicId: string }) => i.publicId));
    for (const img of existing[0].images as Array<{ publicId: string }>) {
      if (img.publicId && !newIds.has(img.publicId) && !(await isAssetReferencedElsewhere(id, 'images', img.publicId))) {
        await deleteFromCloudinary(img.publicId, 'image');
      }
    }
  }
  if (existing[0].videos && Array.isArray(existing[0].videos) && existing[0].videos.length) {
    const incomingVideos = (body.videos ?? []) as Array<{ type: string; publicId?: string }>;
    const newVideoIds = new Set(
      incomingVideos.filter(v => v.type === 'cloudinary').map(v => v.publicId)
    );
    for (const vid of existing[0].videos as Array<{ type: string; publicId?: string }>) {
      if (
        vid.type === 'cloudinary' &&
        vid.publicId &&
        !newVideoIds.has(vid.publicId) &&
        !(await isAssetReferencedElsewhere(id, 'videos', vid.publicId))
      ) {
        await deleteFromCloudinary(vid.publicId, 'video');
      }
    }
  }

  const prevSlug = existing[0].slug as string | null;
  const slugChanged = Boolean(prevSlug) && prevSlug !== body.slug;
  if (slugChanged) {
    await recordRedirects([[`/product/${prevSlug}`, `/product/${body.slug}`]]);
    // Past enquiries are matched to products by slug.
    await sql`UPDATE enquiries SET product_slug = ${body.slug} WHERE product_slug = ${prevSlug}`
      .catch(err => console.error('Could not move enquiries to the new slug', err));
  }

  // A new URL must resolve at once, so don't serve stale data after a rename.
  revalidateTag('products', slugChanged ? { expire: 0 } : 'max');
  revalidateTag('use-cases', 'max');
  revalidatePath('/');
  revalidatePath('/catalogue');
  revalidatePath(`/product/${body.slug}`);
  if (body.categorySlug) revalidatePath(`/catalogue/${body.categorySlug}`);
  if (body.categorySlug && body.subcategorySlug) {
    revalidatePath(`/catalogue/${body.categorySlug}/${body.subcategorySlug}`);
  }
  if (body.brand) revalidatePath(`/brand/${String(body.brand).toLowerCase()}`);

  const prevBrand = existing[0].brand as string | null;
  const prevCat = existing[0].category_slug as string | null;
  const prevSub = existing[0].subcategory_slug as string | null;
  if (prevSlug && prevSlug !== body.slug) revalidatePath(`/product/${prevSlug}`);
  if (prevBrand && prevBrand.toLowerCase() !== String(body.brand ?? '').toLowerCase()) {
    revalidatePath(`/brand/${prevBrand.toLowerCase()}`);
  }
  if (prevCat && prevCat !== body.categorySlug) revalidatePath(`/catalogue/${prevCat}`);
  if (prevCat && prevSub && (prevCat !== body.categorySlug || prevSub !== body.subcategorySlug)) {
    revalidatePath(`/catalogue/${prevCat}/${prevSub}`);
  }

  scheduleIndexNow([
    '/',
    '/catalogue',
    `/product/${body.slug}`,
    body.categorySlug ? `/catalogue/${body.categorySlug}` : '',
    body.categorySlug && body.subcategorySlug ? `/catalogue/${body.categorySlug}/${body.subcategorySlug}` : '',
    body.brand ? `/brand/${String(body.brand).toLowerCase()}` : '',
    prevSlug && prevSlug !== body.slug ? `/product/${prevSlug}` : '',
    prevBrand && prevBrand.toLowerCase() !== String(body.brand ?? '').toLowerCase() ? `/brand/${prevBrand.toLowerCase()}` : '',
    prevCat && prevCat !== body.categorySlug ? `/catalogue/${prevCat}` : '',
    prevCat && prevSub && (prevCat !== body.categorySlug || prevSub !== body.subcategorySlug) ? `/catalogue/${prevCat}/${prevSub}` : '',
  ]);

  return NextResponse.json({ ok: true });
}

export async function DELETE(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const rows = await sql`
    SELECT images, videos, slug, brand, category_slug, subcategory_slug
    FROM products WHERE id = ${id}
  `;
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  await sql`DELETE FROM products WHERE id = ${id}`;

  if (rows[0].images && Array.isArray(rows[0].images) && rows[0].images.length) {
    await Promise.all(
      (rows[0].images as Array<{ publicId: string }>)
        .filter(img => img.publicId)
        .map(async img => {
          if (!(await isAssetReferencedElsewhere(id, 'images', img.publicId))) {
            await deleteFromCloudinary(img.publicId, 'image');
          }
        })
    );
  }
  if (rows[0].videos && Array.isArray(rows[0].videos) && rows[0].videos.length) {
    await Promise.all(
      (rows[0].videos as Array<{ type: string; publicId?: string }>)
        .filter(v => v.type === 'cloudinary' && v.publicId)
        .map(async v => {
          if (!(await isAssetReferencedElsewhere(id, 'videos', v.publicId!))) {
            await deleteFromCloudinary(v.publicId!, 'video');
          }
        })
    );
  }

  revalidateTag('products', 'max');
  revalidateTag('use-cases', 'max');
  revalidatePath('/');
  revalidatePath('/catalogue');
  if (rows[0].slug) revalidatePath(`/product/${rows[0].slug}`);
  if (rows[0].brand) revalidatePath(`/brand/${String(rows[0].brand).toLowerCase()}`);
  if (rows[0].category_slug) revalidatePath(`/catalogue/${rows[0].category_slug}`);
  if (rows[0].category_slug && rows[0].subcategory_slug) {
    revalidatePath(`/catalogue/${rows[0].category_slug}/${rows[0].subcategory_slug}`);
  }

  scheduleIndexNow([
    '/',
    '/catalogue',
    rows[0].slug ? `/product/${rows[0].slug}` : '',
    rows[0].brand ? `/brand/${String(rows[0].brand).toLowerCase()}` : '',
    rows[0].category_slug ? `/catalogue/${rows[0].category_slug}` : '',
    rows[0].category_slug && rows[0].subcategory_slug ? `/catalogue/${rows[0].category_slug}/${rows[0].subcategory_slug}` : '',
  ]);

  return NextResponse.json({ ok: true });
}
