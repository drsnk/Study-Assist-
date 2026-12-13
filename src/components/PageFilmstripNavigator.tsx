import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  PenLine,
  SquareDashedBottom,
  X,
} from 'lucide-react';
import type { DockPosition, ThemeMode, TocEntry } from '../types/workbook';
import {
  getCachedThumbnail,
  getDisplayPageLabel,
  renderPdfPageThumbnail,
  type LoadedPdfSession,
} from '../lib/pdfEngine';
import { renderSampleWorkbookPage } from '../data/sampleWorkbook';

export type FilmstripFilter = 'all' | 'bookmarked' | 'masked' | 'annotated';

interface PageFilmstripNavigatorProps {
  open: boolean;
  onClose: () => void;
  session: LoadedPdfSession | null;
  pageNumber: number;
  pageCount: number;
  tocPageOffset?: number;
  pageLabels?: string[];
  theme: ThemeMode;
  dockPosition: DockPosition;
  dockCollapsed: boolean;
  hasMasksOnCurrentPage: boolean;
  toc: TocEntry[];
  bookmarkedPages: Set<number>;
  maskedPages: Set<number>;
  annotatedPages: Set<number>;
  onToggleBookmarkCurrent: () => void;
  onSelectPage: (page: number) => void;
}

const TILE_WIDTH = 56;
const TILE_GAP = 6;
const TILE_STRIDE = TILE_WIDTH + TILE_GAP;
const OVERSCAN_TILES = 4;

interface ThumbTileProps {
  session: LoadedPdfSession;
  pageNum: number;
  pageLabel: string;
  active: boolean;
  themeFilter: string;
  isBookmarked: boolean;
  isMasked: boolean;
  isAnnotated: boolean;
  leftPx: number;
  onSelect: (p: number) => void;
}

const FilmstripThumbTile: React.FC<ThumbTileProps> = React.memo(
  ({
    session,
    pageNum,
    pageLabel,
    active,
    themeFilter,
    isBookmarked,
    isMasked,
    isAnnotated,
    leftPx,
    onSelect,
  }) => {
    const [thumbUrl, setThumbUrl] = useState<string | null>(() =>
      getCachedThumbnail(session.docHash, pageNum),
    );

    useEffect(() => {
      const cached = getCachedThumbnail(session.docHash, pageNum);
      if (cached) {
        setThumbUrl(cached);
        return;
      }
      const controller = new AbortController();
      let mounted = true;
      renderPdfPageThumbnail(
        session,
        pageNum,
        renderSampleWorkbookPage,
        controller.signal,
        104,
      ).then((url) => {
        if (mounted && url) setThumbUrl(url);
      });
      return () => {
        mounted = false;
        controller.abort();
      };
    }, [session, pageNum]);

    return (
      <button
        type="button"
        onClick={() => onSelect(pageNum)}
        aria-label={`Jump to page ${pageNum}`}
        aria-current={active ? 'page' : undefined}
        className="absolute top-0 flex flex-col items-center cursor-pointer group focus-visible:outline-2"
        style={{
          left: `${leftPx}px`,
          width: `${TILE_WIDTH}px`,
        }}
      >
        <div
          className="relative w-full h-[74px] overflow-hidden flex items-center justify-center transition-transform duration-150 group-hover:-translate-y-0.5"
          style={{
            backgroundColor: '#ffffff',
            border: active
              ? '2px solid var(--accent)'
              : '1px solid var(--border-strong)',
            boxShadow: active ? '0 0 0 1px var(--accent)' : 'none',
          }}
        >
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt={`Page ${pageNum} preview`}
              draggable={false}
              className={`w-full h-full object-cover select-none ${themeFilter}`}
            />
          ) : (
            <div
              className="w-full h-full animate-pulse flex items-center justify-center text-[10px] font-mono"
              style={{
                backgroundColor: 'var(--bg-surface-muted)',
                color: 'var(--text-muted)',
              }}
            >
              {pageNum}
            </div>
          )}

          {/* Compact functional corner markers */}
          {(isBookmarked || isMasked || isAnnotated) && (
            <div
              className="absolute top-0.5 right-0.5 flex items-center gap-0.5 px-1 py-0.5"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.72)' }}
            >
              {isBookmarked && (
                <Bookmark
                  className="w-2.5 h-2.5"
                  style={{ color: '#fbbf24' }}
                  fill="#fbbf24"
                />
              )}
              {isMasked && (
                <SquareDashedBottom
                  className="w-2.5 h-2.5"
                  style={{ color: '#38bdf8' }}
                />
              )}
              {isAnnotated && (
                <PenLine
                  className="w-2.5 h-2.5"
                  style={{ color: '#34d399' }}
                />
              )}
            </div>
          )}
        </div>

        <span
          className="mt-0.5 text-[10px] font-mono tabular-nums leading-none truncate max-w-full"
          style={{
            color: active ? 'var(--accent)' : 'var(--text-muted)',
            fontWeight: active ? 700 : 500,
          }}
        >
          {pageLabel}
        </span>
      </button>
    );
  },
);
FilmstripThumbTile.displayName = 'FilmstripThumbTile';

export const PageFilmstripNavigator: React.FC<PageFilmstripNavigatorProps> = ({
  open,
  onClose,
  session,
  pageNumber,
  pageCount,
  tocPageOffset = 0,
  pageLabels,
  theme,
  dockPosition,
  dockCollapsed,
  hasMasksOnCurrentPage,
  toc,
  bookmarkedPages,
  maskedPages,
  annotatedPages,
  onToggleBookmarkCurrent,
  onSelectPage,
}) => {
  const [filter, setFilter] = useState<FilmstripFilter>('all');
  const stripRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [stripWidth, setStripWidth] = useState(640);

  // Live hover/drag scrubber preview state
  const [scrubPreview, setScrubPreview] = useState<{
    page: number;
    percent: number;
    dragging: boolean;
  } | null>(null);
  const [previewThumbUrl, setPreviewThumbUrl] = useState<string | null>(null);

  // Deduplicated sorted chapter landmarks (level 1 preferred, fallback to all toc entries)
  const chapterLandmarks = useMemo(() => {
    const level1 = toc.filter((e) => e.level === 1);
    const source = level1.length > 0 ? level1 : toc;
    const byPage = new Map<number, TocEntry>();
    for (const entry of source) {
      if (!byPage.has(entry.pageNumber)) {
        byPage.set(entry.pageNumber, entry);
      }
    }
    return Array.from(byPage.values()).sort((a, b) => a.pageNumber - b.pageNumber);
  }, [toc]);

  const getChapterTitleForPage = (p: number): string | null => {
    let active: TocEntry | null = null;
    for (const ch of chapterLandmarks) {
      if (ch.pageNumber <= p) active = ch;
      else break;
    }
    return active?.title ?? null;
  };

  const currentChapterTitle = useMemo(
    () => getChapterTitleForPage(pageNumber),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chapterLandmarks, pageNumber],
  );

  const prevChapterPage = useMemo(() => {
    let candidate: number | null = null;
    for (const ch of chapterLandmarks) {
      if (ch.pageNumber < pageNumber) candidate = ch.pageNumber;
      else break;
    }
    return candidate;
  }, [chapterLandmarks, pageNumber]);

  const nextChapterPage = useMemo(() => {
    for (const ch of chapterLandmarks) {
      if (ch.pageNumber > pageNumber) return ch.pageNumber;
    }
    return null;
  }, [chapterLandmarks, pageNumber]);

  const filteredPages = useMemo(() => {
    if (filter === 'all') {
      return Array.from({ length: pageCount }, (_, idx) => idx + 1);
    }
    const targetSet =
      filter === 'bookmarked'
        ? bookmarkedPages
        : filter === 'masked'
          ? maskedPages
          : annotatedPages;
    return Array.from(targetSet)
      .filter((p) => p >= 1 && p <= pageCount)
      .sort((a, b) => a - b);
  }, [filter, pageCount, bookmarkedPages, maskedPages, annotatedPages]);

  // Measure horizontal thumbnail viewport width
  useEffect(() => {
    if (!open) return;
    const el = stripRef.current;
    if (!el) return;
    const updateWidth = () => setStripWidth(el.clientWidth || 640);
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  // Center the active page cleanly when opening or changing page
  useEffect(() => {
    if (!open) return;
    const el = stripRef.current;
    if (!el) return;
    const idx = filteredPages.indexOf(pageNumber);
    if (idx === -1) return;
    const targetScroll = Math.max(
      0,
      idx * TILE_STRIDE - el.clientWidth / 2 + TILE_WIDTH / 2,
    );
    el.scrollTo({ left: targetScroll, behavior: 'smooth' });
  }, [open, pageNumber, filteredPages]);

  // Render live preview thumbnail whenever user hovers/drags scrubber
  useEffect(() => {
    if (!open || !session || !scrubPreview) {
      setPreviewThumbUrl(null);
      return;
    }
    const cached = getCachedThumbnail(session.docHash, scrubPreview.page);
    if (cached) {
      setPreviewThumbUrl(cached);
      return;
    }
    const controller = new AbortController();
    let mounted = true;
    const timer = window.setTimeout(() => {
      renderPdfPageThumbnail(
        session,
        scrubPreview.page,
        renderSampleWorkbookPage,
        controller.signal,
        136,
      ).then((url) => {
        if (mounted && url) setPreviewThumbUrl(url);
      });
    }, 35);
    return () => {
      mounted = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, session, scrubPreview]);

  if (!open || !session) return null;

  const totalTrackPx = Math.max(
    stripWidth,
    filteredPages.length * TILE_STRIDE - TILE_GAP,
  );
  const startIdx = Math.max(0, Math.floor(scrollLeft / TILE_STRIDE) - OVERSCAN_TILES);
  const endIdx = Math.min(
    filteredPages.length - 1,
    Math.ceil((scrollLeft + stripWidth) / TILE_STRIDE) + OVERSCAN_TILES,
  );
  const visibleSlice =
    filteredPages.length > 0 ? filteredPages.slice(startIdx, endIdx + 1) : [];

  const themeFilter =
    theme === 'dark'
      ? 'pdf-canvas-oled'
      : theme === 'paper'
        ? 'pdf-canvas-paper'
        : '';

  const bottomOffsetClass =
    dockPosition === 'bottom' && !dockCollapsed
      ? hasMasksOnCurrentPage
        ? 'bottom-[96px]'
        : 'bottom-[56px]'
      : hasMasksOnCurrentPage
        ? 'bottom-[46px]'
        : 'bottom-2.5';

  const computePageFromClientX = (clientX: number): { page: number; percent: number } => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return { page: pageNumber, percent: 0 };
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const list = filteredPages.length > 0 ? filteredPages : [pageNumber];
    const index = Math.min(list.length - 1, Math.round(ratio * (list.length - 1)));
    return { page: list[index], percent: ratio * 100 };
  };

  const activeProgressPct = (() => {
    if (filteredPages.length <= 1) return 0;
    const idx = filteredPages.indexOf(pageNumber);
    if (idx === -1) return ((pageNumber - 1) / Math.max(1, pageCount - 1)) * 100;
    return (idx / (filteredPages.length - 1)) * 100;
  })();

  const filterTabs: Array<{ id: FilmstripFilter; label: string; count: number }> = [
    { id: 'all', label: 'All', count: pageCount },
    { id: 'bookmarked', label: 'Saved', count: bookmarkedPages.size },
    { id: 'masked', label: 'Masked', count: maskedPages.size },
    { id: 'annotated', label: 'Notes', count: annotatedPages.size },
  ];

  const previewChapter = scrubPreview
    ? getChapterTitleForPage(scrubPreview.page)
    : null;

  return (
    <section
      aria-label="Visual page filmstrip navigator"
      onPointerDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchEnd={(e) => e.stopPropagation()}
      className={`absolute left-1/2 -translate-x-1/2 z-35 w-[min(780px,calc(100%-16px))] metro-glass px-2.5 py-2 flex flex-col gap-1.5 select-none ${bottomOffsetClass}`}
    >
      {/* Live Floating Scrub Preview Bubble */}
      {scrubPreview && (
        <div
          className="absolute bottom-[calc(100%+8px)] -translate-x-1/2 pointer-events-none metro-glass p-2 flex items-center gap-2.5 w-[210px] z-40"
          style={{
            left: `clamp(110px, ${scrubPreview.percent}%, calc(100% - 110px))`,
          }}
        >
          <div
            className="w-[54px] h-[74px] shrink-0 overflow-hidden flex items-center justify-center"
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid var(--border-strong)',
            }}
          >
            {previewThumbUrl ? (
              <img
                src={previewThumbUrl}
                alt={`Preview page ${scrubPreview.page}`}
                className={`w-full h-full object-cover ${themeFilter}`}
              />
            ) : (
              <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                p.{scrubPreview.page}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-xs font-mono font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
              Page {getDisplayPageLabel(scrubPreview.page, tocPageOffset, pageLabels)}{' '}
              <span className="font-normal" style={{ color: 'var(--text-muted)' }}>
                / {getDisplayPageLabel(pageCount, tocPageOffset, pageLabels)}
              </span>
            </p>
            <p className="text-[10.5px] leading-snug line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
              {previewChapter ?? `PDF Sheet ${scrubPreview.page}`}
            </p>
            <p className="text-[10px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
              {[
                bookmarkedPages.has(scrubPreview.page) ? 'Saved' : null,
                maskedPages.has(scrubPreview.page) ? 'Masked' : null,
                annotatedPages.has(scrubPreview.page) ? 'Notes' : null,
              ]
                .filter(Boolean)
                .join(' · ') || 'Release to jump'}
            </p>
          </div>
        </div>
      )}

      {/* Row 1: Single-line Quick Filters + Chapter Jumps + Close */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        {/* Segmented Filter Control */}
        <div
          className="flex items-center p-0.5 gap-0.5 shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface-muted)',
            border: '1px solid var(--border-hairline)',
          }}
        >
          {filterTabs.map((t) => {
            const active = filter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className="h-7 px-2 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {t.label}{' '}
                <span className="font-mono tabular-nums opacity-75">
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Chapter Jump Controls */}
        <div className="hidden sm:flex items-center gap-1 min-w-0 flex-1 justify-end">
          {chapterLandmarks.length > 1 && (
            <>
              <button
                type="button"
                disabled={prevChapterPage === null}
                onClick={() => prevChapterPage !== null && onSelectPage(prevChapterPage)}
                title={
                  prevChapterPage !== null
                    ? `Previous chapter (p.${prevChapterPage})`
                    : 'At first chapter'
                }
                className="h-7 px-1.5 text-[11px] font-medium flex items-center gap-0.5 cursor-pointer disabled:opacity-35 hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                style={{ color: 'var(--text-primary)' }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Ch</span>
              </button>
              <span
                className="text-[11px] truncate max-w-[160px]"
                style={{ color: 'var(--text-secondary)' }}
                title={currentChapterTitle ?? undefined}
              >
                {currentChapterTitle ?? `Page ${pageNumber}`}
              </span>
              <button
                type="button"
                disabled={nextChapterPage === null}
                onClick={() => nextChapterPage !== null && onSelectPage(nextChapterPage)}
                title={
                  nextChapterPage !== null
                    ? `Next chapter (p.${nextChapterPage})`
                    : 'At final chapter'
                }
                className="h-7 px-1.5 text-[11px] font-medium flex items-center gap-0.5 cursor-pointer disabled:opacity-35 hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="hidden md:inline">Ch</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse page filmstrip"
          className="h-7 w-7 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          style={{ color: 'var(--text-muted)' }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Row 2: Virtualized Horizontal Thumbnail Ribbon */}
      {filteredPages.length === 0 ? (
        <div className="h-[88px] flex flex-col items-center justify-center gap-1.5 text-center">
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {filter === 'bookmarked'
              ? 'No bookmarked pages in this workbook yet.'
              : filter === 'masked'
                ? 'No pages with occlusion tapes yet. Press T to place a tape.'
                : 'No annotated pages yet. Press M to annotate anywhere on the page.'}
          </p>
          <div className="flex items-center gap-2">
            {filter === 'bookmarked' && (
              <button
                type="button"
                onClick={onToggleBookmarkCurrent}
                className="h-7 px-2.5 text-[11px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Bookmark Page {getDisplayPageLabel(pageNumber, tocPageOffset, pageLabels)}
              </button>
            )}
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="h-7 px-2.5 text-[11px] font-medium cursor-pointer"
              style={{
                border: '1px solid var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              Show All Pages
            </button>
          </div>
        </div>
      ) : (
        <div
          ref={stripRef}
          onScroll={(e) => setScrollLeft(e.currentTarget.scrollLeft)}
          className="relative w-full h-[90px] overflow-x-auto overflow-y-hidden scrollbar-thin"
        >
          <div
            className="relative h-full"
            style={{ width: `${totalTrackPx}px` }}
          >
            {visibleSlice.map((p, idx) => {
              const absoluteIdx = startIdx + idx;
              return (
                <FilmstripThumbTile
                  key={`${session.docHash}:${p}`}
                  session={session}
                  pageNum={p}
                  pageLabel={getDisplayPageLabel(p, tocPageOffset, pageLabels)}
                  active={p === pageNumber}
                  themeFilter={themeFilter}
                  isBookmarked={bookmarkedPages.has(p)}
                  isMasked={maskedPages.has(p)}
                  isAnnotated={annotatedPages.has(p)}
                  leftPx={absoluteIdx * TILE_STRIDE}
                  onSelect={onSelectPage}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Row 3: Chapter-Notched Precision Scrubber Track */}
      {filteredPages.length > 1 && (
        <div className="flex items-center gap-2 pt-0.5">
          <span className="text-[10px] font-mono tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
            p.{getDisplayPageLabel(filteredPages[0], tocPageOffset, pageLabels)}
          </span>

          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label="Scrub pages with live preview"
            aria-valuemin={filteredPages[0]}
            aria-valuemax={filteredPages[filteredPages.length - 1]}
            aria-valuenow={scrubPreview?.page ?? pageNumber}
            onPointerMove={(e) => {
              const next = computePageFromClientX(e.clientX);
              setScrubPreview((prev) => ({
                ...next,
                dragging: prev?.dragging ?? false,
              }));
            }}
            onPointerLeave={() => {
              setScrubPreview((prev) => (prev?.dragging ? prev : null));
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const next = computePageFromClientX(e.clientX);
              setScrubPreview({ ...next, dragging: true });
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              const next = computePageFromClientX(e.clientX);
              setScrubPreview(null);
              onSelectPage(next.page);
            }}
            onPointerCancel={() => setScrubPreview(null)}
            className="relative flex-1 h-5 flex items-center cursor-pointer touch-none"
          >
            {/* Base track */}
            <div
              className="relative w-full h-1.5"
              style={{ backgroundColor: 'var(--border-hairline)' }}
            >
              {/* Active fill */}
              <div
                className="absolute inset-y-0 left-0"
                style={{
                  width: `${scrubPreview ? scrubPreview.percent : activeProgressPct}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />

              {/* Chapter notch markers when viewing All pages */}
              {filter === 'all' &&
                pageCount > 1 &&
                chapterLandmarks.slice(0, 60).map((ch) => {
                  const pct = ((ch.pageNumber - 1) / (pageCount - 1)) * 100;
                  return (
                    <span
                      key={ch.id}
                      aria-hidden="true"
                      className="absolute top-1/2 -translate-y-1/2 w-[2px] h-2.5 pointer-events-none"
                      style={{
                        left: `${pct}%`,
                        backgroundColor: 'var(--border-strong)',
                      }}
                    />
                  );
                })}

              {/* Scrubber thumb */}
              <span
                aria-hidden="true"
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 pointer-events-none"
                style={{
                  left: `${scrubPreview ? scrubPreview.percent : activeProgressPct}%`,
                  backgroundColor: 'var(--accent)',
                  border: '1.5px solid var(--bg-surface)',
                }}
              />
            </div>
          </div>

          <span className="text-[10px] font-mono tabular-nums shrink-0" style={{ color: 'var(--text-muted)' }}>
            p.{getDisplayPageLabel(filteredPages[filteredPages.length - 1], tocPageOffset, pageLabels)}
          </span>
        </div>
      )}
    </section>
  );
};
