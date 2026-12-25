/**
 * Pure Markdown/HTML helpers shared by the rich-text product description
 * editor (HTML <-> Markdown) and plain-text storefront surfaces (cards, PDF,
 * SEO metadata, JSON-LD).
 */

export function isSafeHref(href: string): boolean {
  const s = href.trim();
  if (!s) return false;
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  return /^(https?:|mailto:|tel:)/i.test(s);
}

/**
 * Normalizes user-entered URLs in the editor link popover. Bare domains like
 * `www.example.com` or `example.com/path` get `https://` prepended. Unsafe
 * schemes (`javascript:`, `data:`, etc.) return `''`.
 */
export function normalizeHref(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (s.startsWith('/') && !s.startsWith('//')) return s;
  if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
  // Block explicit unsupported schemes like javascript:, data:, vbscript:
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(s)) return `https://${s}`;
  return '';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Converts inline Markdown spans (`**bold**`, `*italic*`, `` `code` ``, `[text](url)`) to HTML. */
function inlineMarkdownToHtml(raw: string): string {
  const tokens: string[] = [];
  const hold = (html: string) => {
    const idx = tokens.length;
    tokens.push(html);
    return `\u0000TOK${idx}\u0000`;
  };

  let s = raw;

  // 1. Protect inline code spans first so markers inside backticks stay literal.
  s = s.replace(/`([^`\n]+)`/g, (_, code: string) =>
    hold(`<code>${escapeHtml(code)}</code>`)
  );

  // 2. Protect Markdown links before emphasis parsing (URLs often contain `_`).
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) => {
    const trimmed = url.trim();
    if (!isSafeHref(trimmed)) return escapeHtml(label);
    const inner = formatInlineText(label);
    if (trimmed.startsWith('/')) {
      return hold(`<a href="${escapeHtml(trimmed)}">${inner}</a>`);
    }
    return hold(
      `<a href="${escapeHtml(trimmed)}" target="_blank" rel="noopener noreferrer">${inner}</a>`
    );
  });

  s = formatInlineText(s);
  return s.replace(/\u0000TOK(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] ?? '');
}

function formatInlineText(raw: string): string {
  let s = escapeHtml(raw);
  // Bold (**text** or __text__)
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/__(.+?)__/g, '<strong>$1</strong>');
  // Italic (*text* or _text_) without matching underscores inside words
  s = s.replace(/(?<!\*)\*(?!\s)(.+?)(?<!\s)\*(?!\*)/g, '<em>$1</em>');
  s = s.replace(/(?<![\w])_(?!\s)([^_]+?)(?<!\s)_(?![\w])/g, '<em>$1</em>');
  return s;
}

/**
 * Converts Markdown description text into clean HTML for the WYSIWYG editor.
 * Supports headings (H2/H3), bullet lists, ordered lists, blockquotes,
 * paragraphs, line breaks, bold, italic, inline code, and links.
 */
export function markdownToHtml(md: string): string {
  const src = (md ?? '').replace(/\r\n/g, '\n').trim();
  if (!src) return '';

  const lines = src.split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Blank line separator
    if (!line.trim()) {
      i++;
      continue;
    }

    // Headings (# / ## / ###)
    const hMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length <= 2 ? 'h2' : 'h3';
      out.push(`<${level}>${inlineMarkdownToHtml(hMatch[2].trim())}</${level}>`);
      i++;
      continue;
    }

    // Blockquote (> ...)
    if (/^>\s?/.test(line)) {
      const qLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        qLines.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      const qHtml = qLines
        .map(l => (l.trim() ? inlineMarkdownToHtml(l) : ''))
        .join('<br>');
      out.push(`<blockquote>${qHtml}</blockquote>`);
      continue;
    }

    // Unordered list (- item or * item)
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(`<li>${inlineMarkdownToHtml(lines[i].replace(/^\s*[-*+]\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list (1. item)
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(`<li>${inlineMarkdownToHtml(lines[i].replace(/^\s*\d+[.)]\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Regular paragraph (stop at blank line or next block construct)
    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^#{1,6}\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i])
    ) {
      pLines.push(lines[i]);
      i++;
    }
    out.push(`<p>${pLines.map(inlineMarkdownToHtml).join('<br>')}</p>`);
  }

  return out.join('');
}

/**
 * Strips Markdown formatting into clean plain text for summaries, SEO meta
 * descriptions, JSON-LD `Product.description`, PDF brochures, and chat context.
 */
export function stripMarkdown(md: string | null | undefined): string {
  if (!md) return '';
  return md
    .replace(/\r\n/g, '\n')
    // Links & images: keep readable label
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    // Headings & blockquotes
    .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
    .replace(/^[ \t]{0,3}>[ \t]?/gm, '')
    // Bullet / numbered list markers -> readable bullet or clean text
    .replace(/^[ \t]*[-*+][ \t]+/gm, '• ')
    .replace(/^[ \t]*(\d+)[.)][ \t]+/gm, '$1. ')
    // Inline formatting
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/(?<!\*)\*(?!\s)(.+?)(?<!\s)\*(?!\*)/g, '$1')
    .replace(/(?<![\w])_(?!\s)([^_]+?)(?<!\s)_(?![\w])/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
