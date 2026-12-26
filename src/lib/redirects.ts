// Server-only: remembers where a renamed page used to live, so old links and
// search results land on the new URL instead of a 404.
import { sql } from './db';

async function ensureTable() {
  await sql`
    CREATE TABLE IF NOT EXISTS redirects (
      from_path  TEXT PRIMARY KEY,
      to_path    TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT now()
    )
  `;
}

async function move(from: string, to: string) {
  // The destination is a live page again (e.g. a rename that was undone).
  await sql`DELETE FROM redirects WHERE from_path = ${to}`;
  // Point older redirects straight at the new URL, so they never chain.
  await sql`UPDATE redirects SET to_path = ${to} WHERE to_path = ${from}`;
  await sql`
    INSERT INTO redirects (from_path, to_path) VALUES (${from}, ${to})
    ON CONFLICT (from_path) DO UPDATE SET to_path = EXCLUDED.to_path, created_at = now()
  `;
}

/**
 * Records `[oldPath, newPath]` pairs. Never throws: it runs after the rename is
 * already saved, so a failure here must not report the save itself as failed.
 */
export async function recordRedirects(moves: Array<[from: string, to: string]>): Promise<void> {
  try {
    await ensureTable();
    for (const [from, to] of moves) {
      if (from !== to) await move(from, to);
    }
  } catch (err) {
    console.error('Could not record redirects', moves, err);
  }
}

/** The path `path` has moved to, or null. */
export async function findRedirect(path: string): Promise<string | null> {
  try {
    const rows = await sql`SELECT to_path FROM redirects WHERE from_path = ${path} LIMIT 1`;
    return (rows[0]?.to_path as string | undefined) ?? null;
  } catch {
    return null; // table not created yet, or database unreachable
  }
}
