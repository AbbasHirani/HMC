import Link from 'next/link';
import { sql } from '@/lib/db';
import { cdn } from '@/lib/img';
import RepairJobDeleteBtn from './RepairJobDeleteBtn';

async function getJobs() {
  try {
    const rows = await sql`
      SELECT * FROM repair_jobs
      WHERE tag IS DISTINCT FROM 'chat-lead'
      ORDER BY sort_order, created_at DESC
    `;
    return rows.map(r => ({
      _id: r.id as string,
      title: r.title as string,
      tag: (r.tag as string | null) ?? '',
      imageUrl: (r.image_url as string | null) ?? null,
      beforeImageUrl: (r.before_image_url as string | null) ?? null,
      order: (r.sort_order as number) ?? 0,
    }));
  } catch { return []; }
}

export default async function RepairJobsAdminPage() {
  const jobs = await getJobs();

  return (
    <>
      <div className="adm-topbar"><h1>Repair Jobs</h1></div>
      <div className="adm-content">
        <div className="adm-ph">
          <h2>All repair jobs ({jobs.length})</h2>
          <Link href="/admin/repair-jobs/new" className="btn-adm btn-adm-primary">+ Add job</Link>
        </div>

        <div className="adm-table-wrap cards-mobile">
          {jobs.length === 0 ? (
            <div className="adm-empty">
              <p>No repair jobs yet. Add your first one to showcase your work.</p>
              <Link href="/admin/repair-jobs/new" className="btn-adm btn-adm-primary">Add first job</Link>
            </div>
          ) : (
            <table className="adm-table adm-table-cards">
              <thead>
                <tr><th>Photos</th><th>Title</th><th>Tag</th><th>Order</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {jobs.map(j => (
                  <tr key={j._id}>
                    <td data-label="Photos">
                      {j.beforeImageUrl || j.imageUrl ? (
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                          {j.beforeImageUrl && (
                            <img src={cdn(j.beforeImageUrl, 200)} alt={`${j.title} before`} title="Before" style={{ height: 46, width: 62, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--line)' }} />
                          )}
                          {j.beforeImageUrl && j.imageUrl && (
                            <span style={{ fontSize: 12, color: 'var(--muted)', fontWeight: 700 }}>→</span>
                          )}
                          {j.imageUrl && (
                            <img src={cdn(j.imageUrl, 200)} alt={`${j.title} after`} title="After" style={{ height: 46, width: 62, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--line)' }} />
                          )}
                        </div>
                      ) : (
                        <span style={{ color: 'var(--muted)', fontSize: 12 }}>No photo</span>
                      )}
                    </td>
                    <td className="cell-primary"><b>{j.title}</b></td>
                    <td data-label="Tag">{j.tag ? <span className="badge badge-gray">{j.tag}</span> : '—'}</td>
                    <td data-label="Order">{j.order}</td>
                    <td className="cell-actions">
                      <div className="actions">
                        <Link href={`/admin/repair-jobs/${j._id}/edit`} className="btn-adm btn-adm-ghost btn-adm-sm">Edit</Link>
                        <RepairJobDeleteBtn id={j._id} title={j.title} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
