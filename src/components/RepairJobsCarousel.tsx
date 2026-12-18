'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cdn } from '@/lib/img';
import { IconClose, IconWrench } from './Icons';

export interface RepairJobItem {
  id: string;
  title: string;
  description: string | null;
  tag: string | null;
  imageUrl: string | null;
  beforeImageUrl?: string | null;
}

const COPY = {
  en: { before: 'Before', after: 'After', prev: 'Previous', next: 'Next', close: 'Close' },
  ta: { before: 'முன்பு', after: 'பின்பு', prev: 'முந்தையது', next: 'அடுத்தது', close: 'மூடு' },
};

export default function RepairJobsCarousel({
  jobs,
  lang = 'en',
}: {
  jobs: RepairJobItem[];
  lang?: 'en' | 'ta';
}) {
  const t = COPY[lang];
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [visible, setVisible] = useState(2);
  const [selected, setSelected] = useState<RepairJobItem | null>(null);

  useEffect(() => {
    const update = () => setVisible(window.innerWidth < 768 ? 1 : 2);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(null); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [selected]);

  const count = jobs.length;
  const maxIdx = Math.max(0, count - visible);
  const showNav = count > visible;

  const goTo = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(maxIdx, idx));
    setActive(clamped);
    const track = trackRef.current;
    if (!track) return;
    const child = track.children[clamped] as HTMLElement | undefined;
    if (child) {
      track.scrollTo({ left: child.offsetLeft, behavior: 'smooth' });
    }
  }, [maxIdx]);

  const onScroll = () => {
    const track = trackRef.current;
    if (!track || !showNav) return;
    if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 4) {
      setActive(maxIdx);
      return;
    }
    const first = track.children[0] as HTMLElement | undefined;
    if (!first) return;
    const step = first.offsetWidth + 24;
    if (step > 0) {
      setActive(Math.max(0, Math.min(maxIdx, Math.round(track.scrollLeft / step))));
    }
  };

  return (
    <>
      <div className="rj-carousel">
        <div
          ref={trackRef}
          className={`rj-track${count === 1 ? ' one-item' : ''}`}
          onScroll={onScroll}
        >
          {jobs.map(job => {
            const hasBefore = Boolean(job.beforeImageUrl);
            const hasAfter = Boolean(job.imageUrl);
            const hasAny = hasBefore || hasAfter;

            return (
              <article key={job.id} className="rj-card">
                {hasBefore && hasAfter ? (
                  <div
                    className="rj-stage two"
                    onClick={() => setSelected(job)}
                    role="button"
                    tabIndex={0}
                    aria-label={job.title}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(job); } }}
                  >
                    <figure className="rj-tile">
                      <figcaption>{t.before}</figcaption>
                      <div className="rj-box">
                        <img src={cdn(job.beforeImageUrl, 900)} alt={`${job.title} — ${t.before}`} loading="lazy" />
                      </div>
                    </figure>
                    <figure className="rj-tile after">
                      <figcaption>{t.after}</figcaption>
                      <div className="rj-box">
                        <img src={cdn(job.imageUrl, 900)} alt={`${job.title} — ${t.after}`} loading="lazy" />
                      </div>
                    </figure>
                  </div>
                ) : hasAny ? (
                  <div
                    className="rj-stage one"
                    onClick={() => setSelected(job)}
                    role="button"
                    tabIndex={0}
                    aria-label={job.title}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(job); } }}
                  >
                    <figure className="rj-tile">
                      {!hasAfter && hasBefore && <figcaption>{t.before}</figcaption>}
                      <div className="rj-box single">
                        <img src={cdn(job.imageUrl || job.beforeImageUrl, 1000)} alt={job.title} loading="lazy" />
                      </div>
                    </figure>
                  </div>
                ) : (
                  <div className="rj-stage empty">
                    <IconWrench />
                  </div>
                )}

                <div className="rj-body">
                  {job.tag && <span className="rj-tag">{job.tag}</span>}
                  <h3>{job.title}</h3>
                  {job.description && <p>{job.description}</p>}
                </div>
              </article>
            );
          })}
        </div>

        {showNav && (
          <div className="rj-nav">
            <button
              type="button"
              className="rj-arrow"
              onClick={() => goTo(active - 1)}
              disabled={active <= 0}
              aria-label={t.prev}
            >
              ‹
            </button>
            <span className="rj-count">{active + 1} / {maxIdx + 1}</span>
            <button
              type="button"
              className="rj-arrow"
              onClick={() => goTo(active + 1)}
              disabled={active >= maxIdx}
              aria-label={t.next}
            >
              ›
            </button>
          </div>
        )}
      </div>

      {selected && createPortal(
        <div className="rj-lb" role="dialog" aria-modal="true" aria-label={selected.title} onClick={() => setSelected(null)}>
          <div className="rj-lb-box" onClick={e => e.stopPropagation()}>
            <div className="rj-lb-top">
              <div>
                {selected.tag && <span className="rj-tag">{selected.tag}</span>}
                <h3>{selected.title}</h3>
                {selected.description && <p>{selected.description}</p>}
              </div>
              <button type="button" className="rj-lb-x" onClick={() => setSelected(null)} aria-label={t.close}>
                <IconClose />
              </button>
            </div>
            <div className={`rj-lb-photos${selected.beforeImageUrl && selected.imageUrl ? ' two' : ''}`}>
              {selected.beforeImageUrl && (
                <figure className="rj-lb-photo">
                  <figcaption>{t.before}</figcaption>
                  <img src={cdn(selected.beforeImageUrl, 1400)} alt={`${selected.title} — ${t.before}`} />
                </figure>
              )}
              {selected.imageUrl && (
                <figure className="rj-lb-photo">
                  <figcaption className="after">{t.after}</figcaption>
                  <img src={cdn(selected.imageUrl, 1400)} alt={`${selected.title} — ${t.after}`} />
                </figure>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
