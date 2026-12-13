import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Loader2,
  Minus,
  PenTool,
  Plus,
  Radar,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type {
  ChapterStudyPack,
  DetectedTopicHit,
  InkStroke,
  MCQAttempt,
  MnemonicCard,
  OcclusionMask,
  RightPanelTab,
  SM2Record,
  StickyNote,
  SubjectId,
  SubjectRuleConfig,
  TocEntry,
  TopicPriority,
} from '../types/workbook';
import type { ReviewRating } from '../lib/sm2';
import { getDisplayPageLabel } from '../lib/pdfEngine';
import { TIER_META } from '../data/subjects19';
import { DEFAULT_SUBJECT_RULE_LIST, hasCustomSubjectOverride } from '../lib/subjectRuleRegistry';
import { StudyQuizDrawer } from './StudyQuizDrawer';

type MarkedFilter = 'all' | 'bookmarked' | 'masked' | 'annotated';
type TopicScope = 'page' | 'chapter' | 'scanned';

const PRIORITY_META: Record<TopicPriority, { label: string; color: string }> = {
  'must-know': { label: 'Must-Know', color: 'var(--hy-crimson)' },
  spotter: { label: 'Spotter', color: 'var(--hy-emerald)' },
  'high-yield': { label: 'High-Yield', color: 'var(--hy-amber)' },
};

const SUBJECT_GROUPS: Array<{
  label: string;
  category: SubjectRuleConfig['category'];
}> = [
  { label: 'Major Clinical (Tier 1–2)', category: 'clinical-major' },
  { label: 'Para-Clinical (Tier 1–3)', category: 'para-clinical' },
  { label: 'Pre-Clinical (Tier 3)', category: 'pre-clinical' },
  { label: 'Short Clinical (Tier 3 Sprint)', category: 'clinical-short' },
];

interface RightStudyCompanionProps {
  open: boolean;
  tab: RightPanelTab;
  syncToPage: boolean;
  pinned: boolean;
  onClose: () => void;

  // Document & Navigation
  currentPage: number;
  pageCount: number;
  toc: TocEntry[];
  tocPageOffset: number;
  pageLabels?: string[];
  reindexingToc?: boolean;
  onAdjustTocOffset: (nextOffset: number) => void;
  onReindexToc: () => void;
  indexingProgress: { scanned: number; total: number } | null;
  bookmarkedPages: number[];
  occlusionMasks: OcclusionMask[];
  strokes: InkStroke[];
  stickyNotes: StickyNote[];
  mnemonics: MnemonicCard[];
  onJumpToPage: (page: number, recordHistory?: boolean) => void;
  onToggleBookmarkForPage: (page: number) => void;

  // Embedded Study Studio & Per-Subject Detection props
  activeSubject: SubjectRuleConfig;
  detectionConfidence?: number;
  detectedKeywords?: string[];
  topicHitsByPage: Record<number, DetectedTopicHit[]>;
  topicScanProgress: { scanned: number; total: number } | null;
  focusedHitId: string | null;
  onChangeSubject: (subjectId: SubjectId) => void;
  onOpenRulesEditor: (subjectId?: SubjectId) => void;
  onScanCurrentChapterTopics: () => void;
  onBuildOfflineDrillsFromHits: (hits: DetectedTopicHit[], scopeLabel: string) => void;
  onJumpToTopicHit: (hit: DetectedTopicHit) => void;
  onTapeTopicHit: (hit: DetectedTopicHit) => void;
  onSaveHitAsCard: (hit: DetectedTopicHit) => void;
  sprintMode: boolean;
  onToggleSprintMode: () => void;
  onLaunchMockExam: () => void;
  studyPacks: Record<string, ChapterStudyPack>;
  sm2Stats: Record<string, SM2Record>;
  mcqProgress: Record<string, MCQAttempt>;
  generating: boolean;
  generationInfo: string | null;
  generationError: string | null;
  onGenerateChapterPack: (
    chapterId: string,
    title: string,
    startPage: number,
    endPage: number,
  ) => void;
  onImportStudyPack: (pack: ChapterStudyPack) => void;
  onRateFlashcard: (cardId: string, rating: ReviewRating) => void;
  onRecordMCQAnswer: (mcqId: string, selectedIndex: number, isCorrect: boolean) => void;
  onToggleMCQBookmark: (mcqId: string) => void;
}

export const RightStudyCompanion: React.FC<RightStudyCompanionProps> = ({
  open,
  tab,
  syncToPage,
  pinned,
  onClose,
  currentPage,
  pageCount,
  toc,
  tocPageOffset,
  pageLabels,
  reindexingToc = false,
  onAdjustTocOffset,
  onReindexToc,
  indexingProgress,
  bookmarkedPages,
  occlusionMasks,
  strokes,
  stickyNotes,
  mnemonics,
  onJumpToPage,
  onToggleBookmarkForPage,
  activeSubject,
  detectionConfidence,
  detectedKeywords = [],
  topicHitsByPage,
  topicScanProgress,
  focusedHitId,
  onChangeSubject,
  onOpenRulesEditor,
  onScanCurrentChapterTopics,
  onBuildOfflineDrillsFromHits,
  onJumpToTopicHit,
  onTapeTopicHit,
  onSaveHitAsCard,
  sprintMode,
  onToggleSprintMode,
  onLaunchMockExam,
  studyPacks,
  sm2Stats,
  mcqProgress,
  generating,
  generationInfo,
  generationError,
  onGenerateChapterPack,
  onImportStudyPack,
  onRateFlashcard,
  onRecordMCQAnswer,
  onToggleMCQBookmark,
}) => {
  const [selectedChapterFilter, setSelectedChapterFilter] = useState<string>('all');
  const [markedFilter, setMarkedFilter] = useState<MarkedFilter>('all');
  const [topicScope, setTopicScope] = useState<TopicScope>('page');
  const [topicCategoryFilter, setTopicCategoryFilter] = useState<string>('all');
  const [savedCardHitId, setSavedCardHitId] = useState<string | null>(null);
  const [tapedHitId, setTapedHitId] = useState<string | null>(null);
  const activeRowRef = useRef<HTMLDivElement>(null);

  // Reset category filter if subject changes
  useEffect(() => {
    setTopicCategoryFilter('all');
  }, [activeSubject.id]);

  const level1Chapters = useMemo(
    () =>
      toc
        .filter((e) => e.level === 1)
        .sort((a, b) => a.pageNumber - b.pageNumber),
    [toc],
  );

  const sortedToc = useMemo(
    () => [...toc].sort((a, b) => a.pageNumber - b.pageNumber),
    [toc],
  );

  // Filter TOC entries by selected parent chapter dropdown (mirrors reference chapter dropdown)
  const visibleTocEntries = useMemo(() => {
    if (selectedChapterFilter === 'all' || level1Chapters.length === 0) {
      return sortedToc;
    }
    const idx = level1Chapters.findIndex((c) => c.id === selectedChapterFilter);
    if (idx === -1) return sortedToc;
    const startP = level1Chapters[idx].pageNumber;
    const nextStart = level1Chapters[idx + 1]?.pageNumber ?? pageCount + 1;
    return sortedToc.filter((e) => e.pageNumber >= startP && e.pageNumber < nextStart);
  }, [selectedChapterFilter, level1Chapters, sortedToc, pageCount]);

  // Active TOC entry synced to current page
  const activeTocIndex = useMemo(() => {
    let best = -1;
    for (let i = 0; i < visibleTocEntries.length; i++) {
      if (visibleTocEntries[i].pageNumber <= currentPage) best = i;
      else break;
    }
    return best;
  }, [visibleTocEntries, currentPage]);

  // Build unified index of Bookmarked, Masked, and Annotated pages
  const markedRows = useMemo(() => {
    const bookmarkSet = new Set(bookmarkedPages);
    const maskCounts = new Map<number, number>();
    const noteCounts = new Map<number, number>();

    for (const m of occlusionMasks) {
      maskCounts.set(m.pageNumber, (maskCounts.get(m.pageNumber) ?? 0) + 1);
    }
    for (const s of strokes) {
      noteCounts.set(s.pageNumber, (noteCounts.get(s.pageNumber) ?? 0) + 1);
    }
    for (const n of stickyNotes) {
      noteCounts.set(n.pageNumber, (noteCounts.get(n.pageNumber) ?? 0) + 1);
    }
    for (const mn of mnemonics) {
      noteCounts.set(mn.pageNumber, (noteCounts.get(mn.pageNumber) ?? 0) + 1);
    }

    const allPages = new Set<number>([
      ...bookmarkSet,
      ...maskCounts.keys(),
      ...noteCounts.keys(),
    ]);

    const chapterLookup = (p: number): string => {
      let label = `Page ${p}`;
      for (const ch of level1Chapters) {
        if (ch.pageNumber <= p) label = ch.title;
        else break;
      }
      return label;
    };

    return Array.from(allPages)
      .sort((a, b) => a - b)
      .map((page) => ({
        page,
        bookmarked: bookmarkSet.has(page),
        masks: maskCounts.get(page) ?? 0,
        notes: noteCounts.get(page) ?? 0,
        chapterLabel: chapterLookup(page),
      }))
      .filter((row) => {
        if (markedFilter === 'bookmarked') return row.bookmarked;
        if (markedFilter === 'masked') return row.masks > 0;
        if (markedFilter === 'annotated') return row.notes > 0;
        return true;
      });
  }, [bookmarkedPages, occlusionMasks, strokes, stickyNotes, mnemonics, level1Chapters, markedFilter]);

  const activeMarkedIndex = useMemo(
    () => markedRows.findIndex((r) => r.page === currentPage),
    [markedRows, currentPage],
  );

  // Auto-scroll active row into view when syncToPage is enabled
  useEffect(() => {
    if (!open || !syncToPage) return;
    activeRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open, syncToPage, currentPage, tab]);

  if (!open) return null;

  const handleRowJump = (page: number) => {
    onJumpToPage(page, true);
    if (!pinned && window.innerWidth < 768) {
      onClose();
    }
  };

  const stepToc = (delta: -1 | 1) => {
    if (visibleTocEntries.length === 0) return;
    const base = activeTocIndex === -1 ? 0 : activeTocIndex;
    const nextIdx = Math.min(Math.max(0, base + delta), visibleTocEntries.length - 1);
    handleRowJump(visibleTocEntries[nextIdx].pageNumber);
  };

  const stepMarked = (delta: -1 | 1) => {
    if (markedRows.length === 0) return;
    if (activeMarkedIndex !== -1) {
      const nextIdx = Math.min(Math.max(0, activeMarkedIndex + delta), markedRows.length - 1);
      handleRowJump(markedRows[nextIdx].page);
      return;
    }
    const target =
      delta > 0
        ? markedRows.find((r) => r.page > currentPage) ?? markedRows[0]
        : [...markedRows].reverse().find((r) => r.page < currentPage) ??
          markedRows[markedRows.length - 1];
    if (target) handleRowJump(target.page);
  };

  // Active chapter bounds for Topic Scope === 'chapter'
  const currentChapterBounds = useMemo(() => {
    if (level1Chapters.length === 0) {
      return {
        title: `Pages ${Math.max(1, currentPage - 2)}–${Math.min(pageCount, currentPage + 3)}`,
        start: Math.max(1, currentPage - 2),
        end: Math.min(pageCount, currentPage + 3),
      };
    }
    let idx = 0;
    for (let i = 0; i < level1Chapters.length; i++) {
      if (level1Chapters[i].pageNumber <= currentPage) idx = i;
      else break;
    }
    const ch = level1Chapters[idx];
    const end =
      ch.endPage ??
      (level1Chapters[idx + 1] ? Math.max(ch.pageNumber, level1Chapters[idx + 1].pageNumber - 1) : pageCount);
    return { title: ch.title, start: ch.pageNumber, end };
  }, [level1Chapters, currentPage, pageCount]);

  // Flatten detected topic hits according to selected scope + category filter
  const topicCategories = useMemo(() => {
    const cats = new Set<string>();
    for (const rule of activeSubject.topicRules) {
      cats.add(rule.category);
    }
    return Array.from(cats);
  }, [activeSubject.topicRules]);

  const scopedTopicHits = useMemo(() => {
    const out: DetectedTopicHit[] = [];
    const scannedPages = Object.keys(topicHitsByPage)
      .map(Number)
      .sort((a, b) => a - b);

    for (const p of scannedPages) {
      if (topicScope === 'page' && p !== currentPage) continue;
      if (
        topicScope === 'chapter' &&
        (p < currentChapterBounds.start || p > currentChapterBounds.end)
      ) {
        continue;
      }
      const pageHits = topicHitsByPage[p] ?? [];
      for (const h of pageHits) {
        if (topicCategoryFilter !== 'all' && h.category !== topicCategoryFilter) continue;
        out.push(h);
      }
    }
    return out;
  }, [topicHitsByPage, topicScope, currentPage, currentChapterBounds, topicCategoryFilter]);

  const activeTopicIdx = useMemo(() => {
    if (focusedHitId) {
      const idx = scopedTopicHits.findIndex((h) => h.id === focusedHitId);
      if (idx !== -1) return idx;
    }
    return scopedTopicHits.findIndex((h) => h.pageNumber === currentPage);
  }, [scopedTopicHits, focusedHitId, currentPage]);

  const stepTopic = (delta: -1 | 1) => {
    if (scopedTopicHits.length === 0) return;
    const base = activeTopicIdx === -1 ? 0 : activeTopicIdx;
    const nextIdx = Math.min(Math.max(0, base + delta), scopedTopicHits.length - 1);
    onJumpToTopicHit(scopedTopicHits[nextIdx]);
  };

  const tierMeta = TIER_META[activeSubject.tier];
  const isCustomRules = hasCustomSubjectOverride(activeSubject.id);

  return (
    <aside
      aria-label="Study Companion Panel"
      className="absolute inset-0 z-35 w-full h-full min-h-0 md:static md:z-auto md:w-[300px] lg:w-[320px] xl:w-[340px] shrink-0 md:border-l flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* ================================================================= */}
      {/* TAB 0: SUBJECT HIGH-YIELD TOPICS RADAR (19-Subject Rules Engine)  */}
      {/* ================================================================= */}
      {tab === 'topics' && (
        <div className="h-full flex flex-col overflow-hidden">
          {/* Subject Classifier Header & Switcher */}
          <div
            className="px-2.5 pt-2.5 pb-2 border-b space-y-2 shrink-0"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Active NEET PG Subject"
                value={activeSubject.id}
                onChange={(e) => onChangeSubject(e.target.value as SubjectId)}
                className="flex-1 min-w-0 h-8 px-2 text-[12px] font-semibold rounded-[2px] outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                {SUBJECT_GROUPS.map((grp) => (
                  <optgroup key={grp.category} label={grp.label}>
                    {DEFAULT_SUBJECT_RULE_LIST.filter((s) => s.category === grp.category).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (T{s.tier})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onOpenRulesEditor(activeSubject.id)}
                title={`Edit ${activeSubject.name} detection rules & keywords`}
                className="kts-row-btn h-8 px-2 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Rules</span>
              </button>
            </div>

            {/* Quiet Unboxed Tier & Subject Logic Metadata */}
            <div className="space-y-0.5">
              <div
                className="flex items-center gap-1.5 text-[10.5px] font-mono tabular-nums flex-wrap"
                style={{ color: 'var(--text-muted)' }}
              >
                <span className="font-semibold" style={{ color: tierMeta.accent }}>
                  {tierMeta.label}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeSubject.topicRules.length} rules</span>
                {typeof detectionConfidence === 'number' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{detectionConfidence}% match</span>
                  </>
                )}
                {isCustomRules && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span style={{ color: 'var(--accent)' }}>Edited</span>
                  </>
                )}
              </div>
              <p
                className="text-[11px] leading-snug line-clamp-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                {activeSubject.logicSummary}
              </p>
              {detectedKeywords.length > 0 && (
                <div
                  className="text-[10px] font-mono truncate"
                  style={{ color: 'var(--text-muted)' }}
                  title={`Matched classification signatures: ${detectedKeywords.join(', ')}`}
                >
                  Signals: {detectedKeywords.slice(0, 4).join(' · ')}
                </div>
              )}
            </div>

            {/* Action Buttons: Scan Chapter + Build Offline Drills */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={Boolean(topicScanProgress)}
                onClick={onScanCurrentChapterTopics}
                className="kts-row-btn h-7 inline-flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-50"
                title={`Scan pages ${currentChapterBounds.start}–${currentChapterBounds.end} against ${activeSubject.shortName} rules`}
              >
                {topicScanProgress ? (
                  <>
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span className="font-mono tabular-nums">
                      {topicScanProgress.scanned}/{topicScanProgress.total}
                    </span>
                  </>
                ) : (
                  <>
                    <Radar className="w-3 h-3" />
                    <span>Scan Chapter</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={scopedTopicHits.length === 0}
                onClick={() =>
                  onBuildOfflineDrillsFromHits(
                    scopedTopicHits,
                    topicScope === 'page'
                      ? `Page ${getDisplayPageLabel(currentPage, tocPageOffset, pageLabels)}`
                      : currentChapterBounds.title,
                  )
                }
                className="h-7 px-2 text-[11px] font-semibold rounded-[2px] inline-flex items-center justify-center gap-1 whitespace-nowrap disabled:opacity-40 cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-ink)',
                }}
                title="Instantly compile detected topics into offline flashcards & a comparison table drill"
              >
                <Sparkles className="w-3 h-3" />
                <span>Build Drills</span>
              </button>
            </div>

            {/* Scope Segmented Control + Subject Category Filter */}
            <div className="flex items-center gap-1.5">
              <div
                className="grid grid-cols-3 p-0.5 rounded-[2px] border shrink-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                {(
                  [
                    { id: 'page', label: 'Page' },
                    { id: 'chapter', label: 'Chap' },
                    { id: 'scanned', label: 'All' },
                  ] as Array<{ id: TopicScope; label: string }>
                ).map((item) => {
                  const active = topicScope === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTopicScope(item.id)}
                      className="px-2 h-6 text-[10.5px] font-semibold rounded-[2px] transition-colors cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <select
                aria-label="Filter detected topics by category"
                value={topicCategoryFilter}
                onChange={(e) => setTopicCategoryFilter(e.target.value)}
                className="flex-1 min-w-0 h-7 px-1.5 text-[11px] font-medium rounded-[2px] outline-none cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="all">All Categories</option>
                {topicCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Hairline-Divided Detected High-Yield Hits */}
          <div
            className="flex-1 overflow-y-auto scrollbar-thin divide-y"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            {scopedTopicHits.length === 0 ? (
              <div className="px-4 py-8 text-center space-y-2">
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  No {activeSubject.shortName} hits on{' '}
                  {topicScope === 'page'
                    ? `p.${getDisplayPageLabel(currentPage, tocPageOffset, pageLabels)}`
                    : 'this scope'}
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Scan the full chapter to index surrounding pages, switch to All, or add your own
                  custom keywords in Rules.
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onScanCurrentChapterTopics}
                    className="kts-row-btn"
                  >
                    Scan Chapter
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenRulesEditor(activeSubject.id)}
                    className="kts-row-btn"
                  >
                    Add Custom Rule
                  </button>
                </div>
              </div>
            ) : (
              scopedTopicHits.map((hit) => {
                const pMeta = PRIORITY_META[hit.priority];
                const isFocused = focusedHitId === hit.id;
                const pageLbl = getDisplayPageLabel(hit.pageNumber, tocPageOffset, pageLabels);

                return (
                  <div
                    key={hit.id}
                    ref={isFocused ? activeRowRef : undefined}
                    className="px-3 py-2.5 space-y-1.5 transition-colors"
                    style={{
                      backgroundColor: isFocused ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    {/* Quiet Unboxed Metadata Header */}
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums">
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        <span className="font-semibold shrink-0" style={{ color: pMeta.color }}>
                          {pMeta.label}
                        </span>
                        <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                          ·
                        </span>
                        <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                          {hit.category}
                        </span>
                      </div>
                      <span className="shrink-0" style={{ color: 'var(--text-muted)' }}>
                        p.{pageLbl}
                      </span>
                    </div>

                    {/* Matched Topic Term & Extracted Line */}
                    <button
                      type="button"
                      onClick={() => onJumpToTopicHit(hit)}
                      className="w-full text-left space-y-0.5 cursor-pointer group"
                    >
                      <div
                        className="text-[12.5px] font-semibold leading-snug group-hover:underline"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {hit.matchedTerm}
                      </div>
                      <p
                        className="text-[11px] leading-relaxed line-clamp-2"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {hit.snippet}
                      </p>
                      <p
                        className="text-[10.5px] leading-snug italic line-clamp-1"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {hit.questionAngle}
                      </p>
                    </button>

                    {/* Direct 1-Click Actions: Jump · Tape · + Card */}
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onJumpToTopicHit(hit)}
                        className="kts-row-btn"
                      >
                        Jump
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onTapeTopicHit(hit);
                          setTapedHitId(hit.id);
                          window.setTimeout(() => setTapedHitId(null), 1400);
                        }}
                        className="kts-row-btn inline-flex items-center gap-1"
                        title="Place precision occlusion tape on this detected term"
                      >
                        <Layers className="w-2.5 h-2.5" />
                        <span>{tapedHitId === hit.id ? 'Taped' : 'Tape'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSaveHitAsCard(hit);
                          setSavedCardHitId(hit.id);
                          window.setTimeout(() => setSavedCardHitId(null), 1400);
                        }}
                        className="kts-row-btn inline-flex items-center gap-1"
                        title="Save an instant offline flashcard from this hit"
                      >
                        <BookmarkPlus className="w-2.5 h-2.5" />
                        <span>{savedCardHitId === hit.id ? 'Saved' : '+ Card'}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pinned Footer Stepper */}
          <div
            className="h-9 grid grid-cols-[84px_1fr_84px] items-center border-t shrink-0"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              disabled={scopedTopicHits.length === 0 || activeTopicIdx <= 0}
              onClick={() => stepTopic(-1)}
              className="h-full flex items-center justify-center gap-1 text-[12px] font-medium border-r hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span
              className="text-center text-[11.5px] font-mono font-semibold tabular-nums"
              style={{ color: 'var(--text-secondary)' }}
            >
              {scopedTopicHits.length} Hits
            </span>
            <button
              type="button"
              disabled={
                scopedTopicHits.length === 0 || activeTopicIdx >= scopedTopicHits.length - 1
              }
              onClick={() => stepTopic(1)}
              className="h-full flex items-center justify-center gap-1 text-[12px] font-medium border-l hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <span>Next</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: STUDY ENGINE (Flashcards · Clinical MCQs · Tables · Mock)  */}
      {/* ================================================================= */}
      {tab === 'study' && (
        <StudyQuizDrawer
          open={true}
          embedded={true}
          onClose={onClose}
          activeSubject={activeSubject}
          sprintMode={sprintMode}
          onToggleSprintMode={onToggleSprintMode}
          onLaunchMockExam={onLaunchMockExam}
          pageCount={pageCount}
          currentPage={currentPage}
          toc={toc}
          studyPacks={studyPacks}
          sm2Stats={sm2Stats}
          mcqProgress={mcqProgress}
          generating={generating}
          generationInfo={generationInfo}
          generationError={generationError}
          onGenerateChapterPack={onGenerateChapterPack}
          onImportStudyPack={onImportStudyPack}
          onRateFlashcard={onRateFlashcard}
          onRecordMCQAnswer={onRecordMCQAnswer}
          onToggleMCQBookmark={onToggleMCQBookmark}
          onJumpToPage={(p) => handleRowJump(p)}
        />
      )}

      {/* ================================================================= */}
      {/* TAB 2: CHAPTERS & TIMESTAMPS (Modeled on Key-to-Study List Table) */}
      {/* ================================================================= */}
      {tab === 'chapters' && (
        <div className="h-full flex flex-col overflow-hidden">
          {/* Chapter Dropdown Selector */}
          <div
            className="px-2.5 pt-2.5 pb-2 border-b space-y-2 shrink-0"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <select
              aria-label="Filter by chapter"
              value={selectedChapterFilter}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedChapterFilter(val);
                if (val !== 'all') {
                  const found = level1Chapters.find((c) => c.id === val);
                  if (found) handleRowJump(found.pageNumber);
                }
              }}
              className="w-full h-8 px-2 text-[12px] font-semibold rounded-[2px] outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="all">
                All Chapters & Timestamps ({level1Chapters.length > 0 ? `${level1Chapters.length} chapters` : `pp. 1–${pageCount}`})
              </option>
              {level1Chapters.map((ch, idx) => {
                const chLabel =
                  ch.printedPage ?? getDisplayPageLabel(ch.pageNumber, tocPageOffset, pageLabels);
                return (
                  <option key={ch.id} value={ch.id}>
                    {idx + 1}. {ch.title} (p.{chLabel})
                  </option>
                );
              })}
            </select>

            <div
              className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums"
              style={{ color: 'var(--text-muted)' }}
            >
              <span className="truncate">
                {indexingProgress
                  ? `Scan ${indexingProgress.scanned}/${indexingProgress.total}`
                  : `Now p.${getDisplayPageLabel(currentPage, tocPageOffset, pageLabels)}`}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <span title="Book page offset relative to PDF page 1">
                  Offset {tocPageOffset >= 0 ? `+${tocPageOffset}` : tocPageOffset}
                </span>
                <button
                  type="button"
                  onClick={() => onAdjustTocOffset(tocPageOffset - 1)}
                  title="Shift TOC page offset -1"
                  aria-label="Decrease TOC page offset"
                  className="h-5 w-5 flex items-center justify-center border hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                >
                  <Minus className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustTocOffset(tocPageOffset + 1)}
                  title="Shift TOC page offset +1"
                  aria-label="Increase TOC page offset"
                  className="h-5 w-5 flex items-center justify-center border hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                >
                  <Plus className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  disabled={reindexingToc}
                  onClick={onReindexToc}
                  title="Re-index pages from Table of Contents"
                  aria-label="Re-index pages from Table of Contents"
                  className="h-5 px-1.5 flex items-center gap-1 border hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-45 cursor-pointer"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                >
                  <RefreshCw className={`w-2.5 h-2.5 ${reindexingToc ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </div>

          {/* Column Header Bar */}
          <div
            className="grid grid-cols-[1fr_52px_54px] items-center px-3 py-1.5 border-b text-[11px] font-mono font-semibold shrink-0"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            <span>Section / Timestamp</span>
            <span className="text-right pr-2">Page</span>
            <span className="text-right">Go</span>
          </div>

          {/* Hairline-Divided Rows */}
          <div className="flex-1 overflow-y-auto scrollbar-thin divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {visibleTocEntries.length === 0 ? (
              <div className="px-4 py-8 text-center space-y-1.5">
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  No chapter headings indexed yet
                </p>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Use the top page box or the left-edge filmstrip tab to navigate any page directly.
                </p>
              </div>
            ) : (
              visibleTocEntries.map((entry, idx) => {
                const isActive = syncToPage && idx === activeTocIndex;
                const isPageBookmarked = bookmarkedPages.includes(entry.pageNumber);

                return (
                  <div
                    key={entry.id}
                    ref={isActive ? activeRowRef : undefined}
                    className="grid grid-cols-[1fr_52px_54px] items-center px-3 py-2 text-[12px] transition-colors"
                    style={{
                      backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleRowJump(entry.pageNumber)}
                      className="min-w-0 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <Bookmark
                        className="w-3.5 h-3.5 shrink-0"
                        style={{
                          color: isPageBookmarked ? 'var(--hy-amber)' : 'var(--text-muted)',
                          opacity: isPageBookmarked ? 1 : 0.45,
                        }}
                        fill={isPageBookmarked ? 'currentColor' : 'none'}
                      />
                      <div className="min-w-0">
                        <div
                          className={`truncate ${
                            entry.level === 1 ? 'font-semibold' : 'font-normal pl-1.5'
                          }`}
                          style={{
                            color: isActive ? 'var(--accent)' : 'var(--text-primary)',
                          }}
                          title={entry.title}
                        >
                          {entry.title}
                        </div>
                        {entry.timestamp && (
                          <div
                            className="flex items-center gap-1 text-[10px] font-mono mt-0.5"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Clock className="w-2.5 h-2.5" />
                            <span>{entry.timestamp}</span>
                          </div>
                        )}
                      </div>
                    </button>

                    <span
                      className="text-right pr-2 font-mono text-[11px] tabular-nums"
                      style={{ color: 'var(--text-muted)' }}
                      title={
                        tocPageOffset !== 0
                          ? `TOC p.${entry.printedPage ?? getDisplayPageLabel(entry.pageNumber, tocPageOffset, pageLabels)} · PDF sheet ${entry.pageNumber}`
                          : undefined
                      }
                    >
                      p.{entry.printedPage ?? getDisplayPageLabel(entry.pageNumber, tocPageOffset, pageLabels)}
                    </span>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRowJump(entry.pageNumber)}
                        className="kts-row-btn"
                      >
                        Go
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pinned Footer Stepper (^ Prev | N Items | Next v) */}
          <div
            className="h-9 grid grid-cols-[84px_1fr_84px] items-center border-t shrink-0"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              disabled={visibleTocEntries.length === 0 || activeTocIndex <= 0}
              onClick={() => stepToc(-1)}
              className="h-full flex items-center justify-center gap-1 text-[12px] font-medium border-r hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span
              className="text-center text-[11.5px] font-mono font-semibold tabular-nums"
              style={{ color: 'var(--text-secondary)' }}
            >
              {visibleTocEntries.length} Sections
            </span>
            <button
              type="button"
              disabled={
                visibleTocEntries.length === 0 ||
                activeTocIndex >= visibleTocEntries.length - 1
              }
              onClick={() => stepToc(1)}
              className="h-full flex items-center justify-center gap-1 text-[12px] font-medium border-l hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <span>Next</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: BOOKMARKS, MASKS & ANNOTATED PAGES INDEX                   */}
      {/* ================================================================= */}
      {tab === 'bookmarks' && (
        <div className="h-full flex flex-col overflow-hidden">
          {/* Filter Dropdown */}
          <div
            className="px-2.5 pt-2.5 pb-2 border-b space-y-2 shrink-0"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <select
              aria-label="Filter saved and marked pages"
              value={markedFilter}
              onChange={(e) => setMarkedFilter(e.target.value as MarkedFilter)}
              className="w-full h-8 px-2 text-[12px] font-semibold rounded-[2px] outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <option value="all">All Marked Pages ({markedRows.length})</option>
              <option value="bookmarked">Bookmarked Pages ({bookmarkedPages.length})</option>
              <option value="masked">Occlusion Masked Pages</option>
              <option value="annotated">Page Notes & Ink</option>
            </select>

            <div
              className="flex items-center justify-between text-[11px] font-mono tabular-nums"
              style={{ color: 'var(--text-muted)' }}
            >
              <span>
                {bookmarkedPages.length} Saved · {occlusionMasks.length} Masks
              </span>
              <span>Now p.{getDisplayPageLabel(currentPage, tocPageOffset, pageLabels)}</span>
            </div>
          </div>

          {/* Column Header Bar */}
          <div
            className="grid grid-cols-[64px_1fr_54px] items-center px-3 py-1.5 border-b text-[11px] font-mono font-semibold shrink-0"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            <span>Page</span>
            <span>Markings</span>
            <span className="text-right">Jump</span>
          </div>

          {/* Hairline-Divided Rows */}
          <div className="flex-1 overflow-y-auto scrollbar-thin divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {markedRows.length === 0 ? (
              <div className="px-4 py-8 text-center space-y-2">
                <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  No marked pages yet
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Press <span className="font-mono font-semibold">B</span> to bookmark any high-yield page, place an occlusion tape mask, or annotate anywhere on the page.
                </p>
                <button
                  type="button"
                  onClick={() => onToggleBookmarkForPage(currentPage)}
                  className="kts-row-btn mt-1"
                >
                  Bookmark p.{getDisplayPageLabel(currentPage, tocPageOffset, pageLabels)}
                </button>
              </div>
            ) : (
              markedRows.map((row) => {
                const isActive = syncToPage && row.page === currentPage;

                return (
                  <div
                    key={row.page}
                    ref={isActive ? activeRowRef : undefined}
                    className="grid grid-cols-[64px_1fr_54px] items-center px-3 py-2 text-[12px] transition-colors"
                    style={{
                      backgroundColor: isActive ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleBookmarkForPage(row.page)}
                        title={row.bookmarked ? 'Remove bookmark' : 'Add bookmark'}
                        className="cursor-pointer"
                        style={{
                          color: row.bookmarked ? 'var(--hy-amber)' : 'var(--text-muted)',
                        }}
                      >
                        <Bookmark
                          className="w-3.5 h-3.5"
                          fill={row.bookmarked ? 'currentColor' : 'none'}
                        />
                      </button>
                      <span
                        className="font-mono font-semibold tabular-nums"
                        style={{ color: isActive ? 'var(--accent)' : 'var(--text-primary)' }}
                      >
                        p.{getDisplayPageLabel(row.page, tocPageOffset, pageLabels)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRowJump(row.page)}
                      className="min-w-0 text-left pr-2 cursor-pointer"
                    >
                      <div
                        className="truncate font-medium text-[11.5px]"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {row.chapterLabel}
                      </div>
                      <div
                        className="flex items-center gap-2 text-[10px] font-mono mt-0.5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {row.masks > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <Layers className="w-2.5 h-2.5" />
                            {row.masks} mask{row.masks > 1 ? 's' : ''}
                          </span>
                        )}
                        {row.notes > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <PenTool className="w-2.5 h-2.5" />
                            {row.notes} note{row.notes > 1 ? 's' : ''}
                          </span>
                        )}
                        {row.masks === 0 && row.notes === 0 && <span>Saved bookmark</span>}
                      </div>
                    </button>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRowJump(row.page)}
                        className="kts-row-btn"
                      >
                        Go
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pinned Footer Stepper (^ Prev | N Pages | Next v) */}
          <div
            className="h-9 grid grid-cols-[84px_1fr_84px] items-center border-t shrink-0"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <button
              type="button"
              disabled={markedRows.length === 0}
              onClick={() => stepMarked(-1)}
              className="h-full flex items-center justify-center gap-1 text-[12px] font-medium border-r hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span
              className="text-center text-[11.5px] font-mono font-semibold tabular-nums"
              style={{ color: 'var(--text-secondary)' }}
            >
              {markedRows.length} Pages
            </span>
            <button
              type="button"
              disabled={markedRows.length === 0}
              onClick={() => stepMarked(1)}
              className="h-full flex items-center justify-center gap-1 text-[12px] font-medium border-l hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <span>Next</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
