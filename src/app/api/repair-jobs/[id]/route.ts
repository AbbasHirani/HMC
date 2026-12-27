import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { deleteFromCloudinary } from '@/lib/cloudinary';
import { scheduleIndexNow } from '@/lib/indexnow';
import { check, reqStr, optStr, optHttpUrl } from '@/lib/validate';

async function ensureBeforeColumns() {
  await sql`ALTER TABLE repair_jobs ADD COLUMN IF NOT EXISTS before_image_url TEXT`;
  await sql`ALTER TABLE repair_jobs ADD COLUMN IF NOT EXISTS before_image_public_id TEXT`;
}

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await sql`
    SELECT * FROM repair_jobs
    WHERE id = ${id} AND tag IS DISTINCT FROM 'chat-lead'
    LIMIT 1
  `;
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(rows[0]);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const {
    title,
    description,
    tag,
    imageUrl,
    imagePublicId,
    beforeImageUrl,
    beforeImagePublicId,
    order,
  } = body;

  const err = check(() => {
    reqStr(title, 'title', 300);
    optStr(description, 'description', 4000);
    optStr(tag, 'tag', 100);
    optHttpUrl(imageUrl, 'imageUrl');
    optHttpUrl(beforeImageUrl, 'beforeImageUrl');
  });
  if (err) return NextResponse.json({ error: err }, { status: 400 });

  const existing = await sql`SELECT * FROM repair_jobs WHERE id = ${id} LIMIT 1`;
  if (!existing[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const prevPublicId = (existing[0].image_public_id as string | null) ?? null;
  const prevBeforePublicId = (existing[0].before_image_public_id as string | null) ?? null;

  const update = () => sql`
    UPDATE repair_jobs SET
      title = ${title},
      description = ${description || null},
      tag = ${tag || null},
      image_url = ${imageUrl || null},
      image_public_id = ${imagePublicId || null},
      before_image_url = ${beforeImageUrl || null},
      before_image_public_id = ${beforeImagePublicId || null},
      sort_order = ${order ?? 0}
    WHERE id = ${id}
    RETURNING *
  `;

  let rows;
  try {
    rows = await update();
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === '42703') {
      await ensureBeforeColumns();
      rows = await update();
    } else {
      throw e;
    }
  }

  if (prevPublicId && prevPublicId !== (imagePublicId || null)) {
    await deleteFromCloudinary(prevPublicId).catch(() => null);
  }
  if (prevBeforePublicId && prevBeforePublicId !== (beforeImagePublicId || null)) {
    await deleteFromCloudinary(prevBeforePublicId).catch(() => null);
  }

  revalidatePath('/services');
  revalidatePath('/ta/services');
  scheduleIndexNow(['/services', '/ta/services']);
  return NextResponse.json(rows[0]);
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await sql`SELECT * FROM repair_jobs WHERE id = ${id} LIMIT 1`;
  const publicId = (rows[0]?.image_public_id as string | null) ?? null;
  const beforePublicId = (rows[0]?.before_image_public_id as string | null) ?? null;

  await sql`DELETE FROM repair_jobs WHERE id = ${id}`;

  if (publicId) {
    await deleteFromCloudinary(publicId).catch(() => null);
  }
  if (beforePublicId) {
    await deleteFromCloudinary(beforePublicId).catch(() => null);
  }

  revalidatePath('/services');
  revalidatePath('/ta/services');
  scheduleIndexNow(['/services', '/ta/services']);
  return NextResponse.json({ ok: true });
}
