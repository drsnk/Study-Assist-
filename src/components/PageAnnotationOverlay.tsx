import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GripHorizontal, Trash2, X } from 'lucide-react';
import type {
  InkStroke,
  InkTool,
  MnemonicCard,
  NormalizedPoint,
  StickyNote,
  ThemeMode,
} from '../types/workbook';

export const PEN_COLORS = [
  { id: 'cobalt', hex: '#1e4d8c', label: 'Clinical Blue' },
  { id: 'crimson', hex: '#dc2626', label: 'High-Yield Red' },
  { id: 'ink', hex: '#0f172a', label: 'Ink Black' },
  { id: 'emerald', hex: '#059669', label: 'Emerald' },
  { id: 'violet', hex: '#7c3aed', label: 'Violet' },
] as const;

export const HIGHLIGHTER_COLORS = [
  { id: 'gold', hex: '#facc15', label: 'Yellow Highlight' },
  { id: 'mint', hex: '#4ade80', label: 'Green Highlight' },
  { id: 'rose', hex: '#fb7185', label: 'Pink Highlight' },
  { id: 'sky', hex: '#38bdf8', label: 'Blue Highlight' },
] as const;

const NOTE_ACCENTS: Record<StickyNote['accent'], string> = {
  azure: '#0284c7',
  amber: '#d97706',
  crimson: '#dc2626',
  emerald: '#059669',
};

const ACCENT_ORDER: StickyNote['accent'][] = ['amber', 'azure', 'crimson', 'emerald'];

interface PageAnnotationOverlayProps {
  docHash: string;
  pageNumber: number;
  pageAspect: number;
  theme: ThemeMode;
  active: boolean;
  tool: InkTool;
  penColor: string;
  highlighterColor: string;
  penWidth: number;
  strokes: InkStroke[];
  stickyNotes: StickyNote[];
  mnemonics: MnemonicCard[];
  onAddStroke: (stroke: InkStroke) => void;
  onRemoveStroke: (strokeId: string) => void;
  onUpdateStickyNote: (note: StickyNote) => void;
  onDeleteStickyNote: (noteId: string) => void;
  onDeleteMnemonic: (cardId: string) => void;
}

function pointsToSmoothSvgPath(points: NormalizedPoint[], w: number, h: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    const x = points[0].x * w;
    const y = points[0].y * h;
    return `M ${x.toFixed(1)} ${y.toFixed(1)} L ${(x + 0.5).toFixed(1)} ${(y + 0.5).toFixed(1)}`;
  }

  let d = `M ${(points[0].x * w).toFixed(1)} ${(points[0].y * h).toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const cx = points[i].x * w;
    const cy = points[i].y * h;
    const nx = ((points[i].x + points[i + 1].x) / 2) * w;
    const ny = ((points[i].y + points[i + 1].y) / 2) * h;
    d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)}, ${nx.toFixed(1)} ${ny.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${(last.x * w).toFixed(1)} ${(last.y * h).toFixed(1)}`;
  return d;
}

function pointToSegmentDistSq(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) return (px - ax) ** 2 + (py - ay) ** 2;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return (px - projX) ** 2 + (py - projY) ** 2;
}

function strokeHitByPoint(
  stroke: InkStroke,
  pt: NormalizedPoint,
  vbW: number,
  vbH: number,
): boolean {
  const px = pt.x * vbW;
  const py = pt.y * vbH;
  const hitRadius = Math.max(14, stroke.width * 0.85 + 8);
  const hitRadiusSq = hitRadius * hitRadius;
  const pts = stroke.points;
  if (pts.length === 0) return false;
  if (pts.length === 1) {
    return (px - pts[0].x * vbW) ** 2 + (py - pts[0].y * vbH) ** 2 <= hitRadiusSq;
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const dSq = pointToSegmentDistSq(
      px,
      py,
      pts[i].x * vbW,
      pts[i].y * vbH,
      pts[i + 1].x * vbW,
      pts[i + 1].y * vbH,
    );
    if (dSq <= hitRadiusSq) return true;
  }
  return false;
}

export const PageAnnotationOverlay: React.FC<PageAnnotationOverlayProps> = React.memo(
  ({
    docHash,
    pageNumber,
    pageAspect,
    theme,
    active,
    tool,
    penColor,
    highlighterColor,
    penWidth,
    strokes,
    stickyNotes,
    mnemonics,
    onAddStroke,
    onRemoveStroke,
    onUpdateStickyNote,
    onDeleteStickyNote,
    onDeleteMnemonic,
  }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [draftPoints, setDraftPoints] = useState<NormalizedPoint[] | null>(null);
    const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
    const [draggingNote, setDraggingNote] = useState<{
      id: string;
      offsetX: number;
      offsetY: number;
    } | null>(null);

    const activePointerId = useRef<number | null>(null);
    const erasedIdsRef = useRef<Set<string>>(new Set());

    // Immediately wipe any in-progress stroke or drag when switching documents/pages
    useEffect(() => {
      setDraftPoints(null);
      setEditingNoteId(null);
      setDraggingNote(null);
      activePointerId.current = null;
      erasedIdsRef.current.clear();
    }, [docHash, pageNumber]);

    const pageStrokes = useMemo(
      () => strokes.filter((s) => s.pageNumber === pageNumber),
      [strokes, pageNumber],
    );
    const pageNotes = useMemo(
      () => stickyNotes.filter((n) => n.pageNumber === pageNumber),
      [stickyNotes, pageNumber],
    );
    const pageMnemonics = useMemo(
      () => mnemonics.filter((m) => m.pageNumber === pageNumber),
      [mnemonics, pageNumber],
    );

    // Proportional full-page SVG viewBox (uniform circular stroke thickness in X and Y!)
    const VB_W = 1000;
    const VB_H = Math.max(300, Math.round(VB_W / Math.max(0.25, pageAspect)));

    const getRelativePoint = (e: React.PointerEvent<SVGSVGElement>): NormalizedPoint => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
      return { x, y, p: e.pressure || 0.5 };
    };

    const eraseAtPoint = (pt: NormalizedPoint) => {
      for (const stroke of pageStrokes) {
        if (erasedIdsRef.current.has(stroke.id)) continue;
        if (strokeHitByPoint(stroke, pt, VB_W, VB_H)) {
          erasedIdsRef.current.add(stroke.id);
          onRemoveStroke(stroke.id);
        }
      }
    };

    const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
      if (!active) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      activePointerId.current = e.pointerId;
      const pt = getRelativePoint(e);

      if (tool === 'eraser') {
        erasedIdsRef.current.clear();
        eraseAtPoint(pt);
        return;
      }

      setDraftPoints([pt]);
    };

    const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
      if (!active || activePointerId.current !== e.pointerId) return;
      e.stopPropagation();
      const pt = getRelativePoint(e);

      if (tool === 'eraser') {
        eraseAtPoint(pt);
        return;
      }

      if (!draftPoints) return;
      const prev = draftPoints[draftPoints.length - 1];
      const dx = pt.x - prev.x;
      const dy = pt.y - prev.y;
      if (dx * dx + dy * dy < 0.000008) return;
      setDraftPoints((curr) => (curr ? [...curr, pt] : [pt]));
    };

    const finishStroke = (e: React.PointerEvent<SVGSVGElement>) => {
      if (activePointerId.current !== e.pointerId) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      activePointerId.current = null;
      erasedIdsRef.current.clear();

      if (tool !== 'eraser' && draftPoints && draftPoints.length >= 1) {
        onAddStroke({
          id: `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          pageNumber,
          tool: tool === 'highlighter' ? 'highlighter' : 'pen',
          color: tool === 'highlighter' ? highlighterColor : penColor,
          width: tool === 'highlighter' ? 18 : penWidth,
          points: draftPoints,
          createdAt: Date.now(),
        });
      }
      setDraftPoints(null);
    };

    // Full-page sticky note drag handlers
    const startDraggingNote = (e: React.PointerEvent<HTMLDivElement>, note: StickyNote) => {
      const container = containerRef.current;
      if (!container) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = container.getBoundingClientRect();
      const pointerX = (e.clientX - rect.left) / Math.max(1, rect.width);
      const pointerY = (e.clientY - rect.top) / Math.max(1, rect.height);
      setDraggingNote({
        id: note.id,
        offsetX: pointerX - note.x,
        offsetY: pointerY - note.y,
      });
    };

    const moveDraggingNote = (e: React.PointerEvent<HTMLDivElement>, note: StickyNote) => {
      if (!draggingNote || draggingNote.id !== note.id) return;
      const container = containerRef.current;
      if (!container) return;
      e.stopPropagation();
      const rect = container.getBoundingClientRect();
      const nextX = Math.max(
        0.01,
        Math.min(0.73, (e.clientX - rect.left) / Math.max(1, rect.width) - draggingNote.offsetX),
      );
      const nextY = Math.max(
        0.01,
        Math.min(0.84, (e.clientY - rect.top) / Math.max(1, rect.height) - draggingNote.offsetY),
      );
      onUpdateStickyNote({
        ...note,
        x: Number(nextX.toFixed(4)),
        y: Number(nextY.toFixed(4)),
        updatedAt: Date.now(),
      });
    };

    const endDraggingNote = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!draggingNote) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setDraggingNote(null);
    };

    const highlightBlend = theme === 'dark' ? 'screen' : 'multiply';

    return (
      <div
        ref={containerRef}
        className={`absolute inset-0 z-20 ${
          active ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Full-Page Vector Freehand Ink & Highlighter Canvas */}
        <svg
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          preserveAspectRatio="none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full h-full block"
          style={{
            touchAction: active ? 'none' : 'auto',
            cursor: active
              ? tool === 'eraser'
                ? 'cell'
                : 'crosshair'
              : 'default',
          }}
        >
          {/* Highlighter pass with multiply/screen blend so PDF text remains razor-sharp */}
          <g style={{ mixBlendMode: highlightBlend }}>
            {pageStrokes
              .filter((s) => s.tool === 'highlighter')
              .map((stroke) => (
                <path
                  key={stroke.id}
                  d={pointsToSmoothSvgPath(stroke.points, VB_W, VB_H)}
                  fill="none"
                  stroke={stroke.color}
                  strokeWidth={stroke.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.38}
                  style={{ pointerEvents: 'none' }}
                />
              ))}
            {draftPoints && draftPoints.length > 0 && tool === 'highlighter' && (
              <path
                d={pointsToSmoothSvgPath(draftPoints, VB_W, VB_H)}
                fill="none"
                stroke={highlighterColor}
                strokeWidth={18}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={0.38}
              />
            )}
          </g>

          {/* Crisp Pen ink pass */}
          <g>
            {pageStrokes
              .filter((s) => s.tool !== 'highlighter')
              .map((stroke) => (
                <path
                  key={stroke.id}
                  d={pointsToSmoothSvgPath(stroke.points, VB_W, VB_H)}
                  fill="none"
                  stroke={stroke.color}
                  strokeWidth={stroke.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.94}
                  style={{ pointerEvents: 'none' }}
                />
              ))}
            {draftPoints && draftPoints.length > 0 && tool === 'pen' && (
              <path
                d={pointsToSmoothSvgPath(draftPoints, VB_W, VB_H)}
                fill="none"
                stroke={penColor}
                strokeWidth={penWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={0.94}
              />
            )}
          </g>
        </svg>

        {/* Full-Page Draggable Sticky Notes */}
        {pageNotes.map((note) => {
          const isEditing = editingNoteId === note.id;
          const clampedX = Math.max(1, Math.min(73, note.x * 100));
          const clampedY = Math.max(1, Math.min(84, note.y * 100));

          return (
            <div
              key={note.id}
              className="absolute z-25 w-[26%] min-w-[144px] max-w-[216px] p-2 text-[11px] leading-snug pointer-events-auto shadow-sm"
              style={{
                left: `${clampedX}%`,
                top: `${clampedY}%`,
                backgroundColor: 'var(--bg-glass-strong)',
                border: `1px solid ${NOTE_ACCENTS[note.accent]}`,
                color: 'var(--text-primary)',
              }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div
                onPointerDown={(e) => startDraggingNote(e, note)}
                onPointerMove={(e) => moveDraggingNote(e, note)}
                onPointerUp={endDraggingNote}
                onPointerCancel={endDraggingNote}
                title="Drag to move note anywhere on page"
                className="flex items-center justify-between gap-1 mb-1 pb-1 border-b cursor-grab active:cursor-grabbing select-none touch-none"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <span
                  className="flex items-center gap-1 text-[10px] font-mono font-semibold"
                  style={{ color: NOTE_ACCENTS[note.accent] }}
                >
                  <GripHorizontal className="w-3 h-3 opacity-75" />
                  Note
                </span>
                <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
                  {active && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextIdx = (ACCENT_ORDER.indexOf(note.accent) + 1) % ACCENT_ORDER.length;
                        onUpdateStickyNote({
                          ...note,
                          accent: ACCENT_ORDER[nextIdx],
                          updatedAt: Date.now(),
                        });
                      }}
                      title="Cycle note color"
                      aria-label="Cycle note color"
                      className="w-2.5 h-2.5 rounded-[1px] cursor-pointer"
                      style={{ backgroundColor: NOTE_ACCENTS[note.accent] }}
                    />
                  )}
                  {(active || isEditing) && (
                    <button
                      type="button"
                      onClick={() => onDeleteStickyNote(note.id)}
                      aria-label="Delete note"
                      className="p-0.5 hover:opacity-70 cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
              {active || isEditing ? (
                <textarea
                  rows={3}
                  value={note.text}
                  placeholder="Type clinical note..."
                  onFocus={() => setEditingNoteId(note.id)}
                  onBlur={() => setEditingNoteId(null)}
                  onChange={(e) =>
                    onUpdateStickyNote({
                      ...note,
                      text: e.target.value,
                      updatedAt: Date.now(),
                    })
                  }
                  className="w-full bg-transparent text-[11px] outline-none resize-none leading-snug select-text"
                  style={{ color: 'var(--text-primary)' }}
                />
              ) : (
                <p
                  onClick={() => setEditingNoteId(note.id)}
                  className="whitespace-pre-wrap select-text cursor-text"
                >
                  {note.text || 'Click to edit note...'}
                </p>
              )}
            </div>
          );
        })}

        {/* Pinned Mnemonic Cards */}
        {pageMnemonics.length > 0 && (
          <div
            className="absolute right-2.5 bottom-7 z-25 w-[28%] min-w-[156px] max-w-[230px] space-y-1.5 pointer-events-auto"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {pageMnemonics.map((card) => (
              <div
                key={card.id}
                className="p-2 text-[11px] leading-snug shadow-sm"
                style={{
                  backgroundColor: 'var(--bg-glass-strong)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <div className="flex items-start justify-between gap-1">
                  <span
                    className="font-display font-bold text-[11.5px]"
                    style={{ color: 'var(--accent)' }}
                  >
                    {card.trigger}
                  </span>
                  {active && (
                    <button
                      type="button"
                      onClick={() => onDeleteMnemonic(card.id)}
                      aria-label="Remove mnemonic"
                      className="p-0.5 hover:opacity-70 cursor-pointer shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <p
                  className="mt-1 text-[10.5px] leading-snug"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {card.expansion}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  },
);

PageAnnotationOverlay.displayName = 'PageAnnotationOverlay';
