import type { Metadata } from 'next';
import './admin.css';
import AdminShell from './AdminShell';

// Admin pages read live DB data — never prerender them at build time.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin — HMC',
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
