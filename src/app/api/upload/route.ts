import { NextRequest, NextResponse, after } from 'next/server';
import { uploadToCloudinary, deleteFromCloudinary } from '@/lib/cloudinary';
import { warmImage } from '@/lib/img';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Raster images only. SVG is deliberately excluded — it can carry inline
// <script> and become stored XSS when served from our Cloudinary domain.
const ALLOWED_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
  'video/mp4', 'video/webm', 'video/quicktime'
]);
const MAX_BYTES = 50 * 1024 * 1024; // 50 MB to allow videos

// Keep folder / publicId to safe characters so they can't traverse or inject.
// When trimming long IDs, keep the unique suffix at the tail instead of chopping it off.
function sanitizeSegment(v: string, fallback: string): string {
  const cleaned = v.replace(/[^a-zA-Z0-9._-]/g, '').replace(/^\.+/, '');
  if (!cleaned) return fallback;
  if (cleaned.length <= 160) return cleaned;
  return `${cleaned.slice(0, 100)}-${cleaned.slice(-55)}`;
}

function sanitizeFolder(v: string): string {
  const parts = v
    .split('/')
    .map(p => p.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80))
    .filter(Boolean);
  return parts.length > 0 ? parts.join('/') : 'misc';
}

export async function POST(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get('file');
  const folder = sanitizeFolder(String(formData.get('folder') ?? 'misc'));
  const publicId = sanitizeSegment(String(formData.get('publicId') ?? `img-${Date.now()}`), `img-${Date.now()}`);

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json({ error: 'Unsupported file type. Upload an image or video.' }, { status: 415 });
  }
  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'File must be between 1 byte and 50 MB.' }, { status: 413 });
  }

  const resourceType = file.type.startsWith('video/') ? 'video' : 'image';
  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await uploadToCloudinary(buffer, `HMC/${folder}`, publicId, resourceType);
  if (resourceType === 'image') after(() => warmImage(result.url));
  return NextResponse.json({ ...result, resourceType });
}

export async function DELETE(req: NextRequest) {
  const { publicId, resourceType } = await req.json();
  if (!publicId || typeof publicId !== 'string') {
    return NextResponse.json({ error: 'No publicId' }, { status: 400 });
  }
  await deleteFromCloudinary(publicId, resourceType === 'video' ? 'video' : 'image');
  return NextResponse.json({ ok: true });
}
