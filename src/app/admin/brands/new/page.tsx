import Link from 'next/link';
import BrandForm from '../BrandForm';

export default function NewBrandPage() {
  return (
    <>
      <div className="adm-topbar"><h1>New Brand</h1></div>
      <div className="adm-content">
        <div className="adm-ph">
          <h2>Add brand</h2>
          <Link href="/admin/brands" className="btn-adm btn-adm-ghost">← Back</Link>
        </div>
        <BrandForm mode="new" />
      </div>
    </>
  );
}
