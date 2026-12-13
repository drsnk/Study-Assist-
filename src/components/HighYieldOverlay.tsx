import React from 'react';
import type { HighYieldRegion } from '../types/workbook';

interface HighYieldOverlayProps {
  docHash: string;
  enabled: boolean;
  regions: HighYieldRegion[];
  pageNumber: number;
}

const KIND_META: Record<
  HighYieldRegion['kind'],
  { label: string; stroke: string }
> = {
  doc: { label: 'DOC', stroke: '#dc2626' },
  ci: { label: 'c/i', stroke: '#d97706' },
  se: { label: 's/e', stroke: '#ea580c' },
  capsule: { label: 'HIGH YIELD', stroke: '#dc2626' },
  mnemonic: { label: 'MNEMONIC', stroke: '#7c3aed' },
  formula: { label: 'FORMULA', stroke: '#0284c7' },
};

/**
 * High-Yield Sweep Dimmer: dims surrounding lecture text via an SVG mask while
 * keeping faculty-emphasized DOC, c/i, s/e, formulas, and mnemonic regions crisp & bright.
 */
export const HighYieldOverlay: React.FC<HighYieldOverlayProps> = React.memo(({
  docHash,
  enabled,
  regions,
  pageNumber,
}) => {
  if (!enabled) return null;

  const maskId = `hy-spotlight-mask-${docHash.slice(0, 8)}-${pageNumber}`;

  return (
    <div className="absolute inset-0 z-15 pointer-events-none">
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="1000" height="1000" fill="white" />
            {regions.map((r) => (
              <rect
                key={r.id}
                x={r.x * 1000}
                y={r.y * 1000}
                width={r.width * 1000}
                height={r.height * 1000}
                fill="black"
              />
            ))}
          </mask>
        </defs>

        <rect
          x="0"
          y="0"
          width="1000"
          height="1000"
          fill="rgba(7, 10, 16, 0.56)"
          mask={`url(#${maskId})`}
        />

        {regions.map((r) => {
          const meta = KIND_META[r.kind];
          return (
            <rect
              key={`outline-${r.id}`}
              x={r.x * 1000}
              y={r.y * 1000}
              width={r.width * 1000}
              height={r.height * 1000}
              fill="none"
              stroke={meta.stroke}
              strokeWidth="2.5"
            />
          );
        })}
      </svg>

      {regions.length === 0 && (
        <div
          className="absolute top-12 left-1/2 -translate-x-1/2 metro-glass px-3 py-1.5 text-xs font-medium"
          style={{ color: 'var(--text-primary)' }}
        >
          No DOC, c/i, s/e, or mnemonic markers detected on page {pageNumber}
        </div>
      )}
    </div>
  );
});
