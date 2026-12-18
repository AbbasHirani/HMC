import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { deleteFromCloudinary } from '@/lib/cloudinary';
import { check, reqStr, optStr, optHttpUrl } from '@/lib/validate';

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await sql`SELECT * FROM repair_jobs WHERE id = ${id} LIMIT 1`;
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(rows[0]);
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const { title, description, tag, imageUrl, imagePublicId, order } = body;

  const err = check(() => {
    reqStr(title, 'title', 300);
    optStr(description, 'description', 4000);
    optStr(tag, 'tag', 100);
    optHttpUrl(imageUrl, 'imageUrl');
  });
  if (err) return NextResponse.json({ error: err }, { status: 400 });

  const existing = await sql`SELECT image_public_id FROM repair_jobs WHERE id = ${id} LIMIT 1`;
  if (!existing[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const prevPublicId = (existing[0].image_public_id as string | null) ?? null;

  const rows = await sql`
    UPDATE repair_jobs SET
      title = ${title},
      description = ${description ?? null},
      tag = ${tag ?? null},
      image_url = ${imageUrl || null},
      image_public_id = ${imagePublicId || null},
      sort_order = ${order ?? 0}
    WHERE id = ${id}
    RETURNING *
  `;

  if (prevPublicId && prevPublicId !== (imagePublicId ?? null)) {
    await deleteFromCloudinary(prevPublicId).catch(() => null);
  }

  revalidatePath('/services');
  revalidatePath('/ta/services');
  return NextResponse.json(rows[0]);
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rows = await sql`SELECT image_public_id FROM repair_jobs WHERE id = ${id} LIMIT 1`;
  const publicId = rows[0]?.image_public_id as string | null;

  await sql`DELETE FROM repair_jobs WHERE id = ${id}`;

  if (publicId) {
    await deleteFromCloudinary(publicId).catch(() => null);
  }

  revalidatePath('/services');
  revalidatePath('/ta/services');
  return NextResponse.json({ ok: true });
}
