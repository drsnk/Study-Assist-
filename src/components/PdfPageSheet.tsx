import React, { useEffect, useRef, useState } from 'react';
import type {
  DetectedTopicHit,
  HighYieldRegion,
  InkStroke,
  InkTool,
  MnemonicCard,
  OcclusionMask,
  StickyNote,
  TapeColor,
  TextBox,
  ThemeMode,
} from '../types/workbook';
import type { LoadedPdfSession } from '../lib/pdfEngine';
import { destroyCanvasBuffer, extractPageTextBoxes } from '../lib/pdfEngine';
import { renderSampleWorkbookPage } from '../data/sampleWorkbook';
import { PageAnnotationOverlay } from './PageAnnotationOverlay';
import { OcclusionOverlay } from './OcclusionOverlay';
import { HighYieldOverlay } from './HighYieldOverlay';
import { SubjectHighlightOverlay } from './SubjectHighlightOverlay';

interface PdfPageSheetProps {
  session: LoadedPdfSession;
  pageNum: number;
  pageLabel: string;
  sheetWidth: number;
  sheetHeight: number;
  highYieldRegions: HighYieldRegion[];
  topicHits: DetectedTopicHit[];
  showTopicHighlights: boolean;
  focusedHitId: string | null;
  theme: ThemeMode;
  annotationMode: boolean;
  annotationTool: InkTool;
  penColor: string;
  highlighterColor: string;
  penWidth: number;
  tapeMode: boolean;
  highYieldDimmer: boolean;
  revealAllTapes: boolean;
  defaultTapeColor: TapeColor;
  markingsIsolatedAndReady: boolean;
  strokes: InkStroke[];
  stickyNotes: StickyNote[];
  mnemonics: MnemonicCard[];
  occlusionMasks: OcclusionMask[];
  showPageCornerTag?: boolean;
  onAddStroke: (s: InkStroke) => void;
  onRemoveStroke: (id: string) => void;
  onUpdateStickyNote: (n: StickyNote) => void;
  onDeleteStickyNote: (id: string) => void;
  onDeleteMnemonic: (id: string) => void;
  onAddMask: (m: OcclusionMask) => void;
  onDeleteMask: (id: string) => void;
  onTapeTopicHit: (hit: DetectedTopicHit) => void;
  onSaveHitAsCard: (hit: DetectedTopicHit) => void;
}

export const PdfPageSheet: React.FC<PdfPageSheetProps> = React.memo(
  ({
    session,
    pageNum,
    pageLabel,
    sheetWidth,
    sheetHeight,
    highYieldRegions,
    topicHits,
    showTopicHighlights,
    focusedHitId,
    theme,
    annotationMode,
    annotationTool,
    penColor,
    highlighterColor,
    penWidth,
    tapeMode,
    highYieldDimmer,
    revealAllTapes,
    defaultTapeColor,
    markingsIsolatedAndReady,
    strokes,
    stickyNotes,
    mnemonics,
    occlusionMasks,
    showPageCornerTag = false,
    onAddStroke,
    onRemoveStroke,
    onUpdateStickyNote,
    onDeleteStickyNote,
    onDeleteMnemonic,
    onAddMask,
    onDeleteMask,
    onTapeTopicHit,
    onSaveHitAsCard,
  }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const renderedKeyRef = useRef<string>('');
    const [painted, setPainted] = useState(false);
    // Exact unstretched aspect ratio of THIS specific page (prevents ANY overlay misalignment on mixed/rotated pages)
    const [pageTrueAspect, setPageTrueAspect] = useState<number | null>(null);
    const [textBoxes, setTextBoxes] = useState<TextBox[]>([]);

    // Compute exact 1:1 unstretched rendered box inside (sheetWidth, sheetHeight)
    const fallbackAspect = sheetWidth / Math.max(1, sheetHeight);
    const effectiveAspect = pageTrueAspect ?? fallbackAspect;
    const fitScaleH = Math.min(sheetHeight, sheetWidth / Math.max(0.1, effectiveAspect));
    const exactBoxW = fitScaleH * effectiveAspect;
    const exactBoxH = fitScaleH;

    // Reset page-specific geometry when doc or page changes
    useEffect(() => {
      setPageTrueAspect(null);
      setTextBoxes([]);
    }, [session.docHash, pageNum]);

    // Load exact PDF text bounding boxes when Tape mode is enabled (or cached immediately)
    useEffect(() => {
      if (!tapeMode || session.isSample || !session.pdfDoc) return;
      let cancelled = false;
      extractPageTextBoxes(session, pageNum)
        .then((boxes) => {
          if (!cancelled) setTextBoxes(boxes);
        })
        .catch(() => {
          if (!cancelled) setTextBoxes([]);
        });
      return () => {
        cancelled = true;
      };
    }, [session, pageNum, tapeMode]);

    // Render strictly when document, page number, or stable sheet geometry changes — NEVER on active-page scroll transitions
    useEffect(() => {
      const renderKey = `${session.docHash}:${pageNum}:${sheetWidth}x${sheetHeight}`;
      if (renderedKeyRef.current === renderKey) return;

      let cancelled = false;
      let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;
      const canvas = canvasRef.current;
      if (!canvas || sheetWidth <= 0 || sheetHeight <= 0) return;

      const draw = async () => {
        try {
          if (session.isSample || !session.pdfDoc) {
            if (!cancelled && canvasRef.current) {
              const sampleAspect = 800 / 1131;
              const sH = Math.min(sheetHeight, sheetWidth / sampleAspect);
              const sW = sH * sampleAspect;
              const boxes = renderSampleWorkbookPage(
                canvasRef.current,
                pageNum,
                sW,
                sH,
              );
              setPageTrueAspect(sampleAspect);
              setTextBoxes(boxes);
              renderedKeyRef.current = renderKey;
              setPainted(true);
            }
            return;
          }

          const safePage = Math.min(Math.max(1, pageNum), session.pageCount);
          const page = await session.pdfDoc.getPage(safePage);
          if (cancelled) {
            page.cleanup();
            return;
          }

          const unscaled = page.getViewport({ scale: 1 });
          const trueAspect = unscaled.width / Math.max(1, unscaled.height);
          const targetCssScale = Math.min(
            sheetWidth / Math.max(1, unscaled.width),
            sheetHeight / Math.max(1, unscaled.height),
          );
          const targetCssW = unscaled.width * targetCssScale;
          const targetCssH = unscaled.height * targetCssScale;

          // Cap DPR at 1.5 so 5-sheet pre-render window stays razor-sharp yet ultra-light on iPadOS WebKit
          const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
          const renderViewport = page.getViewport({ scale: targetCssScale * dpr });

          const c = canvasRef.current;
          if (!c || cancelled) {
            page.cleanup();
            return;
          }

          const nextW = Math.max(1, Math.round(renderViewport.width));
          const nextH = Math.max(1, Math.round(renderViewport.height));
          if (c.width !== nextW || c.height !== nextH) {
            c.width = nextW;
            c.height = nextH;
          }
          // Lock canvas CSS size 1:1 to exact unstretched PDF viewport dimensions
          c.style.width = `${targetCssW}px`;
          c.style.height = `${targetCssH}px`;

          const ctx = c.getContext('2d', { alpha: false });
          if (!ctx) {
            page.cleanup();
            return;
          }

          renderTask = page.render({
            canvasContext: ctx,
            viewport: renderViewport,
            canvas: c,
          });
          await renderTask.promise;
          page.cleanup();
          if (!cancelled) {
            setPageTrueAspect(trueAspect);
            renderedKeyRef.current = renderKey;
            setPainted(true);
          }
        } catch (err) {
          if ((err as { name?: string })?.name !== 'RenderingCancelledException') {
            console.error(`PDF render error on p.${pageNum}:`, err);
          }
        }
      };

      void draw();

      return () => {
        cancelled = true;
        if (renderTask) {
          try {
            renderTask.cancel();
          } catch {
            // ignore
          }
        }
      };
    }, [session, pageNum, sheetWidth, sheetHeight]);

    // Explicitly reclaim GPU/WebKit backing store when sheet leaves the sliding window
    useEffect(() => {
      const canvas = canvasRef.current;
      return () => {
        renderedKeyRef.current = '';
        destroyCanvasBuffer(canvas);
      };
    }, []);

    const canvasThemeFilter =
      theme === 'dark'
        ? 'pdf-canvas-oled'
        : theme === 'paper'
          ? 'pdf-canvas-paper'
          : '';

    return (
      <div
        className="relative shrink-0 overflow-hidden flex items-center justify-center"
        style={{
          width: `${Math.round(sheetWidth)}px`,
          height: `${Math.round(sheetHeight)}px`,
          boxShadow: 'var(--page-shadow)',
          backgroundColor: 'var(--bg-paper-sheet)',
        }}
      >
        {/* Exact 1:1 Unstretched PDF Viewport Container — locks ALL full-page overlays pixel-for-pixel onto canvas */}
        <div
          className="relative shrink-0"
          style={{
            width: `${exactBoxW}px`,
            height: `${exactBoxH}px`,
          }}
        >
          <canvas
            ref={canvasRef}
            className={`block ${canvasThemeFilter}`}
            style={{
              width: `${exactBoxW}px`,
              height: `${exactBoxH}px`,
            }}
          />

          {!painted && (
            <div
              className="absolute inset-0 flex items-center justify-center text-xs font-mono pointer-events-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-muted)',
              }}
            >
              p.{pageLabel}
            </div>
          )}

          {markingsIsolatedAndReady && (
            <>
              <SubjectHighlightOverlay
                key={`subj-hl:${session.docHash}:${pageNum}`}
                enabled={showTopicHighlights}
                interactive={!tapeMode && !annotationMode}
                hits={topicHits}
                focusedHitId={focusedHitId}
                onTapeHit={onTapeTopicHit}
                onSaveCard={onSaveHitAsCard}
              />

              <HighYieldOverlay
                key={`hy:${session.docHash}:${pageNum}`}
                docHash={session.docHash}
                enabled={highYieldDimmer}
                regions={highYieldRegions}
                pageNumber={pageNum}
              />

              <PageAnnotationOverlay
                key={`ann:${session.docHash}:${pageNum}`}
                docHash={session.docHash}
                pageNumber={pageNum}
                pageAspect={effectiveAspect}
                theme={theme}
                active={annotationMode}
                tool={annotationTool}
                penColor={penColor}
                highlighterColor={highlighterColor}
                penWidth={penWidth}
                strokes={strokes}
                stickyNotes={stickyNotes}
                mnemonics={mnemonics}
                onAddStroke={onAddStroke}
                onRemoveStroke={onRemoveStroke}
                onUpdateStickyNote={onUpdateStickyNote}
                onDeleteStickyNote={onDeleteStickyNote}
                onDeleteMnemonic={onDeleteMnemonic}
              />

              <OcclusionOverlay
                key={`occ:${session.docHash}:${pageNum}`}
                docHash={session.docHash}
                pageNumber={pageNum}
                drawMode={tapeMode}
                defaultColor={defaultTapeColor}
                masks={occlusionMasks}
                textBoxes={textBoxes}
                revealAll={revealAllTapes}
                onAddMask={onAddMask}
                onDeleteMask={onDeleteMask}
              />
            </>
          )}
        </div>

        {showPageCornerTag && (
          <div
            className="absolute bottom-1 right-1.5 px-1.5 py-0.5 text-[10px] font-mono tabular-nums pointer-events-none select-none opacity-80 z-30"
            style={{
              backgroundColor: 'var(--bg-glass)',
              color: 'var(--text-muted)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            {pageLabel}
          </div>
        )}
      </div>
    );
  },
);

PdfPageSheet.displayName = 'PdfPageSheet';
