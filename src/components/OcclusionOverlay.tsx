import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type {
  OcclusionMask,
  OcclusionRect,
  TapeColor,
  TextBox,
} from '../types/workbook';

interface OcclusionOverlayProps {
  docHash: string;
  pageNumber: number;
  drawMode: boolean;
  defaultColor: TapeColor;
  masks: OcclusionMask[];
  textBoxes: TextBox[];
  revealAll: boolean;
  onAddMask: (mask: OcclusionMask) => void;
  onDeleteMask: (maskId: string) => void;
}

export const TAPE_PALETTE: Record<
  TapeColor,
  { bg: string; revealBg: string; border: string; label: string; swatch: string }
> = {
  azure: {
    bg: '#1e4d8c',
    revealBg: 'rgba(30, 77, 140, 0.10)',
    border: '#173e73',
    label: 'Academic Cobalt',
    swatch: '#1e4d8c',
  },
  amber: {
    bg: '#b45309',
    revealBg: 'rgba(180, 83, 9, 0.12)',
    border: '#92400e',
    label: 'Recall Amber',
    swatch: '#d97706',
  },
  crimson: {
    bg: '#b91c1c',
    revealBg: 'rgba(185, 28, 28, 0.10)',
    border: '#991b1b',
    label: 'High-Yield Crimson',
    swatch: '#dc2626',
  },
  slate: {
    bg: '#1f1d19',
    revealBg: 'rgba(31, 29, 25, 0.10)',
    border: '#3f3b34',
    label: 'Archival Ink',
    swatch: '#1f1d19',
  },
};

interface DragBox {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface SnappedSelection {
  rects: OcclusionRect[];
  outer: OcclusionRect;
  label?: string;
  snappedToText: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function padRect(r: OcclusionRect): OcclusionRect {
  // Subtle proportional typographic padding so ascenders/descenders are 100% covered without bloating height
  const padX = Math.min(0.0035, Math.max(0.0018, r.height * 0.14));
  const padY = Math.min(0.003, Math.max(0.0008, r.height * 0.08));
  const x = clamp01(r.x - padX);
  const y = clamp01(r.y - padY);
  const right = clamp01(r.x + r.width + padX);
  const bottom = clamp01(r.y + r.height + padY);
  return {
    x,
    y,
    width: Math.max(0.002, right - x),
    height: Math.max(0.002, bottom - y),
  };
}

function computeOuterBox(rects: OcclusionRect[]): OcclusionRect {
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const r of rects) {
    if (r.x < minX) minX = r.x;
    if (r.y < minY) minY = r.y;
    if (r.x + r.width > maxX) maxX = r.x + r.width;
    if (r.y + r.height > maxY) maxY = r.y + r.height;
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(0.002, maxX - minX),
    height: Math.max(0.002, maxY - minY),
  };
}

function findWordAtPoint(x: number, y: number, textBoxes: TextBox[]): TextBox | null {
  for (let i = 0; i < textBoxes.length; i++) {
    const b = textBoxes[i];
    const tolY = Math.max(0.0025, b.height * 0.22);
    const tolX = 0.003;
    if (
      x >= b.x - tolX &&
      x <= b.x + b.width + tolX &&
      y >= b.y - tolY &&
      y <= b.y + b.height + tolY
    ) {
      return b;
    }
  }
  return null;
}

/**
 * Snaps a user tap or drag selection onto the EXACT underlying PDF text runs.
 * - Single tap on a word -> tight word-sized tape
 * - Drag across phrase/lines -> per-line tight text strips matching exact glyph height & width
 * - Drag over non-text diagram/image -> exact drawn freeform box
 */
function snapSelectionToTextBoxes(
  drag: DragBox,
  textBoxes: TextBox[],
): SnappedSelection | null {
  const minX = Math.min(drag.startX, drag.endX);
  const maxX = Math.max(drag.startX, drag.endX);
  const minY = Math.min(drag.startY, drag.endY);
  const maxY = Math.max(drag.startY, drag.endY);
  const w = maxX - minX;
  const h = maxY - minY;
  const isTap = w < 0.007 && h < 0.007;

  if (textBoxes.length > 0) {
    if (isTap) {
      const hit = findWordAtPoint((minX + maxX) / 2, (minY + maxY) / 2, textBoxes);
      if (hit) {
        const rect = padRect(hit);
        return {
          rects: [rect],
          outer: rect,
          label: hit.text.slice(0, 48),
          snappedToText: true,
        };
      }
      return null;
    }

    // Match any word whose box intersects the drag selection (supports thin horizontal swipes like a highlighter!)
    const matched: TextBox[] = [];
    for (let i = 0; i < textBoxes.length; i++) {
      const b = textBoxes[i];
      const bRight = b.x + b.width;
      const bBottom = b.y + b.height;

      const overlapX = Math.min(maxX, bRight) - Math.max(minX, b.x);
      if (overlapX <= 0) continue;
      // Require meaningful horizontal coverage unless the word is tiny
      if (overlapX < Math.min(b.width * 0.25, 0.008)) continue;

      const overlapY = Math.min(maxY, bBottom) - Math.max(minY, b.y);
      const dragMidY = (minY + maxY) / 2;
      const hitsCenterBand = dragMidY >= b.y - b.height * 0.15 && dragMidY <= bBottom + b.height * 0.15;
      const hasVerticalOverlap = overlapY >= Math.min(b.height, h) * 0.28;

      if (hasVerticalOverlap || (h < b.height * 1.4 && hitsCenterBand)) {
        matched.push(b);
      }
    }

    if (matched.length > 0) {
      // Group matched word boxes into distinct visual text lines
      const sortedByY = [...matched].sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2));
      const lines: TextBox[][] = [];

      for (const box of sortedByY) {
        const boxMidY = box.y + box.height / 2;
        let placed = false;
        for (const line of lines) {
          const ref = line[0];
          const refMidY = ref.y + ref.height / 2;
          const threshold = Math.max(ref.height, box.height) * 0.65;
          if (Math.abs(boxMidY - refMidY) <= threshold) {
            line.push(box);
            placed = true;
            break;
          }
        }
        if (!placed) lines.push([box]);
      }

      // Build tight per-line strips (splitting across wide multi-column table gaps > 9% page width)
      const snappedRects: OcclusionRect[] = [];
      const labelWords: string[] = [];

      for (const line of lines) {
        line.sort((a, b) => a.x - b.x);
        let runMinX = line[0].x;
        let runMaxX = line[0].x + line[0].width;
        let runMinY = line[0].y;
        let runMaxY = line[0].y + line[0].height;
        labelWords.push(line[0].text);

        for (let i = 1; i < line.length; i++) {
          const cur = line[i];
          labelWords.push(cur.text);
          const gap = cur.x - runMaxX;
          if (gap > 0.085) {
            snappedRects.push(
              padRect({
                x: runMinX,
                y: runMinY,
                width: runMaxX - runMinX,
                height: runMaxY - runMinY,
              }),
            );
            runMinX = cur.x;
            runMaxX = cur.x + cur.width;
            runMinY = cur.y;
            runMaxY = cur.y + cur.height;
          } else {
            runMaxX = Math.max(runMaxX, cur.x + cur.width);
            runMinY = Math.min(runMinY, cur.y);
            runMaxY = Math.max(runMaxY, cur.y + cur.height);
          }
        }

        snappedRects.push(
          padRect({
            x: runMinX,
            y: runMinY,
            width: runMaxX - runMinX,
            height: runMaxY - runMinY,
          }),
        );
      }

      return {
        rects: snappedRects,
        outer: computeOuterBox(snappedRects),
        label: labelWords.join(' ').slice(0, 56),
        snappedToText: true,
      };
    }
  }

  // Fallback for diagrams / non-text regions: exact freeform drawn box
  if (w >= 0.008 && h >= 0.006) {
    const freeRect: OcclusionRect = { x: minX, y: minY, width: w, height: h };
    return {
      rects: [freeRect],
      outer: freeRect,
      snappedToText: false,
    };
  }

  return null;
}

export const OcclusionOverlay: React.FC<OcclusionOverlayProps> = React.memo(({
  docHash,
  pageNumber,
  drawMode,
  defaultColor,
  masks,
  textBoxes,
  revealAll,
  onAddMask,
  onDeleteMask,
}) => {
  const [peekedIds, setPeekedIds] = useState<Record<string, boolean>>({});
  const [dragBox, setDragBox] = useState<DragBox | null>(null);
  const [hoverWord, setHoverWord] = useState<TextBox | null>(null);
  const pointerIdRef = useRef<number | null>(null);

  // Strictly wipe transient peek/drag/hover state whenever switching document or page
  useEffect(() => {
    setPeekedIds({});
    setDragBox(null);
    setHoverWord(null);
    pointerIdRef.current = null;
  }, [docHash, pageNumber]);

  useEffect(() => {
    if (!drawMode) {
      setHoverWord(null);
      setDragBox(null);
      pointerIdRef.current = null;
    }
  }, [drawMode]);

  const pageMasks = useMemo(
    () => masks.filter((m) => m.pageNumber === pageNumber),
    [masks, pageNumber],
  );

  // Real-time snapped preview while dragging across text or diagrams
  const livePreview = useMemo(() => {
    if (!dragBox) return null;
    return snapSelectionToTextBoxes(dragBox, textBoxes);
  }, [dragBox, textBoxes]);

  const getNormPos = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    return {
      x: clamp01((e.clientX - rect.left) / w),
      y: clamp01((e.clientY - rect.top) / h),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawMode) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    const { x, y } = getNormPos(e);
    setHoverWord(null);
    setDragBox({ startX: x, startY: y, endX: x, endY: y });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawMode) return;
    const { x, y } = getNormPos(e);

    if (pointerIdRef.current === e.pointerId && dragBox) {
      e.stopPropagation();
      setDragBox((prev) => (prev ? { ...prev, endX: x, endY: y } : null));
      return;
    }

    // Hover feedback: highlight exact word under pointer for instant 1-tap text masking
    if (textBoxes.length > 0 && e.pointerType !== 'touch') {
      const hit = findWordAtPoint(x, y, textBoxes);
      setHoverWord((prev) => (prev === hit ? prev : hit));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drawMode || pointerIdRef.current !== e.pointerId || !dragBox) return;
    pointerIdRef.current = null;
    const { x, y } = getNormPos(e);
    const finalDrag: DragBox = { ...dragBox, endX: x, endY: y };
    const snapped = snapSelectionToTextBoxes(finalDrag, textBoxes);

    if (snapped && snapped.rects.length > 0) {
      onAddMask({
        id: `mask-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        pageNumber,
        x: snapped.outer.x,
        y: snapped.outer.y,
        width: snapped.outer.width,
        height: snapped.outer.height,
        rects: snapped.rects,
        snappedToText: snapped.snappedToText,
        color: defaultColor,
        label: snapped.label,
        createdAt: Date.now(),
      });
    }
    setDragBox(null);
  };

  const togglePeek = (id: string) => {
    setPeekedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activePalette = TAPE_PALETTE[defaultColor] ?? TAPE_PALETTE.azure;

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        if (!dragBox) setHoverWord(null);
      }}
      onPointerCancel={() => {
        pointerIdRef.current = null;
        setDragBox(null);
        setHoverWord(null);
      }}
      className={`absolute inset-0 z-25 ${
        drawMode ? 'pointer-events-auto cursor-text' : 'pointer-events-none'
      }`}
      style={{ touchAction: drawMode ? 'none' : 'auto' }}
    >
      {/* Hover Word Snap Target (1-tap exact word occlusion preview) */}
      {drawMode && !dragBox && hoverWord && (() => {
        const preview = padRect(hoverWord);
        return (
          <div
            className="absolute pointer-events-none rounded-[1.5px] box-border"
            style={{
              left: `${preview.x * 100}%`,
              top: `${preview.y * 100}%`,
              width: `${preview.width * 100}%`,
              height: `${preview.height * 100}%`,
              backgroundColor: activePalette.revealBg,
              border: `1px solid ${activePalette.border}`,
            }}
          />
        );
      })()}

      {/* Persisted Masks — 100% proportional % geometry locked 1:1 to exact PDF canvas dimensions */}
      {pageMasks.map((mask) => {
        const isRevealed = revealAll || Boolean(peekedIds[mask.id]);
        const palette = TAPE_PALETTE[mask.color] ?? TAPE_PALETTE.azure;
        const strips: OcclusionRect[] =
          mask.rects && mask.rects.length > 0
            ? mask.rects
            : [{ x: mask.x, y: mask.y, width: mask.width, height: mask.height }];

        return (
          <React.Fragment key={`${docHash}:${mask.id}`}>
            {strips.map((strip, stripIdx) => (
              <div
                key={`${docHash}:${mask.id}:${stripIdx}`}
                role="button"
                tabIndex={stripIdx === 0 ? 0 : -1}
                aria-label={
                  isRevealed
                    ? `Hide occlusion tape${mask.label ? `: ${mask.label}` : ''}`
                    : `Tap to peek hidden text${mask.label ? ` (${mask.label})` : ''}`
                }
                title={isRevealed ? 'Tap to cover again' : 'Tap to peek hidden text'}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!drawMode) togglePeek(mask.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    togglePeek(mask.id);
                  }
                }}
                className="absolute pointer-events-auto group box-border rounded-[1.5px] cursor-pointer select-none transition-colors duration-100"
                style={{
                  left: `${strip.x * 100}%`,
                  top: `${strip.y * 100}%`,
                  width: `${strip.width * 100}%`,
                  height: `${strip.height * 100}%`,
                  backgroundColor: isRevealed ? palette.revealBg : palette.bg,
                  border: isRevealed
                    ? `1px dashed ${palette.border}`
                    : `0.5px solid ${palette.border}`,
                }}
              >
                {/* Floating external delete micro-button in Tape Mode (never inflates or distorts text-matched tape height!) */}
                {drawMode && stripIdx === 0 && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteMask(mask.id);
                    }}
                    title="Remove tape"
                    aria-label="Remove occlusion tape"
                    className="absolute -top-2.5 -right-2.5 h-4 w-4 rounded-full flex items-center justify-center bg-neutral-900 text-white hover:bg-red-600 shadow-sm cursor-pointer z-30"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            ))}
          </React.Fragment>
        );
      })}

      {/* Live Drag Preview: renders exact snapped text strips in real time as you drag */}
      {dragBox && (
        <>
          {livePreview ? (
            livePreview.rects.map((r, idx) => (
              <div
                key={`preview:${idx}`}
                className="absolute pointer-events-none box-border rounded-[1.5px]"
                style={{
                  left: `${r.x * 100}%`,
                  top: `${r.y * 100}%`,
                  width: `${r.width * 100}%`,
                  height: `${r.height * 100}%`,
                  backgroundColor: activePalette.bg,
                  opacity: 0.78,
                  border: `1px solid ${activePalette.border}`,
                }}
              />
            ))
          ) : (
            <div
              className="absolute pointer-events-none box-border rounded-[1.5px]"
              style={{
                left: `${Math.min(dragBox.startX, dragBox.endX) * 100}%`,
                top: `${Math.min(dragBox.startY, dragBox.endY) * 100}%`,
                width: `${Math.abs(dragBox.endX - dragBox.startX) * 100}%`,
                height: `${Math.abs(dragBox.endY - dragBox.startY) * 100}%`,
                backgroundColor: activePalette.revealBg,
                border: `1px dashed ${activePalette.border}`,
              }}
            />
          )}
        </>
      )}
    </div>
  );
});
