import React, { useState } from 'react';
import { BookmarkPlus, Layers, X } from 'lucide-react';
import type { DetectedTopicHit, TopicPriority } from '../types/workbook';

interface SubjectHighlightOverlayProps {
  enabled: boolean;
  interactive: boolean;
  hits: DetectedTopicHit[];
  focusedHitId: string | null;
  onTapeHit: (hit: DetectedTopicHit) => void;
  onSaveCard: (hit: DetectedTopicHit) => void;
}

const PRIORITY_STYLE: Record<
  TopicPriority,
  { fill: string; focusFill: string; border: string; label: string; textColor: string }
> = {
  'must-know': {
    fill: 'rgba(185, 28, 28, 0.11)',
    focusFill: 'rgba(185, 28, 28, 0.24)',
    border: 'rgba(185, 28, 28, 0.62)',
    label: 'Must-Know',
    textColor: 'var(--hy-crimson)',
  },
  spotter: {
    fill: 'rgba(4, 120, 87, 0.11)',
    focusFill: 'rgba(4, 120, 87, 0.24)',
    border: 'rgba(4, 120, 87, 0.62)',
    label: 'Spotter',
    textColor: 'var(--hy-emerald)',
  },
  'high-yield': {
    fill: 'rgba(180, 83, 9, 0.11)',
    focusFill: 'rgba(180, 83, 9, 0.24)',
    border: 'rgba(180, 83, 9, 0.58)',
    label: 'High-Yield',
    textColor: 'var(--hy-amber)',
  },
};

/**
 * Renders subtle, pixel-locked tinted washes with hairline underlines over
 * subject-detected high-yield lines inside the exact 1:1 unstretched PDF page container.
 * Clicking a highlight in Read mode reveals a compact exam-angle popover with
 * 1-click Tape Term and Save Card actions.
 */
export const SubjectHighlightOverlay: React.FC<SubjectHighlightOverlayProps> = React.memo(
  ({ enabled, interactive, hits, focusedHitId, onTapeHit, onSaveCard }) => {
    const [selectedHitId, setSelectedHitId] = useState<string | null>(null);
    const [savedId, setSavedId] = useState<string | null>(null);

    if (!enabled || hits.length === 0) return null;

    const hitsWithBoxes = hits.filter((h) => h.boxes.length > 0);
    if (hitsWithBoxes.length === 0) return null;

    const activePopoverHit = selectedHitId
      ? hitsWithBoxes.find((h) => h.id === selectedHitId) ?? null
      : null;

    // Anchor popover safely inside page bounds
    const popoverAnchor = activePopoverHit?.boxes[0];
    const placeAbove = popoverAnchor ? popoverAnchor.y > 0.64 : false;
    const anchorLeftPct = popoverAnchor
      ? Math.min(Math.max(popoverAnchor.x * 100, 4), 52)
      : 8;
    const anchorTopPct = popoverAnchor
      ? placeAbove
        ? Math.max(4, (popoverAnchor.y - 0.02) * 100)
        : Math.min(82, (popoverAnchor.y + popoverAnchor.height + 0.012) * 100)
      : 10;

    return (
      <div className="absolute inset-0 z-14 pointer-events-none select-none">
        {hitsWithBoxes.map((hit) => {
          const style = PRIORITY_STYLE[hit.priority];
          const isFocused = focusedHitId === hit.id || selectedHitId === hit.id;

          return (
            <React.Fragment key={hit.id}>
              {hit.boxes.map((box, bIdx) => (
                <button
                  key={`${hit.id}-b${bIdx}`}
                  type="button"
                  tabIndex={interactive ? 0 : -1}
                  aria-label={`${style.label} · ${hit.category}: ${hit.matchedTerm}`}
                  title={`${style.label} · ${hit.category} — ${hit.matchedTerm} (Click for exam clue & quick tape)`}
                  onClick={(e) => {
                    if (!interactive) return;
                    e.stopPropagation();
                    setSelectedHitId((prev) => (prev === hit.id ? null : hit.id));
                  }}
                  className={`absolute transition-colors duration-150 ${
                    interactive ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
                  }`}
                  style={{
                    left: `${box.x * 100}%`,
                    top: `${box.y * 100}%`,
                    width: `${box.width * 100}%`,
                    height: `${box.height * 100}%`,
                    backgroundColor: isFocused ? style.focusFill : style.fill,
                    borderBottom: `1.5px solid ${style.border}`,
                    boxShadow: isFocused ? `0 0 0 1.5px ${style.border}` : 'none',
                    borderRadius: '1px',
                  }}
                />
              ))}
            </React.Fragment>
          );
        })}

        {interactive && activePopoverHit && popoverAnchor && (
          <div
            role="dialog"
            aria-label="Detected high-yield topic"
            onClick={(e) => e.stopPropagation()}
            className="absolute z-30 w-[268px] max-w-[88%] p-2.5 pointer-events-auto metro-glass"
            style={{
              left: `${anchorLeftPct}%`,
              top: `${anchorTopPct}%`,
              transform: placeAbove ? 'translateY(-100%)' : 'none',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div
                  className="text-[10.5px] font-mono font-semibold flex items-center gap-1.5 flex-wrap"
                  style={{ color: PRIORITY_STYLE[activePopoverHit.priority].textColor }}
                >
                  <span>{PRIORITY_STYLE[activePopoverHit.priority].label}</span>
                  <span style={{ color: 'var(--text-muted)' }}>·</span>
                  <span style={{ color: 'var(--text-secondary)' }}>{activePopoverHit.category}</span>
                </div>
                <div
                  className="text-[12px] font-semibold mt-0.5 leading-snug"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {activePopoverHit.matchedTerm}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHitId(null)}
                aria-label="Close topic clue"
                className="p-0.5 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <p
              className="text-[11px] leading-relaxed mt-1.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              {activePopoverHit.questionAngle}
            </p>

            <div
              className="mt-2 pt-2 border-t flex items-center gap-1.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <button
                type="button"
                onClick={() => {
                  onTapeHit(activePopoverHit);
                  setSelectedHitId(null);
                }}
                className="kts-row-btn flex-1 inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <Layers className="w-3 h-3" />
                <span>Tape Term</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveCard(activePopoverHit);
                  setSavedId(activePopoverHit.id);
                  window.setTimeout(() => setSavedId(null), 1600);
                }}
                className="kts-row-btn flex-1 inline-flex items-center justify-center gap-1 whitespace-nowrap"
              >
                <BookmarkPlus className="w-3 h-3" />
                <span>{savedId === activePopoverHit.id ? 'Card Saved' : '+ Card'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  },
);

SubjectHighlightOverlay.displayName = 'SubjectHighlightOverlay';
