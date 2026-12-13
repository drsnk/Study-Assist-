import React, { useMemo, useRef, useState } from 'react';
import { Clock, Search, X } from 'lucide-react';
import type { TocEntry } from '../types/workbook';

interface TocDrawerProps {
  open: boolean;
  onClose: () => void;
  entries: TocEntry[];
  currentPage: number;
  pageCount: number;
  indexingProgress: { scanned: number; total: number } | null;
  onJumpToPage: (page: number) => void;
}

const ROW_HEIGHT = 48;
const OVERSCAN = 6;

export const TocDrawer: React.FC<TocDrawerProps> = ({
  open,
  onClose,
  entries,
  currentPage,
  pageCount,
  indexingProgress,
  onJumpToPage,
}) => {
  const [query, setQuery] = useState('');
  const [directPage, setDirectPage] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        (e.timestamp && e.timestamp.includes(q)) ||
        String(e.pageNumber).includes(q),
    );
  }, [entries, query]);

  if (!open) return null;

  const viewportH = listRef.current?.clientHeight || 560;
  const totalHeight = filtered.length * ROW_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(viewportH / ROW_HEIGHT) + OVERSCAN * 2;
  const endIndex = Math.min(filtered.length, startIndex + visibleCount);
  const visibleItems = filtered.slice(startIndex, endIndex);

  const handleDirectJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(directPage, 10);
    if (!Number.isNaN(num) && num >= 1 && num <= pageCount) {
      onJumpToPage(num);
      setDirectPage('');
    }
  };

  return (
    <aside
      aria-label="Chapters and Timestamps"
      className="h-[46vh] md:h-full w-full md:w-[270px] lg:w-[310px] shrink-0 border-b md:border-b-0 md:border-r flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div
        className="flex items-center justify-between px-4 py-2.5 border-b shrink-0"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Chapters & Timestamps
          </h2>
          <p className="text-[11px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
            {indexingProgress
              ? `Indexing ${indexingProgress.scanned}/${indexingProgress.total} pp…`
              : `${entries.length} indexed · p.${currentPage}/${pageCount}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close table of contents"
          className="h-9 w-9 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          style={{ color: 'var(--text-primary)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Single-Row Combined Search + Page Jump */}
      <div className="p-2.5 flex items-center gap-1.5 border-b shrink-0" style={{ borderColor: 'var(--border-hairline)' }}>
        <div
          className="flex-1 flex items-center gap-1.5 px-2 h-8 min-w-0"
          style={{
            backgroundColor: 'var(--bg-surface-muted)',
            border: '1px solid var(--border-hairline)',
          }}
        >
          <Search className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setScrollTop(0);
              if (listRef.current) listRef.current.scrollTop = 0;
            }}
            placeholder="Filter / 00:18..."
            className="w-full bg-transparent text-xs outline-none select-text"
            style={{ color: 'var(--text-primary)' }}
          />
        </div>

        <form onSubmit={handleDirectJump} className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            min={1}
            max={pageCount}
            value={directPage}
            onChange={(e) => setDirectPage(e.target.value)}
            placeholder="p.#"
            aria-label="Jump to page number"
            className="w-12 h-8 px-1.5 text-xs font-mono text-center outline-none select-text"
            style={{
              backgroundColor: 'var(--bg-surface-muted)',
              border: '1px solid var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="submit"
            className="h-8 px-2.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
            }}
          >
            Go
          </button>
        </form>
      </div>

      {/* Virtualized Chapter / Timestamp Tree (60fps even for 2,000+ entries) */}
      <div
        ref={listRef}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="flex-1 overflow-y-auto scrollbar-thin relative"
      >
        {filtered.length === 0 ? (
          <p className="px-4 py-6 text-xs text-center" style={{ color: 'var(--text-muted)' }}>
            No matching topics or timestamps.
          </p>
        ) : (
          <div style={{ height: `${totalHeight}px`, position: 'relative' }}>
            {visibleItems.map((entry, idx) => {
              const absoluteIdx = startIndex + idx;
              const isActive = entry.pageNumber === currentPage;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onJumpToPage(entry.pageNumber)}
                  className={`absolute left-0 right-0 text-left flex items-center justify-between gap-2 pr-3.5 transition-colors cursor-pointer hover:bg-black/[0.03] dark:hover:bg-white/[0.04] ${
                    entry.level === 2 ? 'pl-6' : 'pl-3.5'
                  }`}
                  style={{
                    top: `${absoluteIdx * ROW_HEIGHT}px`,
                    height: `${ROW_HEIGHT}px`,
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs truncate leading-snug ${
                        entry.level === 1 ? 'font-display font-bold' : 'font-medium'
                      }`}
                      style={{
                        color: isActive ? 'var(--accent)' : 'var(--text-primary)',
                      }}
                    >
                      {entry.title}
                    </p>
                    {entry.timestamp && (
                      <div
                        className="flex items-center gap-1 text-[10.5px] font-mono mt-0.5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Clock className="w-2.5 h-2.5 shrink-0" />
                        <span>{entry.timestamp}</span>
                      </div>
                    )}
                  </div>
                  <span
                    className="text-[11px] font-mono font-semibold shrink-0"
                    style={{ color: isActive ? 'var(--accent)' : 'var(--text-muted)' }}
                  >
                    p.{entry.pageNumber}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
