import Link from 'next/link';
import RepairJobForm from '../RepairJobForm';

export default function NewRepairJobPage() {
  return (
    <>
      <div className="adm-topbar"><h1>Add Repair Job</h1></div>
      <div className="adm-content">
        <div className="adm-ph">
          <h2>Add repair job</h2>
          <Link href="/admin/repair-jobs" className="btn-adm btn-adm-ghost">← Back</Link>
        </div>
        <RepairJobForm mode="new" />
      </div>
    </>
  );
}
