import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { revalidatePath } from 'next/cache';
import { scheduleIndexNow } from '@/lib/indexnow';
import { check, reqStr, optStr, optHttpUrl } from '@/lib/validate';

async function ensureBeforeColumns() {
  await sql`ALTER TABLE repair_jobs ADD COLUMN IF NOT EXISTS before_image_url TEXT`;
  await sql`ALTER TABLE repair_jobs ADD COLUMN IF NOT EXISTS before_image_public_id TEXT`;
}

export async function GET() {
  try {
    const rows = await sql`
      SELECT * FROM repair_jobs
      WHERE tag IS DISTINCT FROM 'chat-lead'
      ORDER BY sort_order, created_at DESC
    `;
    return NextResponse.json(rows);
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}

export async function POST(req: NextRequest) {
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

  const insert = () => sql`
    INSERT INTO repair_jobs (
      title, description, tag,
      image_url, image_public_id,
      before_image_url, before_image_public_id,
      sort_order
    )
    VALUES (
      ${title}, ${description || null}, ${tag || null},
      ${imageUrl || null}, ${imagePublicId || null},
      ${beforeImageUrl || null}, ${beforeImagePublicId || null},
      ${order ?? 0}
    )
    RETURNING *
  `;

  let rows;
  try {
    rows = await insert();
  } catch (e: unknown) {
    if ((e as { code?: string })?.code === '42703') {
      await ensureBeforeColumns();
      rows = await insert();
    } else {
      throw e;
    }
  }

  revalidatePath('/services');
  revalidatePath('/ta/services');
  scheduleIndexNow(['/services', '/ta/services']);
  return NextResponse.json(rows[0], { status: 201 });
}
