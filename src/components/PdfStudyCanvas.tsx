import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type {
  DetectedTopicHit,
  FitMode,
  InkStroke,
  InkTool,
  MnemonicCard,
  OcclusionMask,
  PageAnalysis,
  SM2Record,
  StickyNote,
  TapeColor,
  ThemeMode,
  TocEntry,
} from '../types/workbook';
import type { LoadedPdfSession } from '../lib/pdfEngine';
import { getDisplayPageLabel } from '../lib/pdfEngine';
import { PdfPageSheet } from './PdfPageSheet';
import { PageFilmstripNavigator } from './PageFilmstripNavigator';
import { formatDueLabel, previewIntervals, type ReviewRating } from '../lib/sm2';

interface PdfStudyCanvasProps {
  session: LoadedPdfSession | null;
  stateDocHash: string | null;
  pageNumber: number;
  jumpSeq: number;
  pageCount: number;
  tocPageOffset: number;
  pageLabels?: string[];
  zoom: number;
  pageAnalysis: PageAnalysis;
  toc: TocEntry[];
  bookmarkedPages: number[];
  theme: ThemeMode;
  fitMode: FitMode;
  snapPages: boolean;
  filmstripOpen: boolean;
  onToggleFilmstrip: () => void;
  annotationMode: boolean;
  annotationTool: InkTool;
  penColor: string;
  highlighterColor: string;
  penWidth: number;
  tapeMode: boolean;
  highYieldDimmer: boolean;
  showTopicHighlights: boolean;
  topicHitsByPage: Record<number, DetectedTopicHit[]>;
  focusedHitId: string | null;
  revealAllTapes: boolean;
  defaultTapeColor: TapeColor;
  strokes: InkStroke[];
  stickyNotes: StickyNote[];
  mnemonics: MnemonicCard[];
  occlusionMasks: OcclusionMask[];
  pageSM2: SM2Record | undefined;
  onToggleBookmark: () => void;
  onJumpToPage: (page: number, recordHistory?: boolean) => void;
  onSyncPageFromScroll: (page: number) => void;
  onAddStroke: (s: InkStroke) => void;
  onRemoveStroke: (id: string) => void;
  onUpdateStickyNote: (n: StickyNote) => void;
  onDeleteStickyNote: (id: string) => void;
  onDeleteMnemonic: (id: string) => void;
  onAddMask: (m: OcclusionMask) => void;
  onDeleteMask: (id: string) => void;
  onTapeTopicHit: (hit: DetectedTopicHit) => void;
  onSaveHitAsCard: (hit: DetectedTopicHit) => void;
  onToggleRevealAll: () => void;
  onRatePage: (r: ReviewRating) => void;
}

// Minimal 4px seam between continuous workbook sheets
const PAGE_GAP = 4;
const DEFAULT_ASPECT = 800 / 1131;

export const PdfStudyCanvas: React.FC<PdfStudyCanvasProps> = ({
  session,
  stateDocHash,
  pageNumber,
  jumpSeq,
  pageCount,
  tocPageOffset,
  pageLabels,
  zoom,
  pageAnalysis,
  toc,
  bookmarkedPages,
  theme,
  fitMode,
  snapPages,
  filmstripOpen,
  onToggleFilmstrip,
  annotationMode,
  annotationTool,
  penColor,
  highlighterColor,
  penWidth,
  tapeMode,
  highYieldDimmer,
  showTopicHighlights,
  topicHitsByPage,
  focusedHitId,
  revealAllTapes,
  defaultTapeColor,
  strokes,
  stickyNotes,
  mnemonics,
  occlusionMasks,
  pageSM2,
  onToggleBookmark,
  onJumpToPage,
  onSyncPageFromScroll,
  onAddStroke,
  onRemoveStroke,
  onUpdateStickyNote,
  onDeleteStickyNote,
  onDeleteMnemonic,
  onAddMask,
  onDeleteMask,
  onTapeTopicHit,
  onSaveHitAsCard,
  onToggleRevealAll,
  onRatePage,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [pageAspect, setPageAspect] = useState(DEFAULT_ASPECT);
  const [viewportBox, setViewportBox] = useState({ w: 960, h: 780 });
  const [ratedFeedback, setRatedFeedback] = useState<string | null>(null);

  // Scroll synchronization & transient callout refs (zero scroll-fighting!)
  const pageNumberRef = useRef(pageNumber);
  pageNumberRef.current = pageNumber;
  const programmaticScrollUntilRef = useRef<number>(0);
  const scrollRafRef = useRef<number | null>(null);
  const scrollToastTimerRef = useRef<number | null>(null);
  const [scrollCalloutVisible, setScrollCalloutVisible] = useState(false);

  // Strict document isolation guard
  const activeDocHash = session?.docHash ?? null;
  const markingsIsolatedAndReady = Boolean(
    activeDocHash && stateDocHash && activeDocHash === stateDocHash,
  );

  // Measure base aspect ratio once per document load for exact continuous virtual spacing
  useEffect(() => {
    let cancelled = false;
    setRatedFeedback(null);
    setScrollCalloutVisible(false);

    if (!session || session.isSample || !session.pdfDoc) {
      setPageAspect(DEFAULT_ASPECT);
      return;
    }

    session.pdfDoc
      .getPage(1)
      .then((page) => {
        if (!cancelled) {
          const vp = page.getViewport({ scale: 1 });
          if (vp.width > 0 && vp.height > 0) {
            setPageAspect(vp.width / vp.height);
          }
        }
        page.cleanup();
      })
      .catch(() => {
        if (!cancelled) setPageAspect(DEFAULT_ASPECT);
      });

    return () => {
      cancelled = true;
    };
  }, [session]);

  const safeMasks = useMemo(
    () => (markingsIsolatedAndReady ? occlusionMasks : []),
    [markingsIsolatedAndReady, occlusionMasks],
  );
  const safeStrokes = useMemo(
    () => (markingsIsolatedAndReady ? strokes : []),
    [markingsIsolatedAndReady, strokes],
  );
  const safeNotes = useMemo(
    () => (markingsIsolatedAndReady ? stickyNotes : []),
    [markingsIsolatedAndReady, stickyNotes],
  );
  const safeMnemonics = useMemo(
    () => (markingsIsolatedAndReady ? mnemonics : []),
    [markingsIsolatedAndReady, mnemonics],
  );
  const safeBookmarkedSet = useMemo(
    () => new Set(markingsIsolatedAndReady ? bookmarkedPages : []),
    [markingsIsolatedAndReady, bookmarkedPages],
  );
  const maskedPageSet = useMemo(() => {
    const s = new Set<number>();
    for (const m of safeMasks) s.add(m.pageNumber);
    return s;
  }, [safeMasks]);
  const annotatedPageSet = useMemo(() => {
    const s = new Set<number>();
    for (const st of safeStrokes) s.add(st.pageNumber);
    for (const n of safeNotes) s.add(n.pageNumber);
    for (const mn of safeMnemonics) s.add(mn.pageNumber);
    return s;
  }, [safeStrokes, safeNotes, safeMnemonics]);

  const pageMasks = useMemo(
    () => safeMasks.filter((m) => m.pageNumber === pageNumber),
    [safeMasks, pageNumber],
  );
  const hasMasks = pageMasks.length > 0;
  const intervals = useMemo(
    () => previewIntervals(pageSM2, `page:${pageNumber}`),
    [pageSM2, pageNumber],
  );

  // Active chapter title for quiet scroll callout
  const activeChapterTitle = useMemo(() => {
    const level1 = toc.filter((t) => t.level === 1);
    const list = (level1.length > 0 ? level1 : toc).sort(
      (a, b) => a.pageNumber - b.pageNumber,
    );
    let match: string | null = null;
    for (const item of list) {
      if (item.pageNumber <= pageNumber) match = item.title;
      else break;
    }
    return match;
  }, [toc, pageNumber]);

  // Debounced ResizeObserver so toggling panels or resizing iPad split-view stays 60fps
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    let rafTimer: number | null = null;
    let lastW = el.clientWidth;
    let lastH = el.clientHeight;

    const commitSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      lastW = w;
      lastH = h;
      setViewportBox((prev) =>
        Math.abs(prev.w - w) < 2 && Math.abs(prev.h - h) < 2 ? prev : { w, h },
      );
    };

    commitSize();
    const ro = new ResizeObserver(() => {
      if (rafTimer) window.clearTimeout(rafTimer);
      // Commit large orientation/panel flips immediately so tape overlays never visibly lag
      const dw = Math.abs(el.clientWidth - lastW);
      const dh = Math.abs(el.clientHeight - lastH);
      if (dw > 120 || dh > 120) {
        commitSize();
        return;
      }
      rafTimer = window.setTimeout(commitSize, 50);
    });
    ro.observe(el);
    return () => {
      if (rafTimer) window.clearTimeout(rafTimer);
      ro.disconnect();
    };
  }, []);

  // IMPORTANT: Sheet geometry NEVER depends on transient per-page UI (hasMasks, tapeMode, filmstripOpen, async analysis)
  // TRUE 100% FIT RULE: At zoom = 1, the full visible page frame fits 100% inside (availW, availH) on ANY screen size!
  const stableTopPad = 8;
  const stableBottomPad = 8;
  const stableSidePad = 16;

  const { sheetWidth, sheetHeight, frameWidth, frameHeight, slotStride } = useMemo(() => {
    const availW = Math.max(200, viewportBox.w - stableSidePad);
    const availH = Math.max(200, viewportBox.h - stableTopPad - stableBottomPad);
    const safeAspect = Math.max(0.1, pageAspect);

    let fitFrameW: number;
    let fitFrameH: number;

    if (fitMode === 'width') {
      // Fit to Width: fill 100% of available canvas width at zoom === 1
      fitFrameW = availW;
      fitFrameH = fitFrameW / safeAspect;
    } else {
      // Fit to Page: fit 100% cleanly within both width AND height simultaneously at zoom === 1
      fitFrameH = Math.min(availH, availW / safeAspect);
      fitFrameW = fitFrameH * safeAspect;
    }

    const fW = Math.max(160, Math.round(fitFrameW * zoom));
    const fH = Math.max(200, Math.round(fitFrameH * zoom));

    return {
      sheetWidth: fW,
      sheetHeight: fH,
      frameWidth: fW,
      frameHeight: fH,
      slotStride: fH + PAGE_GAP,
    };
  }, [
    viewportBox.w,
    viewportBox.h,
    fitMode,
    zoom,
    pageAspect,
  ]);

  // 5-page pre-rendered sliding window ([page-2 .. page+2]) at normal zoom, 3-page when zoomed in heavily
  const windowRadius = zoom > 1.35 ? 1 : 2;
  const visiblePages = useMemo(() => {
    const pages: number[] = [];
    for (
      let p = Math.max(1, pageNumber - windowRadius);
      p <= Math.min(pageCount, pageNumber + windowRadius);
      p++
    ) {
      pages.push(p);
    }
    return pages;
  }, [pageNumber, pageCount, windowRadius]);

  // Programmatic scroll ONLY runs on explicit jumps (TOC, Bookmarks, Filmstrip, Page Box, Keyboard, Tab switch)
  const slotStrideRef = useRef(slotStride);
  slotStrideRef.current = slotStride;
  const prevDocHashForScrollRef = useRef<string | null>(null);
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el || !activeDocHash) return;

    const isDocChange = prevDocHashForScrollRef.current !== activeDocHash;
    prevDocHashForScrollRef.current = activeDocHash;

    const stride = slotStrideRef.current;
    const targetTop = Math.max(0, (pageNumberRef.current - 1) * stride);
    const deltaPx = Math.abs(el.scrollTop - targetTop);
    const smooth = !isDocChange && deltaPx <= stride * 2.2;

    programmaticScrollUntilRef.current = Date.now() + (smooth ? 380 : 120);
    el.scrollTo({
      top: targetTop,
      left: 0,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }, [jumpSeq, activeDocHash]);

  // Keep current page anchored cleanly when toggling Fit Mode or Zoom without drifting sideways
  const prevLayoutKeyRef = useRef<string>('');
  useEffect(() => {
    const layoutKey = `${fitMode}:${zoom}`;
    if (!prevLayoutKeyRef.current) {
      prevLayoutKeyRef.current = layoutKey;
      return;
    }
    if (prevLayoutKeyRef.current === layoutKey) return;
    prevLayoutKeyRef.current = layoutKey;

    const el = scrollContainerRef.current;
    if (!el) return;
    programmaticScrollUntilRef.current = Date.now() + 140;
    el.scrollTo({
      top: Math.max(0, (pageNumberRef.current - 1) * slotStride),
      left: 0,
      behavior: 'auto',
    });
  }, [fitMode, zoom, slotStride]);

  // rAF-throttled continuous scroll tracker (pure read-only sync, zero scroll writes!)
  const handleContinuousScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    // Enforce zero horizontal scroll drift when not zoomed in
    if (zoom <= 1.02 && el.scrollLeft !== 0) {
      el.scrollLeft = 0;
    }

    setScrollCalloutVisible(true);
    if (scrollToastTimerRef.current) window.clearTimeout(scrollToastTimerRef.current);
    scrollToastTimerRef.current = window.setTimeout(() => {
      setScrollCalloutVisible(false);
    }, 950);

    if (Date.now() < programmaticScrollUntilRef.current) return;
    if (scrollRafRef.current !== null) return;

    scrollRafRef.current = window.requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const container = scrollContainerRef.current;
      if (!container || Date.now() < programmaticScrollUntilRef.current) return;

      const centerOffset = container.scrollTop + container.clientHeight * 0.4;
      const estimated = Math.min(
        pageCount,
        Math.max(1, Math.floor(centerOffset / Math.max(1, slotStride)) + 1),
      );
      if (estimated !== pageNumberRef.current) {
        onSyncPageFromScroll(estimated);
      }
    });
  }, [zoom, pageCount, slotStride, onSyncPageFromScroll]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) window.cancelAnimationFrame(scrollRafRef.current);
      if (scrollToastTimerRef.current) window.clearTimeout(scrollToastTimerRef.current);
    };
  }, []);

  const handleRate = (rating: ReviewRating) => {
    onRatePage(rating);
    setRatedFeedback(`Saved · ${intervals[rating]}`);
    setTimeout(() => setRatedFeedback(null), 1600);
  };

  const scrollBottomPad = stableBottomPad + (filmstripOpen ? 172 : 48);
  const canSnapNatively = snapPages && zoom <= 1.02;
  const pageExceedsViewportHeight = frameHeight > viewportBox.h * 1.02;

  return (
    <main
      ref={viewportRef}
      className="relative flex-1 min-w-0 min-h-0 h-full flex flex-col items-center justify-center overflow-hidden"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {/* Quiet Transient Scroll Indicator (TOC-accurate page label) */}
      {scrollCalloutVisible && (
        <div
          className="absolute top-2.5 right-3 z-30 pointer-events-none metro-glass px-2.5 py-1 text-[11px] font-mono tabular-nums flex items-center gap-1.5"
          style={{ color: 'var(--text-primary)' }}
        >
          <span className="font-bold">
            p.{getDisplayPageLabel(pageNumber, tocPageOffset, pageLabels)}
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            / {getDisplayPageLabel(pageCount, tocPageOffset, pageLabels)}
          </span>
          {activeChapterTitle && (
            <>
              <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
              <span
                className="font-sans max-w-[160px] truncate"
                style={{ color: 'var(--text-secondary)' }}
              >
                {activeChapterTitle}
              </span>
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* CONTINUOUS VERTICAL SCROLL STAGE (Zero Jitter · Horizontally Locked) */}
      {/* ===================================================================== */}
      {session && (
        <div
          ref={scrollContainerRef}
          onScroll={handleContinuousScroll}
          className={`w-full h-full overflow-y-auto scrollbar-thin overscroll-y-contain ${
            zoom > 1.02 ? 'overflow-x-auto' : 'overflow-x-hidden'
          }`}
          style={{
            WebkitOverflowScrolling: 'touch',
            touchAction: zoom > 1.02 ? 'pan-x pan-y' : 'pan-y',
            overscrollBehaviorX: 'none',
            overflowAnchor: 'none',
            scrollSnapType: !canSnapNatively
              ? 'none'
              : pageExceedsViewportHeight
                ? 'y proximity'
                : 'y mandatory',
            scrollPaddingTop: `${stableTopPad}px`,
            paddingTop: `${stableTopPad}px`,
            paddingBottom: `${scrollBottomPad}px`,
          }}
        >
          <div
            className="relative mx-auto"
            style={{
              width: `${Math.max(frameWidth, 1)}px`,
              height: `${Math.max(frameHeight, pageCount * slotStride - PAGE_GAP)}px`,
            }}
          >
            {visiblePages.map((p) => {
              const isActive = p === pageNumber;
              const regions =
                isActive && pageAnalysis.pageNumber === p
                  ? pageAnalysis.highYieldRegions
                  : [];

              return (
                <div
                  key={`${session.docHash}:sheet:${p}`}
                  className="absolute left-0 right-0 flex justify-center"
                  style={{
                    top: `${(p - 1) * slotStride}px`,
                    height: `${frameHeight}px`,
                    scrollSnapAlign: canSnapNatively ? 'start' : 'none',
                    scrollSnapStop: 'normal',
                  }}
                >
                  <PdfPageSheet
                    session={session}
                    pageNum={p}
                    pageLabel={getDisplayPageLabel(p, tocPageOffset, pageLabels)}
                    sheetWidth={sheetWidth}
                    sheetHeight={sheetHeight}
                    highYieldRegions={regions}
                    topicHits={topicHitsByPage[p] ?? []}
                    showTopicHighlights={showTopicHighlights}
                    focusedHitId={focusedHitId}
                    theme={theme}
                    annotationMode={annotationMode}
                    annotationTool={annotationTool}
                    penColor={penColor}
                    highlighterColor={highlighterColor}
                    penWidth={penWidth}
                    tapeMode={tapeMode}
                    highYieldDimmer={highYieldDimmer}
                    revealAllTapes={revealAllTapes}
                    defaultTapeColor={defaultTapeColor}
                    markingsIsolatedAndReady={markingsIsolatedAndReady}
                    strokes={safeStrokes}
                    stickyNotes={safeNotes}
                    mnemonics={safeMnemonics}
                    occlusionMasks={safeMasks}
                    showPageCornerTag={pageCount > 1}
                    onAddStroke={onAddStroke}
                    onRemoveStroke={onRemoveStroke}
                    onUpdateStickyNote={onUpdateStickyNote}
                    onDeleteStickyNote={onDeleteStickyNote}
                    onDeleteMnemonic={onDeleteMnemonic}
                    onAddMask={onAddMask}
                    onDeleteMask={onDeleteMask}
                    onTapeTopicHit={onTapeTopicHit}
                    onSaveHitAsCard={onSaveHitAsCard}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapsible Bottom-Docked Visual Filmstrip Navigator */}
      <PageFilmstripNavigator
        key={`filmstrip:${activeDocHash ?? 'none'}`}
        open={filmstripOpen}
        onClose={onToggleFilmstrip}
        session={session}
        pageNumber={pageNumber}
        pageCount={pageCount}
        tocPageOffset={tocPageOffset}
        pageLabels={pageLabels}
        theme={theme}
        dockPosition="right"
        dockCollapsed={true}
        hasMasksOnCurrentPage={hasMasks}
        toc={toc}
        bookmarkedPages={safeBookmarkedSet}
        maskedPages={maskedPageSet}
        annotatedPages={annotatedPageSet}
        onToggleBookmarkCurrent={onToggleBookmark}
        onSelectPage={(p) => onJumpToPage(p, true)}
      />

      {/* Compact SM-2 Spaced Repetition Strip (Only shown when current page has Occlusion Masks) */}
      {hasMasks && (
        <div
          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-35 metro-glass px-2 py-1 flex items-center gap-1.5 whitespace-nowrap"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onToggleRevealAll}
            className="h-7 px-2 text-[11px] font-medium flex items-center gap-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: 'var(--text-primary)' }}
            title="Spacebar"
          >
            {revealAllTapes ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{revealAllTapes ? 'Hide' : 'Reveal'}</span>
          </button>

          <div className="h-3.5 w-px" style={{ backgroundColor: 'var(--border-hairline)' }} />

          <span className="text-[10.5px] font-mono hidden sm:inline px-1" style={{ color: 'var(--text-muted)' }}>
            {ratedFeedback ?? formatDueLabel(pageSM2)}
          </span>

          <button
            type="button"
            onClick={() => handleRate('again')}
            className="h-7 px-2 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'rgba(185,28,28,0.12)', color: 'var(--hy-crimson)' }}
          >
            Again <span className="text-[9.5px] font-mono opacity-80">{intervals.again}</span>
          </button>
          <button
            type="button"
            onClick={() => handleRate('good')}
            className="h-7 px-2 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            Good <span className="text-[9.5px] font-mono opacity-80">{intervals.good}</span>
          </button>
          <button
            type="button"
            onClick={() => handleRate('easy')}
            className="h-7 px-2 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'rgba(4,120,87,0.13)', color: 'var(--hy-emerald)' }}
          >
            Easy <span className="text-[9.5px] font-mono opacity-80">{intervals.easy}</span>
          </button>
        </div>
      )}
    </main>
  );
};
