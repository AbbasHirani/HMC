import Link from 'next/link';
import CategoryForm from '../CategoryForm';

export default function NewCategoryPage() {
  return (
    <>
      <div className="adm-topbar"><h1>New Category</h1></div>
      <div className="adm-content">
        <div className="adm-ph">
          <h2>Add category</h2>
          <Link href="/admin/categories" className="btn-adm btn-adm-ghost">← Back</Link>
        </div>
        <CategoryForm mode="new" />
      </div>
    </>
  );
}
