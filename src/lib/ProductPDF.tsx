import { Document, Page, Text, View, Image, Link, StyleSheet, Font } from '@react-pdf/renderer';
import path from 'path';
import fs from 'fs';
import type { Product } from './data';
import { CONTACT, WA } from './data';
import { pdfImage } from './img';
import { parseDescription, type DescBlock } from './pdfText';

const LOGO_MARK     = 'data:image/png;base64,' + fs.readFileSync(path.join(process.cwd(), 'public', 'logo-mark.png')).toString('base64');
const LOGO_WORDMARK = 'data:image/png;base64,' + fs.readFileSync(path.join(process.cwd(), 'public', 'logo-wordmark.png')).toString('base64');

// The same two typefaces as the website. Manrope has no italic, so italic text
// reuses the upright file instead of failing to resolve.
const font = (file: string) => path.join(process.cwd(), 'public', 'fonts', file);
Font.register({
  family: 'Manrope',
  fonts: [
    { src: font('Manrope-400.ttf'), fontWeight: 400 },
    { src: font('Manrope-400.ttf'), fontWeight: 400, fontStyle: 'italic' },
    { src: font('Manrope-600.ttf'), fontWeight: 600 },
    { src: font('Manrope-700.ttf'), fontWeight: 700 },
    { src: font('Manrope-700.ttf'), fontWeight: 700, fontStyle: 'italic' },
  ],
});
Font.register({
  family: 'Sora',
  fonts: [
    { src: font('Sora-600.ttf'), fontWeight: 600 },
    { src: font('Sora-700.ttf'), fontWeight: 700 },
  ],
});
// By default react-pdf splits words across lines ("instal-lations").
Font.registerHyphenationCallback(word => [word]);

const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://hiranimarketingcombines.in').replace(/\/$/, '');

// Mirrors the colour tokens in globals.css.
const NAVY   = '#1e1d5c';
const ORANGE = '#fa5a22';
const INK    = '#1b1b29';
const SLATE  = '#5a5a6b';
const MUTED  = '#8a8a99';
const LINE   = '#e9e8ee';
const PAPER  = '#f6f5f8';
const WHITE  = '#ffffff';
const GREEN  = '#1faa53';

const head = { fontFamily: 'Sora', fontWeight: 700 } as const;

const s = StyleSheet.create({
  // The vertical padding applies to every page, so content that flows onto a
  // second page never touches the edge or runs under the footer.
  page: { fontFamily: 'Manrope', color: SLATE, backgroundColor: WHITE, paddingTop: 46, paddingBottom: 58, paddingHorizontal: 40 },

  accent:       { position: 'absolute', top: 0, left: 0, right: 0, height: 6, flexDirection: 'row' },
  accentNavy:   { flex: 1, backgroundColor: NAVY },
  accentOrange: { width: 150, backgroundColor: ORANGE },

  /* ── HEADER (first page) ── */
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: -20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: LINE,
  },
  logoRow:       { flexDirection: 'row', alignItems: 'center', gap: 9 },
  logoMark:      { width: 40, height: 39 },
  logoWordmark:  { width: 123, height: 28 },
  tagline:       { fontSize: 7.5, color: MUTED, marginTop: 6 },
  headerContact: { alignItems: 'flex-end' },
  headerPhone:   { ...head, fontSize: 13, color: NAVY, textDecoration: 'none' },
  headerLine:    { fontSize: 8, color: SLATE, marginTop: 3, textDecoration: 'none' },

  /* ── RUNNING HEADER (later pages) ── */
  running:     { position: 'absolute', top: 20, left: 40, right: 40 },
  runningText: { fontSize: 7.5, fontWeight: 600, color: MUTED },

  /* ── TITLE + HERO ── */
  eyebrow:     { fontSize: 7.5, fontWeight: 700, color: ORANGE, letterSpacing: 1.3, marginTop: 18 },
  productName: { ...head, fontSize: 21, color: NAVY, lineHeight: 1.25, marginTop: 5 },
  hero:        { flexDirection: 'row', gap: 16, marginTop: 14 },
  heroImgBox:  { width: 280, height: 280, padding: 10, borderWidth: 1, borderColor: LINE, borderRadius: 10 },
  heroInfo:    { flex: 1, gap: 8 },
  image:       { width: '100%', height: '100%', objectFit: 'contain' },
  noImgTxt:    { fontSize: 9, color: MUTED, textAlign: 'center', marginTop: 125 },

  priceBox:   { flex: 1, padding: 16, backgroundColor: NAVY, borderRadius: 10, justifyContent: 'center' },
  priceLabel: { fontSize: 7, fontWeight: 700, color: ORANGE, letterSpacing: 1.3 },
  priceValue: { ...head, fontSize: 20, color: WHITE, marginTop: 5 },
  priceNote:  { fontSize: 8.5, color: '#c9c8e0', lineHeight: 1.55, marginTop: 8 },
  brandName:  { ...head, fontSize: 10, color: WHITE, marginTop: 3 },
  brandBlock: { marginTop: 14, paddingTop: 11, borderTopWidth: 1, borderTopColor: '#3b3a7a' },

  button:        { paddingVertical: 10, borderRadius: 7, textDecoration: 'none' },
  buttonText:    { fontSize: 9, fontWeight: 700, color: WHITE, textAlign: 'center' },
  buttonOutline: { paddingVertical: 9, borderRadius: 7, borderWidth: 1, borderColor: LINE, textDecoration: 'none' },
  outlineText:   { fontSize: 9, fontWeight: 700, color: NAVY, textAlign: 'center' },

  /* ── SECTIONS ── */
  section: { marginTop: 22 },
  secRow:  { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  secBar:  { width: 3, height: 13, backgroundColor: ORANGE, borderRadius: 2, marginRight: 8 },
  secHead: { ...head, fontSize: 11, color: NAVY },

  para:     { fontSize: 9.5, lineHeight: 1.65, marginBottom: 7 },
  subHead:  { ...head, fontWeight: 600, fontSize: 10, color: NAVY, marginTop: 5, marginBottom: 6 },
  listItem: { flexDirection: 'row', marginBottom: 4 },
  marker:   { width: 15, fontSize: 9.5, fontWeight: 700, color: ORANGE, lineHeight: 1.65 },
  listText: { flex: 1, fontSize: 9.5, lineHeight: 1.65 },
  bold:     { fontWeight: 700, color: INK },
  italic:   { fontStyle: 'italic' },

  // Each row draws its own sides so the table stays boxed when it breaks over a page.
  specRow:   { flexDirection: 'row', borderColor: LINE, borderLeftWidth: 1, borderRightWidth: 1, borderBottomWidth: 1 },
  specFirst: { borderTopWidth: 1, borderTopLeftRadius: 7, borderTopRightRadius: 7 },
  specLast:  { borderBottomLeftRadius: 7, borderBottomRightRadius: 7 },
  specKey:   { width: '34%', backgroundColor: PAPER, paddingVertical: 7, paddingHorizontal: 11, fontSize: 8.5, lineHeight: 1.4, fontWeight: 700, color: NAVY },
  specVal:   { flex: 1, paddingVertical: 7, paddingHorizontal: 11, fontSize: 8.5, lineHeight: 1.4, color: INK },

  galleryRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  galleryBox: { width: 165, height: 165, padding: 6, borderWidth: 1, borderColor: LINE, borderRadius: 8 },

  /* ── CLOSING CONTACT BAND ── */
  cta:        { marginTop: 14, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: PAPER, borderRadius: 10, borderLeftWidth: 4, borderLeftColor: ORANGE },
  ctaTitle:   { ...head, fontSize: 12.5, color: NAVY },
  ctaRow:     { flexDirection: 'row', marginTop: 8, gap: 22 },
  ctaLabel:   { fontSize: 6.5, fontWeight: 700, color: ORANGE, letterSpacing: 1.1, marginBottom: 3 },
  ctaValue:   { fontSize: 9, fontWeight: 700, color: NAVY, textDecoration: 'none' },
  ctaAddress: { fontSize: 8, marginTop: 8 },

  /* ── FOOTER ── */
  footer: {
    position: 'absolute', bottom: 20, left: 40, right: 40,
    borderTopWidth: 1, borderTopColor: LINE, paddingTop: 9,
    flexDirection: 'row', justifyContent: 'space-between',
  },
  footText: { fontSize: 7.5, color: MUTED },
});

function DescriptionBlock({ block }: { block: DescBlock }) {
  const runs = block.runs.map((r, i) => (
    <Text key={i} style={[r.bold ? s.bold : {}, r.italic ? s.italic : {}]}>{r.text}</Text>
  ));
  if (block.type === 'heading') return <Text style={s.subHead} minPresenceAhead={40}>{runs}</Text>;
  if (block.type === 'item') {
    return (
      <View style={s.listItem} wrap={false}>
        <Text style={s.marker}>{block.marker}</Text>
        <Text style={s.listText}>{runs}</Text>
      </View>
    );
  }
  // A line ending in ":" introduces a list, so keep it off the foot of a page.
  const isLeadIn = block.runs.map(r => r.text).join('').trimEnd().endsWith(':');
  return <Text style={s.para} minPresenceAhead={isLeadIn ? 40 : 0}>{runs}</Text>;
}

/** Keeps a section heading on the same page as the first thing under it. */
function Section({ title, first, children }: { title: string; first: React.ReactNode; children?: React.ReactNode }) {
  return (
    <View style={s.section}>
      <View wrap={false}>
        <View style={s.secRow}>
          <View style={s.secBar} />
          <Text style={s.secHead}>{title}</Text>
        </View>
        {first}
      </View>
      {children}
    </View>
  );
}

export function ProductPDF({ product: p }: { product: Product }) {
  const [mainImg, ...moreImgs] = (p.images ?? []).map(img => pdfImage(img.url));
  const brand = p.brand ? p.brandName ?? p.brand : '';
  const description = parseDescription(p.desc);

  const ownSpecs = Object.entries(p.specs ?? {}).filter(([, v]) => v);
  const ownKeys = new Set(ownSpecs.map(([k]) => k.trim().toLowerCase()));
  const specRows = [
    ...[
      ['Category',     p.catName || p.cat],
      ['Product type', p.subName],
      ['Brand',        brand],
    ].filter(([k, v]) => v && !ownKeys.has(k.toLowerCase())),
    ...ownSpecs,
  ] as [string, string][];
  const specRow = ([k, v]: [string, string], i: number) => (
    <View
      key={k}
      style={[s.specRow, i === 0 ? s.specFirst : {}, i === specRows.length - 1 ? s.specLast : {}]}
      wrap={false}
    >
      <Text style={s.specKey}>{k}</Text>
      <Text style={s.specVal}>{v}</Text>
    </View>
  );

  const productUrl = `${SITE}/product/${p.slug}`;
  const whatsappUrl = WA + encodeURIComponent(p.name);
  const siteLabel = SITE.replace(/^https?:\/\//, '');

  const galleryRows: string[][] = [];
  for (let i = 0; i < moreImgs.length; i += 3) galleryRows.push(moreImgs.slice(i, i + 3));
  const galleryRow = (row: string[], i: number) => (
    <View key={i} style={s.galleryRow} wrap={false}>
      {row.map((url, j) => (
        <View key={j} style={s.galleryBox}><Image src={url} style={s.image} /></View>
      ))}
    </View>
  );

  return (
    <Document title={`${p.name} — Hirani Marketing Combines`} author="Hirani Marketing Combines">
      <Page size="A4" style={s.page}>

        <View style={s.accent} fixed>
          <View style={s.accentNavy} />
          <View style={s.accentOrange} />
        </View>
        <View style={s.running} fixed>
          <Text style={s.runningText} render={({ pageNumber }) => (pageNumber > 1 ? p.name : '')} />
        </View>

        {/* ── HEADER ── */}
        <View style={s.header}>
          <View>
            <View style={s.logoRow}>
              <Image src={LOGO_MARK} style={s.logoMark} />
              <Image src={LOGO_WORDMARK} style={s.logoWordmark} />
            </View>
            <Text style={s.tagline}>Pumps · Water Systems · Industrial Equipment · Est. {CONTACT.since}</Text>
          </View>

          <View style={s.headerContact}>
            <Link src={CONTACT.phoneHref} style={s.headerPhone}>{CONTACT.phone}</Link>
            <Link src={`mailto:${CONTACT.email}`} style={s.headerLine}>{CONTACT.email}</Link>
            <Link src={SITE} style={s.headerLine}>{siteLabel}</Link>
          </View>
        </View>

        {/* ── TITLE + HERO ── */}
        <Text style={s.eyebrow}>{[p.catName, p.subName].filter(Boolean).join('  /  ').toUpperCase()}</Text>
        <Text style={s.productName}>{p.name}</Text>

        <View style={s.hero} wrap={false}>
          <View style={s.heroImgBox}>
            {mainImg
              ? <Image src={mainImg} style={s.image} />
              : <Text style={s.noImgTxt}>No image available</Text>}
          </View>

          <View style={s.heroInfo}>
            <View style={s.priceBox}>
              <Text style={s.priceLabel}>{p.price ? 'STARTING FROM' : 'PRICING'}</Text>
              <Text style={s.priceValue}>
                {p.price ? `₹${p.price.toLocaleString('en-IN')}` : 'On request'}
              </Text>
              <Text style={s.priceNote}>
                Prices vary by capacity, material and specification. Contact us for a confirmed quote before ordering.
              </Text>
              {brand ? (
                <View style={s.brandBlock}>
                  <Text style={s.priceLabel}>BRAND</Text>
                  <Text style={s.brandName}>{brand}</Text>
                </View>
              ) : null}
            </View>
            <Link src={whatsappUrl} style={[s.button, { backgroundColor: GREEN }]}>
              <Text style={s.buttonText}>Enquire on WhatsApp</Text>
            </Link>
            <Link src={CONTACT.phoneHref} style={[s.button, { backgroundColor: ORANGE }]}>
              <Text style={s.buttonText}>Call to order</Text>
            </Link>
            <Link src={productUrl} style={s.buttonOutline}>
              <Text style={s.outlineText}>View on our website</Text>
            </Link>
          </View>
        </View>

        {description.length > 0 && (
          <Section title="About this product" first={<DescriptionBlock block={description[0]} />}>
            {description.slice(1).map((block, i) => <DescriptionBlock key={i} block={block} />)}
          </Section>
        )}

        {/* Two rows travel with the heading, so one never sits alone at a page foot. */}
        {specRows.length > 0 && (
          <Section title="Key specifications" first={specRows.slice(0, 2).map(specRow)}>
            {specRows.slice(2).map((row, i) => specRow(row, i + 2))}
          </Section>
        )}

        {galleryRows.length > 0 && (
          <Section title="Product images" first={galleryRow(galleryRows[0], 0)}>
            {galleryRows.slice(1).map((row, i) => galleryRow(row, i + 1))}
          </Section>
        )}

        {/* ── CONTACT ── */}
        <View style={s.cta} wrap={false}>
          <Text style={s.ctaTitle}>Need a quote or help choosing?</Text>
          <View style={s.ctaRow}>
            <View>
              <Text style={s.ctaLabel}>PHONE</Text>
              <Link src={CONTACT.phoneHref} style={s.ctaValue}>{CONTACT.phone}</Link>
            </View>
            <View>
              <Text style={s.ctaLabel}>WHATSAPP</Text>
              <Link src={whatsappUrl} style={s.ctaValue}>Message us</Link>
            </View>
            <View>
              <Text style={s.ctaLabel}>EMAIL</Text>
              <Link src={`mailto:${CONTACT.email}`} style={s.ctaValue}>{CONTACT.email}</Link>
            </View>
          </View>
          <Text style={s.ctaAddress}>{CONTACT.address}</Text>
        </View>

        {/* ── FOOTER ── */}
        <View style={s.footer} fixed>
          <Text style={s.footText}>Hirani Marketing Combines · Specifications subject to change without notice</Text>
          <Text style={s.footText} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>

      </Page>
    </Document>
  );
}
