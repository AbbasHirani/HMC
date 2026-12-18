'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

interface NavItem {
  href: string;
  label: string;
  exact?: boolean;
  badge?: number;
  icon: React.ReactNode;
}

const IcoDashboard = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" />
  </svg>
);
const IcoBox = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
    <polyline points="3.27 6.96 12 12.01 20.73 6.96" /><line x1="12" y1="22.08" x2="12" y2="12" />
  </svg>
);
const IcoFolder = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
  </svg>
);
const IcoAward = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="6" /><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
  </svg>
);
const IcoTag = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
    <line x1="7" y1="7" x2="7.01" y2="7" />
  </svg>
);
const IcoWrench = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
  </svg>
);
const IcoInbox = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
    <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
  </svg>
);
const IcoExternal = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" /><line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);
const IcoLogout = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);
const IcoMenu = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="17" x2="20" y2="17" />
  </svg>
);
const IcoClose = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" />
  </svg>
);

function sectionTitle(pathname: string): string {
  if (pathname === '/admin') return 'Dashboard';
  if (pathname.startsWith('/admin/products/new')) return 'New Product';
  if (pathname.startsWith('/admin/products/') && pathname.endsWith('/edit')) return 'Edit Product';
  if (pathname.startsWith('/admin/products')) return 'Products';
  if (pathname.startsWith('/admin/categories/new')) return 'New Category';
  if (pathname.startsWith('/admin/categories/') && pathname.endsWith('/edit')) return 'Edit Category';
  if (pathname.startsWith('/admin/categories')) return 'Categories';
  if (pathname.startsWith('/admin/brands/new')) return 'New Brand';
  if (pathname.startsWith('/admin/brands/') && pathname.endsWith('/edit')) return 'Edit Brand';
  if (pathname.startsWith('/admin/brands')) return 'Brands';
  if (pathname.startsWith('/admin/use-cases')) return 'Use Cases';
  if (pathname.startsWith('/admin/repair-jobs/new')) return 'Add Repair Job';
  if (pathname.startsWith('/admin/repair-jobs/') && pathname.endsWith('/edit')) return 'Edit Repair Job';
  if (pathname.startsWith('/admin/repair-jobs')) return 'Repair Jobs';
  if (pathname.startsWith('/admin/enquiries')) return 'Enquiries';
  return 'HMC Admin';
}

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const [newEnquiries, setNewEnquiries] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const onLogin = pathname === '/admin/login';

  // Refresh the unread badge on every admin navigation.
  useEffect(() => {
    if (onLogin) return;
    fetch('/api/enquiries?countOnly=1')
      .then(r => r.ok ? r.json() : { count: 0 })
      .then(d => setNewEnquiries(d.count ?? 0))
      .catch(() => null);
  }, [pathname, onLogin]);

  // Close drawer on Escape and prevent background scroll while open.
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerOpen(false); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  if (onLogin) return <>{children}</>;

  const isActive = (path: string, exact = false) =>
    exact ? pathname === path : pathname === path || pathname.startsWith(path + '/');

  async function logout() {
    setDrawerOpen(false);
    await fetch('/api/admin/auth', { method: 'DELETE' });
    router.push('/admin/login');
  }

  const navGroups: { label: string; items: NavItem[] }[] = [
    {
      label: 'Overview',
      items: [
        { href: '/admin', label: 'Dashboard', exact: true, icon: <IcoDashboard /> },
        { href: '/admin/enquiries', label: 'Enquiries', badge: newEnquiries, icon: <IcoInbox /> },
      ],
    },
    {
      label: 'Catalogue',
      items: [
        { href: '/admin/products', label: 'Products', icon: <IcoBox /> },
        { href: '/admin/categories', label: 'Categories', icon: <IcoFolder /> },
        { href: '/admin/brands', label: 'Brands', icon: <IcoAward /> },
        { href: '/admin/use-cases', label: 'Use Cases', icon: <IcoTag /> },
      ],
    },
    {
      label: 'Workshop',
      items: [
        { href: '/admin/repair-jobs', label: 'Repair Jobs', icon: <IcoWrench /> },
      ],
    },
  ];

  const moreActive = isActive('/admin/brands') || isActive('/admin/use-cases') || isActive('/admin/repair-jobs');

  const sidebarContent = (onNav?: () => void) => (
    <>
      <div className="adm-logo">
        <div className="adm-logo-id">
          <img src="/logo-mark.png" alt="HMC Logo" className="adm-logo-img" />
          <div>HMC <span>Admin</span></div>
        </div>
        {onNav && (
          <button type="button" className="adm-drawer-close" onClick={onNav} aria-label="Close menu">
            <IcoClose />
          </button>
        )}
      </div>

      <nav className="adm-nav" aria-label="Admin navigation">
        {navGroups.map(group => (
          <div className="adm-nav-group" key={group.label}>
            <div className="adm-nav-group-label">{group.label}</div>
            {group.items.map(item => (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNav}
                className={isActive(item.href, item.exact) ? 'active' : ''}
              >
                <span className="adm-nav-ic">{item.icon}</span>
                <span className="adm-nav-lbl">{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="adm-nav-badge">{item.badge > 99 ? '99+' : item.badge}</span>
                )}
              </Link>
            ))}
          </div>
        ))}

        <div className="sep" />
        <a href="/" target="_blank" rel="noopener noreferrer" onClick={onNav}>
          <span className="adm-nav-ic"><IcoExternal /></span>
          <span className="adm-nav-lbl">View live site</span>
        </a>
      </nav>

      <button type="button" className="adm-logout" onClick={logout}>
        <IcoLogout />
        <span>Sign out</span>
      </button>
    </>
  );

  return (
    <div className="adm">
      {/* Mobile sticky top app bar */}
      <header className="adm-mobile-bar">
        <button
          type="button"
          className="adm-mobile-menu-btn"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open admin menu"
          aria-expanded={drawerOpen}
        >
          <IcoMenu />
        </button>
        <Link href="/admin" className="adm-mobile-title">
          <img src="/logo-mark.png" alt="HMC" className="adm-mobile-logo" />
          <span>{sectionTitle(pathname)}</span>
        </Link>
        <div className="adm-mobile-right">
          {newEnquiries > 0 ? (
            <Link href="/admin/enquiries" className="adm-mobile-enq-pill" aria-label={`${newEnquiries} new enquiries`}>
              <IcoInbox />
              <span>{newEnquiries > 99 ? '99+' : newEnquiries}</span>
            </Link>
          ) : (
            <a href="/" target="_blank" rel="noopener noreferrer" className="adm-mobile-site-btn" aria-label="View live site">
              <IcoExternal />
            </a>
          )}
        </div>
      </header>

      {/* Desktop persistent sidebar */}
      <aside className="adm-side">{sidebarContent()}</aside>

      {/* Mobile slide-over drawer */}
      {drawerOpen && (
        <div className="adm-drawer-overlay" onClick={() => setDrawerOpen(false)}>
          <aside className="adm-drawer" onClick={e => e.stopPropagation()} aria-label="Mobile admin menu">
            {sidebarContent(() => setDrawerOpen(false))}
          </aside>
        </div>
      )}

      <main className="adm-main">{children}</main>

      {/* Mobile bottom tab bar */}
      <nav className="adm-bottom-nav" aria-label="Quick admin navigation">
        <Link href="/admin" className={`adm-bnav-item${isActive('/admin', true) ? ' active' : ''}`}>
          <IcoDashboard />
          <span>Home</span>
        </Link>
        <Link href="/admin/products" className={`adm-bnav-item${isActive('/admin/products') ? ' active' : ''}`}>
          <IcoBox />
          <span>Products</span>
        </Link>
        <Link href="/admin/categories" className={`adm-bnav-item${isActive('/admin/categories') ? ' active' : ''}`}>
          <IcoFolder />
          <span>Categories</span>
        </Link>
        <Link href="/admin/enquiries" className={`adm-bnav-item${isActive('/admin/enquiries') ? ' active' : ''}`}>
          <span className="adm-bnav-ic-wrap">
            <IcoInbox />
            {newEnquiries > 0 && <span className="adm-bnav-dot">{newEnquiries > 9 ? '9+' : newEnquiries}</span>}
          </span>
          <span>Enquiries</span>
        </Link>
        <button
          type="button"
          className={`adm-bnav-item${drawerOpen || moreActive ? ' active' : ''}`}
          onClick={() => setDrawerOpen(o => !o)}
          aria-expanded={drawerOpen}
        >
          <IcoMenu />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
