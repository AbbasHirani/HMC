'use client';
import { useState, useEffect, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard';
import SubCategoryCard from '@/components/SubCategoryCard';
import { IconSearch } from '@/components/Icons';
import { CARD_VIEW_CATEGORIES, WA } from '@/lib/data';
import type { Brand, Category, FlatSubCategory, Product } from '@/lib/data';
import { BRANDS } from '@/lib/data';
import { jsonLd } from '@/lib/jsonLd';

interface UseCaseOpt { slug: string; name: string; }

interface UrlFilters { cat: string | null; sub: string | null; brand: string | null; uc: string | null; }

// useSearchParams() forces the whole Client Component tree up to the nearest
// Suspense boundary to skip static rendering (Next bails to the fallback in
// the prerendered HTML — see the useSearchParams docs). CatalogueClient is
// statically generated (generateStaticParams), so calling that hook directly
// in it meant the entire product grid — every category/subcategory/catalogue
// page — shipped as an empty "Loading products…" shell with zero product
// links in the HTML search engines actually see. Isolating the hook in this
// inert (renders null) child means only this sync, not the grid, is gated.
function UrlFilterSync({ onSync }: { onSync: (v: UrlFilters) => void }) {
  const searchParams = useSearchParams();
  useEffect(() => {
    onSync({
      cat: searchParams.get('cat'),
      sub: searchParams.get('sub'),
      brand: searchParams.get('brand'),
      uc: searchParams.get('uc'),
    });
    // Intentionally mount-only: this reconciles state with whatever query
    // string the page loaded with, once, after hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

interface Props {
  categories: Category[];
  /** Every product on /catalogue; only the category's own on category pages. */
  products: Product[];
  /** Products per category across the whole site, for the sidebar. */
  counts: Record<string, number>;
  brands?: Pick<Brand, 'name' | 'slug'>[];
  useCases?: UseCaseOpt[];
  /** Slug pre-selected from the URL path (e.g. /catalogue/chemical-pumps). */
  initialCat?: string | null;
  /** Slug pre-selected from the URL path (e.g. /catalogue/chemical-pumps/monoblock). */
  initialSub?: string | null;
  /** Use h2 when the server page already renders an h1 (category/subcategory routes). */
  titleAs?: 'h1' | 'h2';
}

export default function CatalogueClient({ categories, products: allProducts, counts, brands, useCases = [], initialCat, initialSub, titleAs = 'h1' }: Props) {
  const router = useRouter();

  const [cat, setCat] = useState<string | null>(initialCat ?? null);
  const [sub, setSub] = useState<string | null>(initialSub ?? null);
  const [brand, setBrand] = useState<string | null>(null);
  const [uc, setUc] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const activeFilterCount = [cat, sub, brand, uc].filter(Boolean).length;

  // Skip the very first render so we don't trigger a spurious navigation on mount.
  const isInitialRender = useRef(true);

  useEffect(() => {
    if (isInitialRender.current) {
      isInitialRender.current = false;
      return;
    }
    // Build a clean path-based URL: /catalogue/[cat]/[sub]
    let path = '/catalogue';
    if (cat) path += `/${cat}`;
    if (sub) path += `/${sub}`;
    // Brand and use-case stay as query params (they are UI-only filters, not pages).
    const params = new URLSearchParams();
    if (brand) params.set('brand', brand);
    if (uc) params.set('uc', uc);
    router.replace(path + (params.toString() ? '?' + params.toString() : ''), { scroll: false });
  }, [cat, sub, brand, uc, router]);

  // initialCat/initialSub (from the URL path on category/subcategory routes)
  // take priority over query params — brand/uc are always query-only.
  const handleUrlSync = ({ cat: c, sub: s, brand: b, uc: u }: UrlFilters) => {
    if (!initialCat && c) setCat(c);
    if (!initialSub && s) setSub(s);
    if (b) setBrand(b);
    if (u) setUc(u);
  };

  const catObj = cat ? categories.find(c => c.slug === cat) : null;
  const subs: FlatSubCategory[] = catObj?.subs ?? [];
  const subObj = sub ? subs.find(s => s.slug === sub) : null;

  let baseProducts = allProducts.filter(p =>
    (!cat || p.cat === cat) &&
    (!sub || p.sub === sub)
  );
  if (q.trim()) {
    const qLow = q.toLowerCase();
    baseProducts = baseProducts.filter(p => (p.name + ' ' + p.desc + ' ' + p.subName).toLowerCase().includes(qLow));
  }

  const products = baseProducts.filter(p =>
    (!brand || p.brand?.toLowerCase() === brand.toLowerCase()) &&
    (!uc || p.ucSlugs?.includes(uc))
  );

  const brandSource = brands && brands.length > 0 ? brands : BRANDS;
  const brandsInUse = brandSource.filter(b => baseProducts.some(p => p.brand?.toLowerCase() === b.slug.toLowerCase()));
  const ucsInUse = useCases.filter(u => baseProducts.some(p => p.ucSlugs?.includes(u.slug)));

  const catName = (slug: string) => categories.find(c => c.slug === slug)?.name ?? slug;
  const catProdCount = (slug: string) => counts[slug] ?? 0;
  const totalCount = Object.values(counts).reduce((sum, n) => sum + n, 0);
  // A category page only has its own products, so picking another one in the
  // sidebar has nothing to show until that page arrives.
  const pending = !!initialCat && cat !== initialCat;
  const subProdCount = (catSlug: string, subSlug: string) => allProducts.filter(p => p.cat === catSlug && p.sub === subSlug).length;

  // Card-view categories show one card per group; picking a group, searching or
  // filtering goes back to a product list. Empty groups are left out.
  const shownCats = categories.filter(c => catProdCount(c.slug) > 0);
  const showCategoryCards = !pending && !cat && !q.trim() && !brand && !uc && shownCats.length > 0;
  const cardView = !!cat && CARD_VIEW_CATEGORIES.includes(cat);
  const shownSubs = cardView ? subs.filter(s => s.slug === sub || subProdCount(cat!, s.slug) > 0) : subs;
  const showCards = !pending && cardView && !sub && !q.trim() && !brand && !uc && shownSubs.length > 0;
  // Products that belong to no group would otherwise be unreachable here.
  const listed = showCategoryCards || pending
    ? []
    : showCards
      ? products.filter(p => !subs.some(s => s.slug === p.sub))
      : products;

  const title = subObj ? subObj.name : (catObj ? catObj.name : (showCategoryCards ? 'Product categories' : 'All products'));
  const subtitle = subObj?.blurb
    || (catObj ? catObj.teaser : 'Browse the full Hirani Marketing Combines catalogue — pumps, water systems, fountains, pressure washers, hydraulics and spares.');

  const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://hiranimarketingcombines.in';
  const itemListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: title,
    description: subtitle,
    itemListElement: showCategoryCards
      ? shownCats.map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE}/catalogue/${c.slug}`,
        }))
      : products.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE}/product/${p.slug}`,
        })),
  };

  return (
    <>
      <Suspense fallback={null}>
        <UrlFilterSync onSync={handleUrlSync} />
      </Suspense>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(itemListSchema) }} />
      {titleAs !== 'h2' && (
        <section className="list-head">
          <div className="container">
            <nav className="crumb">
              <Link href="/">Home</Link>
              {cat && (
                <><span>/</span><Link href="/catalogue">Products</Link></>
              )}
              {cat && sub && (
                <><span>/</span><Link href={`/catalogue/${cat}`}>{catName(cat)}</Link></>
              )}
            </nav>
            <h1 style={{ fontSize: 'clamp(28px,3.4vw,40px)', marginTop: 8 }}>{title}</h1>
            <p style={{ color: 'var(--slate)', fontSize: 16, marginTop: 8, maxWidth: 600, whiteSpace: 'pre-line' }}>{subtitle}</p>
          </div>
        </section>
      )}

      <section className="section" style={{ paddingTop: 12 }}>
        <div className="container">
          <div className="list-layout">
            {/* FILTER RAIL — desktop sidebar */}
            <aside className="filter-rail">
              <div className="fgroup">
                <h4>Categories</h4>
                <button className={`filter-link${!cat ? ' on' : ''}`} onClick={() => { setCat(null); setSub(null); }}>
                  All products <span>{totalCount}</span>
                </button>
                {categories.map(c => (
                  <button
                    key={c.slug}
                    className={`filter-link${cat === c.slug ? ' on' : ''}`}
                    onClick={() => { setCat(c.slug); setSub(null); }}
                  >
                    {c.name} <span>{catProdCount(c.slug)}</span>
                  </button>
                ))}
              </div>

              {cat && subs.length > 0 && (
                <div className="fgroup">
                  <h4>{catName(cat)} types</h4>
                  <button className={`filter-link${!sub ? ' on' : ''}`} onClick={() => setSub(null)}>
                    All {catName(cat)} <span>{catProdCount(cat)}</span>
                  </button>
                  {shownSubs.map(s => (
                    <button
                      key={s.slug}
                      className={`filter-link${sub === s.slug ? ' on' : ''}`}
                      onClick={() => setSub(s.slug)}
                    >
                      {s.name} <span>{subProdCount(cat, s.slug)}</span>
                    </button>
                  ))}
                </div>
              )}

              {brandsInUse.length > 0 && (
                <div className="fgroup">
                  <h4>Brand</h4>
                  <button className={`filter-link${!brand ? ' on' : ''}`} onClick={() => setBrand(null)}>
                    All brands <span>{baseProducts.length}</span>
                  </button>
                  {brandsInUse.map(b => (
                    <button
                      key={b.slug}
                      className={`filter-link${brand === b.slug ? ' on' : ''}`}
                      onClick={() => setBrand(b.slug)}
                    >
                      {b.name} <span>{baseProducts.filter(p => p.brand?.toLowerCase() === b.slug.toLowerCase()).length}</span>
                    </button>
                  ))}
                </div>
              )}

              {ucsInUse.length > 0 && (
                <div className="fgroup">
                  <h4>Use case</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {ucsInUse.map(u => {
                      const on = uc === u.slug;
                      return (
                        <button
                          key={u.slug}
                          onClick={() => setUc(on ? null : u.slug)}
                          style={{
                            padding: '6px 13px', borderRadius: 999, fontSize: 12.5, fontWeight: 600,
                            cursor: 'pointer', transition: 'all .15s', fontFamily: 'inherit',
                            background: on ? 'var(--navy)' : '#f1f5f9',
                            color: on ? '#fff' : '#475569',
                            border: `1.5px solid ${on ? 'var(--navy)' : 'transparent'}`,
                          }}
                        >
                          {u.name} <span style={{ opacity: 0.65 }}>{baseProducts.filter(p => p.ucSlugs?.includes(u.slug)).length}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <a className="btn btn-primary btn-sm" href={WA} target="_blank" rel="noopener noreferrer" style={{ width: '100%', justifyContent: 'center' }}>
                Enquire on WhatsApp
              </a>
            </aside>

            {/* MAIN */}
            <div style={{ minWidth: 0 }}>
              <div className="sticky-mobile-header">
                <div className="list-toolbar">
                  <span className="lt-count desktop-only">
                    {pending ? null : showCategoryCards
                      ? <><b>{shownCats.length}</b> categories · {products.length} products</>
                      : <><b>{products.length}</b> products</>}
                  </span>
                  <div className="searchbox">
                    <IconSearch />
                    <input type="text" placeholder="Search products…" value={q} onChange={e => setQ(e.target.value)} />
                  </div>
                  <button className="filter-toggle" onClick={() => setDrawerOpen(true)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 6 }}><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>
                    Filters
                    {activeFilterCount > 0 && <span className="filter-badge" />}
                  </button>
                </div>

                {/* Mobile categories removed */}
              </div>

              {!pending && cat && shownSubs.length > 0 && !showCards && (
                <div className="chips-row desktop-only">
                  <button className={`fchip${!sub ? ' on' : ''}`} onClick={() => setSub(null)}>All {catName(cat)}</button>
                  {shownSubs.map(s => (
                    <button key={s.slug} className={`fchip${sub === s.slug ? ' on' : ''}`} onClick={() => setSub(s.slug)}>
                      {s.name}
                    </button>
                  ))}
                </div>
              )}

              {showCategoryCards && (
                <div className="cat6-grid">
                  {shownCats.map(c => (
                    <SubCategoryCard
                      key={c.slug}
                      href={`/catalogue/${c.slug}`}
                      name={c.name}
                      imageUrl={c.imageUrl || allProducts.find(p => p.cat === c.slug && p.images.length > 0)?.images[0].url}
                      count={catProdCount(c.slug)}
                    />
                  ))}
                </div>
              )}

              {showCards && (
                <div className="cat6-grid" style={{ marginBottom: listed.length > 0 ? 24 : 0 }}>
                  {shownSubs.map(s => (
                    <SubCategoryCard
                      key={s.slug}
                      href={`/catalogue/${cat}/${s.slug}`}
                      name={s.name}
                      // Until a card photo is uploaded, borrow one from a product in the group.
                      imageUrl={s.imageUrl || allProducts.find(p => p.cat === cat && p.sub === s.slug && p.images.length > 0)?.images[0].url}
                      count={subProdCount(cat!, s.slug)}
                    />
                  ))}
                </div>
              )}

              {listed.length > 0 ? (
                <div className="prod-grid">
                  {listed.map(p => <ProductCard key={p.slug} p={p} />)}
                </div>
              ) : pending ? (
                <div className="empty">Loading products…</div>
              ) : !showCards && !showCategoryCards && (
                <div className="empty">No products match — try another search or category.</div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* MOBILE FILTER DRAWER */}
      {drawerOpen && createPortal(
        <>
          {/* Backdrop */}
          <div
            onClick={() => setDrawerOpen(false)}
            style={{ position: 'fixed', inset: 0, background: 'rgba(10,10,30,0.5)', zIndex: 1000 }}
          />
          {/* Drawer */}
          <div style={{
            position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 1001,
            background: '#fff', borderRadius: '20px 20px 0 0',
            height: '88vh', maxHeight: '88vh', display: 'flex', flexDirection: 'column',
            boxShadow: '0 -8px 40px rgba(0,0,0,0.2)',
            animation: 'drawerUp 0.28s cubic-bezier(0.4,0,0.2,1)',
          }}>
            {/* Handle */}
            <div style={{ width: 40, height: 4, background: '#e2e8f0', borderRadius: 2, margin: '14px auto 0', flexShrink: 0 }} />
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px 14px', borderBottom: '1px solid #e8eaf0', flexShrink: 0 }}>
              <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--navy)', fontFamily: 'var(--font-head)' }}>
                Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
              </span>
              <button onClick={() => setDrawerOpen(false)} style={{ background: 'none', border: 'none', fontSize: 22, color: '#94a3b8', cursor: 'pointer', padding: '4px', lineHeight: 1 }}>✕</button>
            </div>
            {/* Body */}
            <div style={{ overflowY: 'auto', padding: '20px 20px 8px', flex: 1 }}>
              <div style={{ borderBottom: '1px solid #e8eaf0', paddingBottom: 16, marginBottom: 16 }}>
                <div style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: '#94a3b8', marginBottom: 10, fontFamily: 'var(--font-head)', fontWeight: 800 }}>Categories</div>
                <button className={`filter-link${!cat ? ' on' : ''}`} onClick={() => { setCat(null); setSub(null); }}>All products <span>{totalCount}</span></button>
                {categories.map(c => (
                  <button key={c.slug} className={`filter-link${cat === c.slug ? ' on' : ''}`} onClick={() => { setCat(c.slug); setSub(null); }}>
                    {c.name} <span>{catProdCount(c.slug)}</span>
                  </button>
                ))}
              </div>
              {cat && subs.length > 0 && (
                <div style={{ borderBottom: '1px solid #e8eaf0', paddingBottom: 16, marginBottom: 16 }}>
                  <div style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: '#94a3b8', marginBottom: 10, fontFamily: 'var(--font-head)', fontWeight: 800 }}>{catName(cat)} Types</div>
                  <button className={`filter-link${!sub ? ' on' : ''}`} onClick={() => setSub(null)}>All {catName(cat)} <span>{catProdCount(cat)}</span></button>
                  {shownSubs.map(s => (
                    <button key={s.slug} className={`filter-link${sub === s.slug ? ' on' : ''}`} onClick={() => setSub(s.slug)}>
                      {s.name} <span>{subProdCount(cat, s.slug)}</span>
                    </button>
                  ))}
                </div>
              )}
              {brandsInUse.length > 0 && (
                <div style={{ borderBottom: '1px solid #e8eaf0', paddingBottom: 16, marginBottom: 16 }}>
                  <div style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: '#94a3b8', marginBottom: 10, fontFamily: 'var(--font-head)', fontWeight: 800 }}>Brand</div>
                  <button className={`filter-link${!brand ? ' on' : ''}`} onClick={() => setBrand(null)}>All brands <span>{baseProducts.length}</span></button>
                  {brandsInUse.map(b => (
                    <button key={b.slug} className={`filter-link${brand === b.slug ? ' on' : ''}`} onClick={() => setBrand(b.slug)}>
                      {b.name} <span>{baseProducts.filter(p => p.brand?.toLowerCase() === b.slug.toLowerCase()).length}</span>
                    </button>
                  ))}
                </div>
              )}
              {ucsInUse.length > 0 && (
                <div style={{ paddingBottom: 16, marginBottom: 16 }}>
                  <div style={{ fontSize: 11, letterSpacing: '.1em', textTransform: 'uppercase', color: '#94a3b8', marginBottom: 10, fontFamily: 'var(--font-head)', fontWeight: 800 }}>Use case</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {ucsInUse.map(u => {
                      const on = uc === u.slug;
                      return (
                        <button
                          key={u.slug}
                          onClick={() => setUc(on ? null : u.slug)}
                          style={{
                            padding: '7px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600,
                            cursor: 'pointer', fontFamily: 'inherit',
                            background: on ? 'var(--navy)' : '#f1f5f9',
                            color: on ? '#fff' : '#475569',
                            border: `1.5px solid ${on ? 'var(--navy)' : 'transparent'}`,
                          }}
                        >
                          {u.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            {/* Footer */}
            <div style={{ padding: '16px 20px', borderTop: '1px solid #e8eaf0', display: 'flex', gap: 12, flexShrink: 0 }}>
              <button
                onClick={() => { setCat(null); setSub(null); setBrand(null); setUc(null); }}
                style={{ flex: 1, background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 8, padding: 13, fontSize: 14, fontWeight: 700, color: '#64748b', cursor: 'pointer', fontFamily: 'inherit' }}
              >Clear all</button>
              <button
                onClick={() => setDrawerOpen(false)}
                style={{ flex: 2, background: 'var(--navy)', border: 'none', borderRadius: 8, padding: 13, fontSize: 14, fontWeight: 700, color: '#fff', cursor: 'pointer', fontFamily: 'inherit' }}
              >Show {products.length} products</button>
            </div>
          </div>
        </>,
        document.body
      )}
    </>
  );
}
