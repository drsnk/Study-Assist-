import React, { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Download,
  Flame,
  Loader2,
  RotateCcw,
  Shuffle,
  Sparkles,
  Timer,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ChapterStudyPack,
  ClinicalMCQ,
  FlashcardItem,
  MCQAttempt,
  SM2Record,
  SubjectDefinition,
  TableDrill,
  TocEntry,
} from '../types/workbook';
import { TIER_META } from '../data/subjects19';
import { MathText } from './MathText';
import { buildAnkiCsv, triggerDownload, validateImportedStudyPack } from '../lib/studyUtils';
import { formatDueLabel, previewIntervals, type ReviewRating } from '../lib/sm2';

type StudyTab = 'flashcards' | 'mcqs' | 'tables';
type MCQFilter = 'all' | 'unattempted' | 'wrong' | 'bookmarked';

interface StudyQuizDrawerProps {
  open: boolean;
  embedded?: boolean;
  onClose: () => void;
  activeSubject: SubjectDefinition;
  sprintMode: boolean;
  onToggleSprintMode: () => void;
  onLaunchMockExam: () => void;
  pageCount: number;
  currentPage: number;
  toc: TocEntry[];
  studyPacks: Record<string, ChapterStudyPack>;
  sm2Stats: Record<string, SM2Record>;
  mcqProgress: Record<string, MCQAttempt>;
  generating: boolean;
  generationInfo: string | null;
  generationError: string | null;
  onGenerateChapterPack: (chapterId: string, title: string, startPage: number, endPage: number) => void;
  onImportStudyPack: (pack: ChapterStudyPack) => void;
  onRateFlashcard: (cardId: string, rating: ReviewRating) => void;
  onRecordMCQAnswer: (mcqId: string, selectedIndex: number, isCorrect: boolean) => void;
  onToggleMCQBookmark: (mcqId: string) => void;
  onJumpToPage: (page: number) => void;
}

export const StudyQuizDrawer: React.FC<StudyQuizDrawerProps> = ({
  open,
  embedded = false,
  onClose,
  activeSubject,
  sprintMode,
  onToggleSprintMode,
  onLaunchMockExam,
  pageCount,
  currentPage,
  toc,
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
  onJumpToPage,
}) => {
  const [tab, setTab] = useState<StudyTab>('flashcards');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mcqFilter, setMcqFilter] = useState<MCQFilter>('all');
  const [activeMcqIdx, setActiveMcqIdx] = useState(0);
  const [activeTableIdx, setActiveTableIdx] = useState(0);
  const [tableAnswers, setTableAnswers] = useState<Record<string, string>>({});
  const [selectedCellKey, setSelectedCellKey] = useState<string | null>(null);
  const [shuffleSeed, setShuffleSeed] = useState(1);

  const [genStartPage, setGenStartPage] = useState(1);
  const [genEndPage, setGenEndPage] = useState(Math.min(4, pageCount));
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const packList = useMemo(() => Object.values(studyPacks), [studyPacks]);
  const [selectedPackId, setSelectedPackId] = useState<string>('');

  const activePack: ChapterStudyPack | undefined = useMemo(() => {
    if (selectedPackId && studyPacks[selectedPackId]) return studyPacks[selectedPackId];
    return packList[0];
  }, [selectedPackId, studyPacks, packList]);

  const allFlashcards: FlashcardItem[] = activePack?.flashcards ?? [];
  const visibleFlashcards: FlashcardItem[] = useMemo(
    () =>
      sprintMode
        ? allFlashcards.filter((c) => Boolean(c.isRedIcon || c.isSpotter))
        : allFlashcards,
    [allFlashcards, sprintMode],
  );
  const allMcqs: ClinicalMCQ[] = activePack?.mcqs ?? [];
  const allTables: TableDrill[] = activePack?.tableDrills ?? [];

  const mcqStats = useMemo(() => {
    let attempted = 0;
    let correct = 0;
    let wrong = 0;
    let bookmarked = 0;
    for (const q of allMcqs) {
      const p = mcqProgress[q.id];
      if (!p) continue;
      if (p.selectedIndex !== null) {
        attempted += 1;
        if (p.isCorrect) correct += 1;
        else wrong += 1;
      }
      if (p.bookmarked) bookmarked += 1;
    }
    return { attempted, correct, wrong, bookmarked };
  }, [allMcqs, mcqProgress]);

  const filteredMcqs = useMemo(() => {
    return allMcqs.filter((q) => {
      const p = mcqProgress[q.id];
      if (mcqFilter === 'unattempted') return !p || p.selectedIndex === null;
      if (mcqFilter === 'wrong') return p?.isCorrect === false;
      if (mcqFilter === 'bookmarked') return Boolean(p?.bookmarked);
      return true;
    });
  }, [allMcqs, mcqProgress, mcqFilter]);

  const activeTable = allTables[activeTableIdx % Math.max(1, allTables.length)];

  const tableChoiceBank = useMemo(() => {
    if (!activeTable) return [];
    const values = activeTable.maskedCells.map(
      ({ row, col }) => activeTable.rows[row]?.[col] ?? '',
    );
    const unique = Array.from(new Set(values.filter(Boolean)));
    const copy = [...unique];
    let s = shuffleSeed * 9301 + 49297;
    for (let i = copy.length - 1; i > 0; i--) {
      s = (s * 9301 + 49297) % 233280;
      const j = s % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [activeTable, shuffleSeed]);

  if (!open) return null;

  const safeCardIdx = visibleFlashcards.length > 0 ? cardIndex % visibleFlashcards.length : 0;
  const currentCard = visibleFlashcards[safeCardIdx];
  const cardKey = currentCard ? `card:${currentCard.id}` : '';
  const cardSM2 = currentCard ? sm2Stats[cardKey] : undefined;
  const cardIntervals = currentCard
    ? previewIntervals(cardSM2, cardKey)
    : { again: '10m', good: '1d', easy: '4d' };

  const safeMcqIdx = filteredMcqs.length > 0 ? Math.min(activeMcqIdx, filteredMcqs.length - 1) : 0;
  const currentMcq = filteredMcqs[safeMcqIdx];
  const currentMcqAttempt = currentMcq ? mcqProgress[currentMcq.id] : undefined;

  const handleAnkiExport = () => {
    if (visibleFlashcards.length === 0) return;
    const csv = buildAnkiCsv(visibleFlashcards);
    const slug = (activePack?.chapterTitle ?? 'foliomed')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`${slug}-anki.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleJsonPackFile = async (file: File | undefined) => {
    if (!file) return;
    setImportMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const pack = validateImportedStudyPack(
        parsed,
        `imported-${Date.now()}`,
        file.name.replace(/\.json$/i, ''),
        genStartPage,
        genEndPage,
      );
      onImportStudyPack(pack);
      setSelectedPackId(pack.chapterId);
      setCardIndex(0);
      setFlipped(false);
      setImportMsg(`Imported ${pack.flashcards.length} cards, ${pack.mcqs.length} MCQs`);
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : 'Failed to parse JSON study pack.');
    }
  };

  const handleTriggerGenerate = () => {
    const start = Math.max(1, Math.min(genStartPage, pageCount));
    const end = Math.max(start, Math.min(genEndPage, pageCount));
    const matchingChapter = toc.find((t) => t.pageNumber === start && t.level === 1);
    const title = matchingChapter?.title || `Workbook Pages ${start}–${end}`;
    const chapterId = `ch-p${start}-${end}`;
    onGenerateChapterPack(chapterId, title, start, end);
    setSelectedPackId(chapterId);
  };

  const handleCellAssign = (value: string) => {
    if (!selectedCellKey || !activeTable) return;
    setTableAnswers((prev) => ({
      ...prev,
      [`${activeTable.id}:${selectedCellKey}`]: value,
    }));
    const nextCell = activeTable.maskedCells.find((c) => {
      const k = `${c.row}-${c.col}`;
      return k !== selectedCellKey && !tableAnswers[`${activeTable.id}:${k}`];
    });
    setSelectedCellKey(nextCell ? `${nextCell.row}-${nextCell.col}` : null);
  };

  const tableCorrectCount = activeTable
    ? activeTable.maskedCells.filter(({ row, col }) => {
        const expected = activeTable.rows[row]?.[col] ?? '';
        const given = tableAnswers[`${activeTable.id}:${row}-${col}`] ?? '';
        return given.trim().toLowerCase() === expected.trim().toLowerCase();
      }).length
    : 0;

  return (
    <aside
      aria-label="Active Recall and Exam Studio"
      className={
        embedded
          ? 'h-full w-full flex flex-col overflow-hidden'
          : 'h-[52vh] md:h-full w-full md:w-[330px] lg:w-[385px] xl:w-[420px] shrink-0 border-t md:border-t-0 md:border-l flex flex-col overflow-hidden'
      }
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Compact Header with Auto-Detected Subject + 1-Day Sprint + Mock */}
      <div
        className="flex items-center justify-between px-3.5 py-2 border-b shrink-0 gap-1.5"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-sm font-bold tracking-tight truncate" style={{ color: 'var(--text-primary)' }}>
              {activeSubject.shortName} Studio
            </h2>
            <span
              className="text-[10px] font-mono font-bold shrink-0"
              style={{ color: TIER_META[activeSubject.tier].accent }}
            >
              T{activeSubject.tier}
            </span>
          </div>
          <p className="text-[10.5px] leading-tight truncate" style={{ color: 'var(--text-muted)' }} title={activeSubject.logicSummary}>
            {activeSubject.logicSummary}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setCardIndex(0);
              setFlipped(false);
              onToggleSprintMode();
            }}
            title="1-Day Sprint: filter strictly to Red-Icon & Spotter items"
            className="h-7 px-2 text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: sprintMode ? 'var(--hy-crimson)' : 'rgba(220,38,38,0.10)',
              color: sprintMode ? '#ffffff' : 'var(--hy-crimson)',
            }}
          >
            <Flame className="w-3 h-3" />
            <span>Sprint</span>
          </button>
          <button
            type="button"
            onClick={onLaunchMockExam}
            title="Launch 5-Section NEET PG Timed Mock"
            className="h-7 w-7 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            style={{ border: '1px solid var(--border-hairline)', color: 'var(--text-primary)' }}
          >
            <Timer className="w-3.5 h-3.5" />
          </button>
          {!embedded && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close study drawer"
              className="h-7 w-7 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Single-Row Chapter Range + Generate + Offline JSON Strip */}
      <div
        className="px-3.5 py-2 border-b space-y-1.5 shrink-0"
        style={{
          borderColor: 'var(--border-hairline)',
          backgroundColor: 'var(--bg-surface-muted)',
        }}
      >
        {packList.length > 1 && (
          <select
            value={activePack?.chapterId ?? ''}
            onChange={(e) => {
              setSelectedPackId(e.target.value);
              setCardIndex(0);
              setActiveMcqIdx(0);
              setFlipped(false);
            }}
            className="w-full h-7 px-2 text-[11px] font-medium outline-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            {packList.map((p) => (
              <option key={p.chapterId} value={p.chapterId}>
                {p.chapterTitle} (p.{p.startPage}–{p.endPage})
              </option>
            ))}
          </select>
        )}

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 text-[11px] font-mono shrink-0" style={{ color: 'var(--text-secondary)' }}>
            <span>p.</span>
            <input
              type="number"
              min={1}
              max={pageCount}
              value={genStartPage}
              onChange={(e) => setGenStartPage(Math.max(1, Number(e.target.value)))}
              aria-label="Start page"
              className="w-10 h-7 px-1 text-center outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
            <span>–</span>
            <input
              type="number"
              min={1}
              max={pageCount}
              value={genEndPage}
              onChange={(e) => setGenEndPage(Math.max(1, Number(e.target.value)))}
              aria-label="End page"
              className="w-10 h-7 px-1 text-center outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            />
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={handleTriggerGenerate}
            className="h-7 px-2.5 text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-55 whitespace-nowrap"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
            }}
          >
            {generating ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Sparkles className="w-3 h-3" />
            )}
            <span>{generating ? 'Building...' : 'Generate'}</span>
          </button>

          <input
            ref={jsonInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              handleJsonPackFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            className="h-7 px-2 text-[11px] font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap hover:bg-black/5 dark:hover:bg-white/10"
            style={{
              border: '1px solid var(--border-hairline)',
              color: 'var(--text-primary)',
              backgroundColor: 'var(--bg-surface)',
            }}
          >
            <Upload className="w-3 h-3" />
            <span>JSON</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setGenStartPage(currentPage);
              setGenEndPage(Math.min(pageCount, currentPage + 3));
            }}
            className="text-[10.5px] font-mono underline cursor-pointer ml-auto whitespace-nowrap"
            style={{ color: 'var(--text-muted)' }}
          >
            p.{currentPage}
          </button>
        </div>

        {(generationInfo || importMsg) && (
          <p className="text-[10.5px] font-mono truncate" style={{ color: 'var(--hy-emerald)' }}>
            {generationInfo || importMsg}
          </p>
        )}
        {generationError && (
          <p className="text-[10.5px] font-medium line-clamp-2" style={{ color: 'var(--hy-crimson)' }}>
            {generationError}
          </p>
        )}
      </div>

      {/* Compact 3-Mode Tab Bar */}
      <div
        className="grid grid-cols-3 border-b shrink-0"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        {(
          [
            {
              id: 'flashcards',
              label: sprintMode
                ? `Sprint (${visibleFlashcards.length})`
                : `Cards (${allFlashcards.length})`,
            },
            { id: 'mcqs', label: `MCQs (${allMcqs.length})` },
            { id: 'tables', label: `Tables (${allTables.length})` },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="h-9 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border-b-2"
              style={{
                borderBottomColor: active ? 'var(--accent)' : 'transparent',
                color: active ? 'var(--accent)' : 'var(--text-secondary)',
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Zero-Scroll Single-Frame Workspace per Tab */}
      <div className="flex-1 min-h-0 flex flex-col p-3.5 overflow-hidden">
        {/* TAB 1: ATOMIC FLASHCARDS */}
        {tab === 'flashcards' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5">
            {!currentCard ? (
              <div className="text-xs text-center my-auto space-y-2" style={{ color: 'var(--text-muted)' }}>
                <p>
                  {sprintMode && allFlashcards.length > 0
                    ? 'No Red-Icon or Spotter cards in this chapter pack.'
                    : 'No flashcards loaded. Generate from pages or import a JSON pack above.'}
                </p>
                {sprintMode && allFlashcards.length > 0 && (
                  <button
                    type="button"
                    onClick={onToggleSprintMode}
                    className="h-7 px-3 text-[11px] font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    Show All {allFlashcards.length} Cards
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-[11px] font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    <span>{safeCardIdx + 1}/{visibleFlashcards.length}</span>
                    <span aria-hidden="true">·</span>
                    <span>{currentCard.type === 'cloze' ? 'Cloze' : 'Q&A'}</span>
                    {currentCard.isRedIcon && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: 'var(--hy-crimson)' }}>Red-Icon</span>
                      </>
                    )}
                    {currentCard.isSpotter && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: 'var(--hy-amber)' }}>Spotter</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatDueLabel(cardSM2)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAnkiExport}
                    className="flex items-center gap-1 font-sans font-semibold hover:underline cursor-pointer shrink-0 ml-2"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Download className="w-3 h-3" />
                    <span>Anki .csv</span>
                  </button>
                </div>

                {/* Flashcard Body (fills available middle space cleanly) */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setFlipped((f) => !f)}
                  onKeyDown={(e) => e.key === 'Enter' && setFlipped((f) => !f)}
                  className="flex-1 min-h-0 metro-surface p-3.5 flex flex-col justify-between cursor-pointer select-text overflow-y-auto scrollbar-thin"
                >
                  <div>
                    <div className="flex items-center justify-between text-[10.5px] font-mono mb-2" style={{ color: 'var(--text-muted)' }}>
                      <span>{flipped ? 'Answer & Formula' : 'Prompt'}</span>
                      {currentCard.pageRef && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onJumpToPage(currentCard.pageRef!);
                          }}
                          className="hover:underline cursor-pointer"
                          style={{ color: 'var(--accent)' }}
                        >
                          p.{currentCard.pageRef}
                        </button>
                      )}
                    </div>

                    <MathText
                      text={currentCard.front}
                      hideCloze={!flipped}
                      className="text-[13px] font-medium"
                    />

                    {flipped && (
                      <div
                        className="mt-3 pt-3 border-t"
                        style={{ borderColor: 'var(--border-hairline)' }}
                      >
                        <MathText text={currentCard.back} className="text-[12.5px]" />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2.5 mt-2 border-t text-[10.5px] font-mono shrink-0" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                    <span className="truncate">{currentCard.tags.join(' · ')}</span>
                    <span className="shrink-0 ml-2">{flipped ? 'Rate below' : 'Tap card'}</span>
                  </div>
                </div>

                {/* Pinned Bottom Action Controls */}
                <div className="space-y-2 shrink-0">
                  {!flipped ? (
                    <button
                      type="button"
                      onClick={() => setFlipped(true)}
                      className="w-full h-9 text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-ink)',
                      }}
                    >
                      Reveal Answer
                    </button>
                  ) : (
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { rating: 'again', label: 'Again', color: 'var(--hy-crimson)', bg: 'rgba(220,38,38,0.12)' },
                          { rating: 'good', label: 'Good', color: 'var(--accent)', bg: 'var(--accent-soft)' },
                          { rating: 'easy', label: 'Easy', color: 'var(--hy-emerald)', bg: 'rgba(5,150,105,0.13)' },
                        ] as const
                      ).map((btn) => (
                        <button
                          key={btn.rating}
                          type="button"
                          onClick={() => {
                            onRateFlashcard(currentCard.id, btn.rating);
                            setFlipped(false);
                            setCardIndex((idx) => (idx + 1) % visibleFlashcards.length);
                          }}
                          className="h-10 flex flex-col items-center justify-center cursor-pointer"
                          style={{ backgroundColor: btn.bg, color: btn.color }}
                        >
                          <span className="text-[11px] font-bold leading-none">{btn.label}</span>
                          <span className="text-[9.5px] font-mono opacity-85 mt-0.5">
                            {cardIntervals[btn.rating]}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((idx) => (idx - 1 + visibleFlashcards.length) % visibleFlashcards.length);
                      }}
                      className="h-8 text-xs font-medium cursor-pointer"
                      style={{
                        border: '1px solid var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFlipped(false);
                        setCardIndex((idx) => (idx + 1) % visibleFlashcards.length);
                      }}
                      className="h-8 text-xs font-medium cursor-pointer"
                      style={{
                        border: '1px solid var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      Next Card
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: NEET PG CLINICAL VIGNETTE MCQS */}
        {tab === 'mcqs' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
            {/* Compact Metrics + Filter Bar */}
            <div className="space-y-1.5 shrink-0">
              <div className="flex items-center justify-between text-[10.5px] font-mono" style={{ color: 'var(--text-muted)' }}>
                <span>Done {mcqStats.attempted}/{allMcqs.length}</span>
                <span style={{ color: 'var(--hy-emerald)' }}>✓ {mcqStats.correct}</span>
                <span style={{ color: 'var(--hy-crimson)' }}>✕ {mcqStats.wrong}</span>
                <span>★ {mcqStats.bookmarked}</span>
              </div>

              <div
                className="grid grid-cols-4 p-0.5 gap-0.5"
                style={{ backgroundColor: 'var(--bg-surface-muted)', border: '1px solid var(--border-hairline)' }}
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'unattempted', label: 'New' },
                    { id: 'wrong', label: 'Wrong' },
                    { id: 'bookmarked', label: 'Saved' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setMcqFilter(f.id);
                      setActiveMcqIdx(0);
                    }}
                    className="h-7 text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: mcqFilter === f.id ? 'var(--bg-surface)' : 'transparent',
                      color: mcqFilter === f.id ? 'var(--text-primary)' : 'var(--text-muted)',
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {!currentMcq ? (
              <p className="text-xs text-center my-auto" style={{ color: 'var(--text-muted)' }}>
                No questions match this filter.
              </p>
            ) : (
              <>
                <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-y-auto scrollbar-thin">
                  <div className="flex items-center justify-between text-[11px] font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>
                    <span>
                      Q{safeMcqIdx + 1}/{filteredMcqs.length}
                      {currentMcq.subjectTag ? ` · ${currentMcq.subjectTag}` : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      {currentMcq.pageRef && (
                        <button
                          type="button"
                          onClick={() => onJumpToPage(currentMcq.pageRef!)}
                          className="hover:underline cursor-pointer"
                          style={{ color: 'var(--accent)' }}
                        >
                          p.{currentMcq.pageRef}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleMCQBookmark(currentMcq.id)}
                        aria-label="Bookmark clinical vignette"
                        className="flex items-center gap-1 cursor-pointer"
                        style={{
                          color: currentMcqAttempt?.bookmarked ? 'var(--hy-amber)' : 'var(--text-muted)',
                        }}
                      >
                        <Bookmark
                          className="w-3 h-3"
                          fill={currentMcqAttempt?.bookmarked ? 'currentColor' : 'none'}
                        />
                        <span>{currentMcqAttempt?.bookmarked ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Compact Vignette */}
                  <div
                    className="metro-surface p-2.5 text-[12px] leading-snug select-text shrink-0"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {currentMcq.vignette}
                  </div>

                  {/* 4 Compact Options */}
                  <div className="space-y-1.5 shrink-0">
                    {currentMcq.options.map((opt, idx) => {
                      const answered =
                        currentMcqAttempt !== undefined && currentMcqAttempt.selectedIndex !== null;
                      const isSelected = currentMcqAttempt?.selectedIndex === idx;
                      const isRight = idx === currentMcq.correctIndex;
                      const letter = String.fromCharCode(65 + idx);

                      let borderColor = 'var(--border-hairline)';
                      let bg = 'var(--bg-surface)';
                      if (answered) {
                        if (isRight) {
                          borderColor = 'var(--hy-emerald)';
                          bg = 'rgba(5, 150, 105, 0.10)';
                        } else if (isSelected && !isRight) {
                          borderColor = 'var(--hy-crimson)';
                          bg = 'rgba(220, 38, 38, 0.10)';
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            onRecordMCQAnswer(currentMcq.id, idx, idx === currentMcq.correctIndex)
                          }
                          className="w-full text-left px-2.5 py-2 text-[11.5px] flex items-start gap-2 transition-colors cursor-pointer"
                          style={{
                            backgroundColor: bg,
                            border: `1px solid ${borderColor}`,
                            color: 'var(--text-primary)',
                          }}
                        >
                          <span className="font-mono text-[11px] font-bold shrink-0" style={{ color: 'var(--text-muted)' }}>
                            {letter}.
                          </span>
                          <span className="flex-1 leading-snug">{opt}</span>
                          {answered && isRight && (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--hy-emerald)' }} />
                          )}
                          {answered && isSelected && !isRight && (
                            <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--hy-crimson)' }} />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Compact Rationale & High-Yield Pearl */}
                  {currentMcqAttempt && currentMcqAttempt.selectedIndex !== null && (
                    <div
                      className="p-2.5 space-y-1 text-[11px] leading-snug select-text"
                      style={{
                        backgroundColor: 'var(--bg-surface-muted)',
                        border: '1px solid var(--border-hairline)',
                      }}
                    >
                      <p style={{ color: 'var(--text-secondary)' }}>{currentMcq.explanation}</p>
                      {currentMcq.highYieldPearl && (
                        <p className="pt-1 border-t font-semibold" style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent)' }}>
                          Pearl: {currentMcq.highYieldPearl}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Pinned Bottom Prev/Next */}
                <div className="grid grid-cols-2 gap-1.5 pt-1 shrink-0">
                  <button
                    type="button"
                    disabled={safeMcqIdx === 0}
                    onClick={() => setActiveMcqIdx((i) => Math.max(0, i - 1))}
                    className="h-8 text-xs font-medium cursor-pointer disabled:opacity-35"
                    style={{
                      border: '1px solid var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={safeMcqIdx >= filteredMcqs.length - 1}
                    onClick={() => setActiveMcqIdx((i) => Math.min(filteredMcqs.length - 1, i + 1))}
                    className="h-8 text-xs font-semibold cursor-pointer disabled:opacity-35"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-ink)',
                    }}
                  >
                    Next Vignette
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: TABLE DRILL MODE */}
        {tab === 'tables' && (
          <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5">
            {!activeTable ? (
              <p className="text-xs text-center my-auto" style={{ color: 'var(--text-muted)' }}>
                No comparison tables in this chapter pack.
              </p>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <h3 className="font-display text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                      {activeTable.title}
                    </h3>
                    <p className="text-[10.5px] font-mono" style={{ color: 'var(--text-muted)' }}>
                      {tableCorrectCount}/{activeTable.maskedCells.length} correct
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {allTables.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTableIdx((i) => (i + 1) % allTables.length);
                          setSelectedCellKey(null);
                        }}
                        className="h-7 px-2 text-[11px] font-medium cursor-pointer"
                        style={{
                          border: '1px solid var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        Next ({(activeTableIdx % allTables.length) + 1}/{allTables.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setTableAnswers({});
                        setSelectedCellKey(null);
                        setShuffleSeed((s) => s + 1);
                      }}
                      title="Reset & reshuffle"
                      className="h-7 w-7 flex items-center justify-center cursor-pointer"
                      style={{
                        border: '1px solid var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Compact Comparison Table */}
                <div className="overflow-auto scrollbar-thin border" style={{ borderColor: 'var(--border-hairline)' }}>
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
                        {activeTable.columns.map((col, idx) => (
                          <th
                            key={idx}
                            className="text-left px-2 py-1.5 font-display font-bold border-b"
                            style={{
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {activeTable.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="border-b"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          {row.map((cell, cIdx) => {
                            const isMasked = activeTable.maskedCells.some(
                              (m) => m.row === rIdx && m.col === cIdx,
                            );
                            const cellKey = `${rIdx}-${cIdx}`;
                            const given = tableAnswers[`${activeTable.id}:${cellKey}`];
                            const isCorrect =
                              given !== undefined &&
                              given.trim().toLowerCase() === cell.trim().toLowerCase();
                            const isSelected = selectedCellKey === cellKey;

                            if (!isMasked) {
                              return (
                                <td
                                  key={cIdx}
                                  className={`px-2 py-1.5 align-top leading-tight ${
                                    cIdx === 0 ? 'font-semibold' : ''
                                  }`}
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {cell}
                                </td>
                              );
                            }

                            return (
                              <td key={cIdx} className="p-1 align-top">
                                <button
                                  type="button"
                                  onClick={() => setSelectedCellKey(cellKey)}
                                  className="w-full min-h-[28px] px-1.5 py-1 text-left text-[10.5px] font-medium leading-tight transition-colors cursor-pointer"
                                  style={{
                                    border: `1.5px solid ${
                                      isSelected
                                        ? 'var(--accent)'
                                        : given
                                          ? isCorrect
                                            ? 'var(--hy-emerald)'
                                            : 'var(--hy-crimson)'
                                          : 'var(--border-strong)'
                                    }`,
                                    backgroundColor: given
                                      ? isCorrect
                                        ? 'rgba(5,150,105,0.10)'
                                        : 'rgba(220,38,38,0.10)'
                                      : isSelected
                                        ? 'var(--accent-soft)'
                                        : 'var(--bg-surface)',
                                    color: given ? 'var(--text-primary)' : 'var(--text-muted)',
                                  }}
                                >
                                  {given ? given : isSelected ? 'Pick ↓' : 'Fill'}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pinned Compact Answer Bank */}
                <div className="space-y-1.5 shrink-0">
                  <div className="flex items-center justify-between text-[10.5px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    <span>{selectedCellKey ? 'Tap answer for selected cell' : 'Tap any blank cell above'}</span>
                    <button
                      type="button"
                      onClick={() => setShuffleSeed((s) => s + 1)}
                      className="flex items-center gap-1 hover:underline cursor-pointer"
                    >
                      <Shuffle className="w-2.5 h-2.5" />
                      <span>Shuffle</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {tableChoiceBank.map((choice, i) => (
                      <button
                        key={i}
                        type="button"
                        disabled={!selectedCellKey}
                        onClick={() => handleCellAssign(choice)}
                        className="px-2 py-1 text-[11px] font-medium cursor-pointer disabled:opacity-45 hover:bg-black/5 dark:hover:bg-white/10"
                        style={{
                          backgroundColor: 'var(--bg-surface-muted)',
                          border: '1px solid var(--border-hairline)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {choice}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
