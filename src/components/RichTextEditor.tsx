'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { isSafeHref, markdownToHtml, normalizeHref } from '@/lib/markdown';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  ul: boolean;
  ol: boolean;
  h2: boolean;
  h3: boolean;
  quote: boolean;
  link: boolean;
}

const EMPTY_FORMATS: ActiveFormats = {
  bold: false,
  italic: false,
  ul: false,
  ol: false,
  h2: false,
  h3: false,
  quote: false,
  link: false,
};

const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'BLOCKQUOTE']);

function wrapInlineMarker(text: string, marker: string): string {
  if (!text.trim()) return text;
  const m = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!m) return text;
  const [, lead, core, trail] = m;
  return `${lead}${marker}${core}${marker}${trail}`;
}

function closestTag(node: Node | null, stopAt: HTMLElement | null, tags: string[]): HTMLElement | null {
  let cur: Node | null = node;
  while (cur && cur !== stopAt) {
    if (cur.nodeType === Node.ELEMENT_NODE) {
      const el = cur as HTMLElement;
      if (tags.includes(el.tagName)) return el;
    }
    cur = cur.parentNode;
  }
  return null;
}

function serializeList(listEl: HTMLElement, ordered: boolean, depth: number): string {
  const indent = '  '.repeat(depth);
  const lines: string[] = [];
  let idx = 1;

  for (const child of Array.from(listEl.children)) {
    if (child.tagName === 'LI') {
      const li = child as HTMLElement;
      const inlineParts: string[] = [];
      const nestedParts: string[] = [];

      for (const n of Array.from(li.childNodes)) {
        if (n.nodeType === Node.ELEMENT_NODE) {
          const el = n as HTMLElement;
          if (el.tagName === 'UL') {
            nestedParts.push(serializeList(el, false, depth + 1));
            continue;
          }
          if (el.tagName === 'OL') {
            nestedParts.push(serializeList(el, true, depth + 1));
            continue;
          }
        }
        inlineParts.push(serializeNode(n, false));
      }

      const itemText = inlineParts
        .join('')
        .replace(/\n+$/g, '')
        .replace(/\n+/g, ' ')
        .trim();
      const bullet = ordered ? `${idx++}. ` : '- ';
      if (itemText || nestedParts.length) {
        lines.push(`${indent}${bullet}${itemText}`);
      }
      for (const nested of nestedParts) {
        if (nested.trimEnd()) lines.push(nested.trimEnd());
      }
    } else if (child.tagName === 'UL' || child.tagName === 'OL') {
      const nested = serializeList(child as HTMLElement, child.tagName === 'OL', depth + 1);
      if (nested.trimEnd()) lines.push(nested.trimEnd());
    }
  }

  return lines.join('\n') + (depth === 0 && lines.length ? '\n\n' : '');
}

function serializeNode(node: Node, inHeading: boolean): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '')
      .replace(/\u00A0/g, ' ')
      .replace(/\u200B/g, '')
      .replace(/\r?\n/g, ' ');
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return '';
  const el = node as HTMLElement;
  const tag = el.tagName;

  if (tag === 'BR') return '\n';
  if (tag === 'SCRIPT' || tag === 'STYLE') return '';

  const childrenStr = () =>
    Array.from(el.childNodes)
      .map(n => serializeNode(n, inHeading || /^H[1-6]$/.test(tag)))
      .join('');

  if (tag === 'STRONG' || tag === 'B') {
    const inner = childrenStr();
    return inHeading ? inner : wrapInlineMarker(inner, '**');
  }

  if (tag === 'EM' || tag === 'I') {
    return wrapInlineMarker(childrenStr(), '*');
  }

  if (tag === 'CODE') {
    return wrapInlineMarker(childrenStr(), '`');
  }

  if (tag === 'SPAN') {
    let out = childrenStr();
    const fw = el.style.fontWeight;
    const isBold = fw === 'bold' || fw === 'bolder' || (Number(fw) >= 600);
    if (isBold && !inHeading) out = wrapInlineMarker(out, '**');
    if (el.style.fontStyle === 'italic') out = wrapInlineMarker(out, '*');
    return out;
  }

  if (tag === 'A') {
    const href = (el.getAttribute('href') ?? '').trim();
    const inner = childrenStr();
    if (!isSafeHref(href)) return inner;
    const m = inner.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const lead = m?.[1] ?? '';
    const core = m?.[2]?.trim() || href;
    const trail = m?.[3] ?? '';
    return `${lead}[${core}](${href})${trail}`;
  }

  if (tag === 'H1' || tag === 'H2') {
    const text = childrenStr().replace(/\n+/g, ' ').trim();
    return text ? `## ${text}\n\n` : '';
  }

  if (tag === 'H3' || tag === 'H4' || tag === 'H5' || tag === 'H6') {
    const text = childrenStr().replace(/\n+/g, ' ').trim();
    return text ? `### ${text}\n\n` : '';
  }

  if (tag === 'UL') return serializeList(el, false, 0);
  if (tag === 'OL') return serializeList(el, true, 0);

  if (tag === 'BLOCKQUOTE') {
    const raw = childrenStr().replace(/\n+$/g, '').trim();
    if (!raw) return '';
    const quoted = raw
      .split('\n')
      .map(line => (line.trim() ? `> ${line.trim()}` : '>'))
      .join('\n');
    return `${quoted}\n\n`;
  }

  if (tag === 'P' || tag === 'DIV') {
    const hasBlockChild = Array.from(el.children).some(c => BLOCK_TAGS.has(c.tagName));
    if (hasBlockChild) {
      return childrenStr();
    }
    const text = childrenStr().replace(/\n+$/g, '').trim();
    return text ? `${text}\n\n` : '';
  }

  return childrenStr();
}

export function htmlToMarkdown(root: HTMLElement): string {
  const parts = Array.from(root.childNodes).map(n => serializeNode(n, false));
  return parts
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export default function RichTextEditor({ value, onChange, placeholder }: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastSyncedRef = useRef<string | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const activeAnchorRef = useRef<HTMLAnchorElement | null>(null);

  const [sourceMode, setSourceMode] = useState(false);
  const [formats, setFormats] = useState<ActiveFormats>(EMPTY_FORMATS);
  const isEmpty = !value.trim();

  const [showLinkBox, setShowLinkBox] = useState(false);
  const [linkText, setLinkText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');

  // Populate / resync visual editor when value changes externally (initial load or AI write)
  useEffect(() => {
    if (sourceMode) return;
    const el = editorRef.current;
    if (!el) return;
    if (lastSyncedRef.current === value) return;
    el.innerHTML = markdownToHtml(value);
    lastSyncedRef.current = value;
  }, [value, sourceMode]);

  const updateFormats = useCallback(() => {
    if (sourceMode) return;
    const el = editorRef.current;
    if (!el) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      setFormats(EMPTY_FORMATS);
      return;
    }
    const anchorNode = sel.anchorNode;
    setFormats({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      ul: document.queryCommandState('insertUnorderedList'),
      ol: document.queryCommandState('insertOrderedList'),
      h2: Boolean(closestTag(anchorNode, el, ['H1', 'H2'])),
      h3: Boolean(closestTag(anchorNode, el, ['H3', 'H4'])),
      quote: Boolean(closestTag(anchorNode, el, ['BLOCKQUOTE'])),
      link: Boolean(closestTag(anchorNode, el, ['A'])),
    });
  }, [sourceMode]);

  useEffect(() => {
    const onSelChange = () => updateFormats();
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, [updateFormats]);

  function emitChange() {
    const el = editorRef.current;
    if (!el) return;
    const md = htmlToMarkdown(el);
    lastSyncedRef.current = md;
    onChange(md);
    updateFormats();
  }

  function exec(command: string, commandVal?: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand(command, false, commandVal);
    emitChange();
  }

  function toggleBlock(tag: 'H2' | 'H3' | 'BLOCKQUOTE' | 'P') {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    const node = sel?.anchorNode ?? null;
    const isAlready =
      (tag === 'H2' && Boolean(closestTag(node, el, ['H1', 'H2']))) ||
      (tag === 'H3' && Boolean(closestTag(node, el, ['H3', 'H4']))) ||
      (tag === 'BLOCKQUOTE' && Boolean(closestTag(node, el, ['BLOCKQUOTE'])));

    document.execCommand('formatBlock', false, isAlready ? 'P' : tag);
    emitChange();
  }

  function clearFormatting() {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    document.execCommand('removeFormat');
    document.execCommand('unlink');
    document.execCommand('formatBlock', false, 'P');
    emitChange();
  }

  function openLinkBox() {
    const el = editorRef.current;
    if (!el) return;
    const sel = window.getSelection();
    let existingAnchor: HTMLAnchorElement | null = null;
    if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      existingAnchor = closestTag(sel.anchorNode, el, ['A']) as HTMLAnchorElement | null;
      activeAnchorRef.current = existingAnchor;
      if (existingAnchor) {
        setLinkText(existingAnchor.textContent ?? '');
        setLinkUrl(existingAnchor.getAttribute('href') ?? '');
      } else {
        setLinkText(sel.toString());
        setLinkUrl('');
      }
    } else {
      savedRangeRef.current = null;
      activeAnchorRef.current = null;
      setLinkText('');
      setLinkUrl('');
    }
    setLinkError('');
    setShowLinkBox(true);
  }

  function applyLink() {
    const normalized = normalizeHref(linkUrl);
    if (!normalized) {
      setLinkError('Enter a valid URL (e.g. https://... or /product/slug).');
      return;
    }

    const el = editorRef.current;
    if (!el) return;
    el.focus();

    const label = linkText.trim() || normalized;
    const existingAnchor = activeAnchorRef.current;

    if (existingAnchor && el.contains(existingAnchor)) {
      existingAnchor.setAttribute('href', normalized);
      if (normalized.startsWith('/')) {
        existingAnchor.removeAttribute('target');
        existingAnchor.removeAttribute('rel');
      } else {
        existingAnchor.setAttribute('target', '_blank');
        existingAnchor.setAttribute('rel', 'noopener noreferrer');
      }
      existingAnchor.textContent = label;
    } else {
      const sel = window.getSelection();
      let range = savedRangeRef.current;
      if (!range && sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
        range = sel.getRangeAt(0);
      }
      const a = document.createElement('a');
      a.href = normalized;
      if (!normalized.startsWith('/')) {
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      a.textContent = label;

      if (range) {
        range.deleteContents();
        range.insertNode(a);
        const space = document.createTextNode(' ');
        a.after(space);
        const nextRange = document.createRange();
        nextRange.setStartAfter(space);
        nextRange.collapse(true);
        sel?.removeAllRanges();
        sel?.addRange(nextRange);
      } else {
        el.appendChild(a);
      }
    }

    activeAnchorRef.current = null;
    savedRangeRef.current = null;
    setShowLinkBox(false);
    setLinkError('');
    emitChange();
  }

  function removeActiveLink() {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const anchor = activeAnchorRef.current;
    if (anchor && el.contains(anchor)) {
      const text = document.createTextNode(anchor.textContent ?? '');
      anchor.replaceWith(text);
    } else if (savedRangeRef.current) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(savedRangeRef.current);
      document.execCommand('unlink');
    }
    activeAnchorRef.current = null;
    savedRangeRef.current = null;
    setShowLinkBox(false);
    emitChange();
  }

  function handlePaste(e: React.ClipboardEvent<HTMLDivElement>) {
    const html = e.clipboardData.getData('text/html');
    const plain = e.clipboardData.getData('text/plain');
    if (!html && !plain) return;

    e.preventDefault();
    if (html) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const md = htmlToMarkdown(doc.body);
      const cleanHtml = markdownToHtml(md);
      if (cleanHtml) {
        document.execCommand('insertHTML', false, cleanHtml);
        emitChange();
        return;
      }
    }
    document.execCommand('insertText', false, plain);
    emitChange();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openLinkBox();
    }
  }

  return (
    <div className="rte-wrap">
      <div className="rte-toolbar" role="toolbar" aria-label="Description formatting">
        <button
          type="button"
          className={`rte-btn${!formats.h2 && !formats.h3 && !formats.quote ? ' is-active' : ''}`}
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => toggleBlock('P')}
          title="Normal text"
          aria-label="Normal text"
        >
          Text
        </button>
        <button
          type="button"
          className={`rte-btn${formats.h2 ? ' is-active' : ''}`}
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => toggleBlock('H2')}
          title="Heading"
          aria-label="Heading"
        >
          H2
        </button>
        <button
          type="button"
          className={`rte-btn${formats.h3 ? ' is-active' : ''}`}
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => toggleBlock('H3')}
          title="Subheading"
          aria-label="Subheading"
        >
          H3
        </button>

        <span className="rte-sep" aria-hidden="true" />

        <button
          type="button"
          className={`rte-btn${formats.bold ? ' is-active' : ''}`}
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => exec('bold')}
          title="Bold (Ctrl+B)"
          aria-label="Bold"
        >
          <b>B</b>
        </button>
        <button
          type="button"
          className={`rte-btn${formats.italic ? ' is-active' : ''}`}
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => exec('italic')}
          title="Italic (Ctrl+I)"
          aria-label="Italic"
        >
          <i>I</i>
        </button>

        <span className="rte-sep" aria-hidden="true" />

        <button
          type="button"
          className={`rte-btn${formats.ul ? ' is-active' : ''}`}
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => exec('insertUnorderedList')}
          title="Bullet list"
          aria-label="Bullet list"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <line x1="9" y1="6" x2="20" y2="6" /><line x1="9" y1="12" x2="20" y2="12" /><line x1="9" y1="18" x2="20" y2="18" />
            <circle cx="4" cy="6" r="1.2" fill="currentColor" /><circle cx="4" cy="12" r="1.2" fill="currentColor" /><circle cx="4" cy="18" r="1.2" fill="currentColor" />
          </svg>
        </button>
        <button
          type="button"
          className={`rte-btn${formats.ol ? ' is-active' : ''}`}
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => exec('insertOrderedList')}
          title="Numbered list"
          aria-label="Numbered list"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <line x1="10" y1="6" x2="21" y2="6" /><line x1="10" y1="12" x2="21" y2="12" /><line x1="10" y1="18" x2="21" y2="18" />
            <path d="M4 6h1v4" /><path d="M4 10h2" /><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1" />
          </svg>
        </button>
        <button
          type="button"
          className={`rte-btn${formats.quote ? ' is-active' : ''}`}
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => toggleBlock('BLOCKQUOTE')}
          title="Highlight quote"
          aria-label="Blockquote"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z" />
            <path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z" />
          </svg>
        </button>

        <span className="rte-sep" aria-hidden="true" />

        <button
          type="button"
          className={`rte-btn${formats.link || showLinkBox ? ' is-active' : ''}`}
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={openLinkBox}
          title="Insert or edit link (Ctrl+K)"
          aria-label="Insert or edit link"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
          <span>Link</span>
        </button>
        <button
          type="button"
          className="rte-btn"
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={clearFormatting}
          title="Clear formatting"
          aria-label="Clear formatting"
        >
          Clear
        </button>

        <div style={{ flex: 1 }} />

        <button
          type="button"
          className="rte-btn"
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => exec('undo')}
          title="Undo"
          aria-label="Undo"
        >
          ↩
        </button>
        <button
          type="button"
          className="rte-btn"
          disabled={sourceMode}
          onMouseDown={e => e.preventDefault()}
          onClick={() => exec('redo')}
          title="Redo"
          aria-label="Redo"
        >
          ↪
        </button>
        <button
          type="button"
          className={`rte-btn${sourceMode ? ' is-active' : ''}`}
          onClick={() => {
            setShowLinkBox(false);
            if (sourceMode) lastSyncedRef.current = null;
            setSourceMode(v => !v);
          }}
          title="Toggle Markdown source"
          aria-label="Toggle Markdown source"
        >
          MD
        </button>
      </div>

      {showLinkBox && !sourceMode && (
        <div className="rte-link-bar">
          <input
            className="adm-input"
            value={linkText}
            onChange={e => setLinkText(e.target.value)}
            placeholder="Link text (e.g. Download brochure)"
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), applyLink())}
          />
          <input
            className="adm-input"
            value={linkUrl}
            onChange={e => { setLinkUrl(e.target.value); if (linkError) setLinkError(''); }}
            placeholder="URL (https://… or /product/…)"
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), applyLink())}
            autoFocus
          />
          <div className="rte-link-actions">
            <button type="button" className="btn-adm btn-adm-primary btn-adm-sm" onClick={applyLink}>Apply</button>
            {formats.link && (
              <button type="button" className="btn-adm btn-adm-danger btn-adm-sm" onClick={removeActiveLink}>Remove</button>
            )}
            <button type="button" className="btn-adm btn-adm-ghost btn-adm-sm" onClick={() => setShowLinkBox(false)}>Cancel</button>
          </div>
          {linkError && <div style={{ width: '100%', color: '#dc2626', fontSize: 12 }}>{linkError}</div>}
        </div>
      )}

      {sourceMode ? (
        <textarea
          className="rte-source"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          rows={10}
        />
      ) : (
        <div className="rte-body-wrap">
          {isEmpty && placeholder && <div className="rte-placeholder" aria-hidden="true">{placeholder}</div>}
          <div
            ref={editorRef}
            className="rte-editor"
            contentEditable
            suppressContentEditableWarning
            onInput={emitChange}
            onPaste={handlePaste}
            onKeyDown={handleKeyDown}
            onKeyUp={updateFormats}
            onMouseUp={updateFormats}
            role="textbox"
            aria-multiline="true"
            aria-label="Product description"
          />
        </div>
      )}
    </div>
  );
}
