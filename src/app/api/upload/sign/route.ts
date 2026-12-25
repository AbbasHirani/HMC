import { NextRequest, NextResponse } from 'next/server';
import { signCloudinaryUpload } from '@/lib/cloudinary';
import { hasValidAdminSession } from '@/lib/adminAuth';

export const runtime = 'nodejs';

// Preserve the unique tail suffix if a caller sends an extra-long publicId.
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

// Issues a short-lived signature so the admin browser can upload videos
// directly to Cloudinary, bypassing Vercel's 4.5 MB serverless body limit
// and function execution timeout.
export async function POST(req: NextRequest) {
  if (!await hasValidAdminSession(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { folder?: unknown; publicId?: unknown; resourceType?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const folder = `HMC/${sanitizeFolder(String(body.folder ?? 'misc'))}`;
  const publicId = sanitizeSegment(String(body.publicId ?? `media-${Date.now()}`), `media-${Date.now()}`);
  const resourceType = body.resourceType === 'video' ? 'video' : 'image';

  try {
    const signed = signCloudinaryUpload({ folder, publicId });
    return NextResponse.json({ ...signed, resourceType });
  } catch (err) {
    console.error('Cloudinary sign error:', err);
    return NextResponse.json({ error: 'Upload signing is not configured on the server.' }, { status: 500 });
  }
}
