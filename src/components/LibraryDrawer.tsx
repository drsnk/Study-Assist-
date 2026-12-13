import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  FileText,
  FileUp,
  Flame,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  SubjectId,
  SubjectMetricsSummary,
  SubjectTier,
  WorkbookDocumentMeta,
} from '../types/workbook';
import { SUBJECTS_19, TIER_META, getSubjectById } from '../data/subjects19';

interface LibraryDrawerProps {
  open: boolean;
  onClose: () => void;
  documents: WorkbookDocumentMeta[];
  activeDocHash: string;
  subjectMetrics: Record<SubjectId, SubjectMetricsSummary>;
  importing: boolean;
  importError: string | null;
  lastDetectionNotice: string | null;
  onImportPdf: (file: File) => void;
  onSelectDocument: (hash: string) => void;
  onDeleteDocument: (hash: string) => void;
  onOverrideDocumentSubject: (hash: string, subjectId: SubjectId) => void;
  onLaunchMockExam: () => void;
  onActivateSubjectSprint: (subjectId: SubjectId) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const LibraryDrawer: React.FC<LibraryDrawerProps> = ({
  open,
  onClose,
  documents,
  activeDocHash,
  subjectMetrics,
  importing,
  importError,
  lastDetectionNotice,
  onImportPdf,
  onSelectDocument,
  onDeleteDocument,
  onOverrideDocumentSubject,
  onLaunchMockExam,
  onActivateSubjectSprint,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [view, setView] = useState<'shelf' | 'files'>('shelf');
  const [tierFilter, setTierFilter] = useState<'all' | SubjectTier>('all');
  const [focusedSubjectId, setFocusedSubjectId] = useState<SubjectId>('pharmacology');

  const activeDoc = useMemo(
    () => documents.find((d) => d.hash === activeDocHash),
    [documents, activeDocHash],
  );

  const visibleSubjects = useMemo(
    () =>
      tierFilter === 'all'
        ? SUBJECTS_19
        : SUBJECTS_19.filter((s) => s.tier === tierFilter),
    [tierFilter],
  );

  if (!open) return null;

  const focusedSubject = getSubjectById(focusedSubjectId);
  const focusedMetrics = subjectMetrics[focusedSubject.id];
  const focusedDocs = documents.filter((d) => d.subjectId === focusedSubject.id);

  const handleFileList = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      onImportPdf(file);
    }
  };

  return (
    <aside
      aria-label="19-Subject Shelf and PDF Library"
      className="absolute inset-y-0 left-0 z-35 w-full sm:w-[330px] shadow-xl xl:static xl:z-auto xl:w-[310px] xl:shadow-none h-full min-h-0 shrink-0 border-r flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Hidden shared PDF file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          handleFileList(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Compact Header */}
      <div
        className="flex items-center justify-between px-3.5 py-2 border-b shrink-0 gap-2"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold tracking-tight truncate" style={{ color: 'var(--text-primary)' }}>
            19-Subject Shelf
          </h2>
          <p className="text-[10.5px] font-mono truncate" style={{ color: 'var(--text-muted)' }}>
            T1 45% · T2 35% · T3 20%
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onLaunchMockExam}
            title="Launch 5-Section NEET PG Timed Mock (180 MCQs)"
            className="h-8 px-2 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
            }}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>Mock</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close library"
            className="h-8 w-8 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Switcher: 19-Subject Shelf vs PDF Files */}
      <div className="grid grid-cols-2 border-b shrink-0" style={{ borderColor: 'var(--border-hairline)' }}>
        <button
          type="button"
          onClick={() => setView('shelf')}
          className="h-8 text-xs font-semibold cursor-pointer border-b-2"
          style={{
            borderBottomColor: view === 'shelf' ? 'var(--accent)' : 'transparent',
            color: view === 'shelf' ? 'var(--accent)' : 'var(--text-secondary)',
            backgroundColor: view === 'shelf' ? 'var(--accent-soft)' : 'transparent',
          }}
        >
          19 Subjects
        </button>
        <button
          type="button"
          onClick={() => setView('files')}
          className="h-8 text-xs font-semibold cursor-pointer border-b-2"
          style={{
            borderBottomColor: view === 'files' ? 'var(--accent)' : 'transparent',
            color: view === 'files' ? 'var(--accent)' : 'var(--text-secondary)',
            backgroundColor: view === 'files' ? 'var(--accent-soft)' : 'transparent',
          }}
        >
          PDF Files ({documents.length})
        </button>
      </div>

      {/* VIEW 1: 19-SUBJECT SHELF DASHBOARD (Streamlined, zero-scroll fit) */}
      {view === 'shelf' && (
        <div className="flex-1 min-h-0 flex flex-col p-2.5 gap-2 overflow-hidden">
          {/* Tier Segmented Filter */}
          <div
            className="grid grid-cols-4 p-0.5 gap-0.5 shrink-0"
            style={{ backgroundColor: 'var(--bg-surface-muted)', border: '1px solid var(--border-hairline)' }}
          >
            {(
              [
                { id: 'all', label: 'All (19)' },
                { id: 1, label: 'T1 45%' },
                { id: 2, label: 'T2 35%' },
                { id: 3, label: 'T3 20%' },
              ] as const
            ).map((t) => (
              <button
                key={String(t.id)}
                type="button"
                onClick={() => setTierFilter(t.id)}
                className="h-7 text-[10.5px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: tierFilter === t.id ? 'var(--bg-surface)' : 'transparent',
                  color: tierFilter === t.id ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Dense 2-Column 19-Subject Metro Grid */}
          <div className="flex-1 min-h-0 grid grid-cols-2 auto-rows-min gap-1 overflow-y-auto scrollbar-thin pr-0.5">
            {visibleSubjects.map((subj) => {
              const m = subjectMetrics[subj.id];
              const isSelected = focusedSubjectId === subj.id;
              const isCurrentDocSubj = activeDoc?.subjectId === subj.id;
              const tierColor = TIER_META[subj.tier].accent;

              return (
                <button
                  key={subj.id}
                  type="button"
                  onClick={() => {
                    setFocusedSubjectId(subj.id);
                    const matchingDoc = documents.find((d) => d.subjectId === subj.id);
                    if (matchingDoc && matchingDoc.hash !== activeDocHash) {
                      onSelectDocument(matchingDoc.hash);
                    }
                  }}
                  className="text-left px-2 py-1.5 transition-colors cursor-pointer flex flex-col gap-1"
                  style={{
                    backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg-surface-muted)',
                    border: `1px solid ${
                      isSelected
                        ? 'var(--accent)'
                        : isCurrentDocSubj
                          ? 'var(--border-strong)'
                          : 'var(--border-hairline)'
                    }`,
                  }}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="text-[11px] font-display font-bold truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {subj.shortName}
                    </span>
                    <span
                      className="text-[9.5px] font-mono font-semibold shrink-0"
                      style={{ color: tierColor }}
                    >
                      T{subj.tier}
                    </span>
                  </div>

                  {/* Completion Bar */}
                  <div
                    className="w-full h-1 overflow-hidden"
                    style={{ backgroundColor: 'var(--border-hairline)' }}
                  >
                    <div
                      className="h-full"
                      style={{
                        width: `${m?.completionPct ?? 0}%`,
                        backgroundColor: tierColor,
                      }}
                    />
                  </div>

                  {/* Unboxed micro telemetry: Red-Icon Mastery % · Wrong MCQs · PDFs */}
                  <div
                    className="flex items-center justify-between text-[9.5px] font-mono"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span>HY {m?.redIconMasteryPct ?? 0}%</span>
                    <span>
                      {(m?.wrongMcqCount ?? 0) > 0 ? (
                        <span style={{ color: 'var(--hy-crimson)' }}>Err {m.wrongMcqCount}</span>
                      ) : (
                        `${m?.docCount ?? 0} PDF`
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Focused Subject Auto-Logic Inspector & Quick Action Footer */}
          <div
            className="p-2.5 space-y-1.5 shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface-muted)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                {focusedSubject.name}
              </span>
              <span className="text-[10px] font-mono shrink-0" style={{ color: TIER_META[focusedSubject.tier].accent }}>
                T{focusedSubject.tier} · ~{focusedSubject.examQuestionsTarget} Qs
              </span>
            </div>

            <p className="text-[10.5px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
              {focusedSubject.logicSummary}
            </p>

            <div className="flex items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 h-7 px-2 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <FileUp className="w-3 h-3" style={{ color: 'var(--accent)' }} />
                <span>{focusedDocs.length > 0 ? 'Add PDF' : 'Import PDF'}</span>
              </button>

              {focusedSubject.sprintEligible && (
                <button
                  type="button"
                  onClick={() => onActivateSubjectSprint(focusedSubject.id)}
                  className="h-7 px-2 text-[11px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor: 'rgba(220, 38, 38, 0.12)',
                    color: 'var(--hy-crimson)',
                  }}
                >
                  <Flame className="w-3 h-3" />
                  <span>1-Day Sprint</span>
                </button>
              )}
            </div>

            {focusedMetrics && focusedMetrics.wrongMcqCount > 0 && (
              <p className="text-[10px] font-mono" style={{ color: 'var(--hy-crimson)' }}>
                {focusedMetrics.wrongMcqCount} wrong MCQs logged in Study Drawer → Wrong filter
              </p>
            )}
          </div>
        </div>
      )}

      {/* VIEW 2: PDF FILES & AUTO-CLASSIFICATION OVERRIDE */}
      {view === 'files' && (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="p-2.5 border-b shrink-0 space-y-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handleFileList(e.dataTransfer.files);
              }}
              className="px-3 py-2 border border-dashed flex items-center gap-2 transition-colors cursor-pointer"
              style={{
                borderColor: dragActive ? 'var(--accent)' : 'var(--border-strong)',
                backgroundColor: dragActive ? 'var(--accent-soft)' : 'var(--bg-surface-muted)',
              }}
            >
              <FileUp className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                  {importing ? 'Auto-detecting subject & hashing…' : 'Import Marrow Workbook PDF'}
                </p>
                <p className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                  Auto-classifies across all 19 NEET PG subjects
                </p>
              </div>
            </div>

            {lastDetectionNotice && (
              <p className="text-[10.5px] font-mono leading-snug" style={{ color: 'var(--hy-emerald)' }}>
                {lastDetectionNotice}
              </p>
            )}
            {importError && (
              <p className="text-[10.5px] font-medium" style={{ color: 'var(--hy-crimson)' }}>
                {importError}
              </p>
            )}
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {documents.map((doc) => {
              const isCurrent = doc.hash === activeDocHash;
              const subj = getSubjectById(doc.subjectId);
              return (
                <div
                  key={doc.hash}
                  className="px-3 py-2.5 space-y-1.5 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                  style={{
                    backgroundColor: isCurrent ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectDocument(doc.hash)}
                      className="flex-1 text-left flex items-center gap-2 cursor-pointer min-w-0"
                    >
                      <div
                        className="h-7 w-7 shrink-0 flex items-center justify-center"
                        style={{
                          backgroundColor: isCurrent ? 'var(--accent)' : 'var(--bg-surface-muted)',
                          color: isCurrent ? 'var(--accent-ink)' : 'var(--text-secondary)',
                          border: '1px solid var(--border-hairline)',
                        }}
                      >
                        {isCurrent ? <Check className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                          {doc.title}
                        </p>
                        <div className="flex items-center gap-1 text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                          <span>{doc.pageCount}pp</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatBytes(doc.fileSize)}</span>
                          <span aria-hidden="true">·</span>
                          <span>p.{doc.lastPage}</span>
                        </div>
                      </div>
                    </button>

                    {!doc.isSample && (
                      <button
                        type="button"
                        onClick={() => onDeleteDocument(doc.hash)}
                        aria-label={`Remove ${doc.title}`}
                        className="h-7 w-7 shrink-0 flex items-center justify-center hover:bg-red-500/10 cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Subject Auto-Classification Selector */}
                  <div className="flex items-center justify-between gap-2 pl-9">
                    <select
                      aria-label={`Subject for ${doc.title}`}
                      value={subj.id}
                      onChange={(e) =>
                        onOverrideDocumentSubject(doc.hash, e.target.value as SubjectId)
                      }
                      className="h-6 px-1.5 text-[10.5px] font-medium outline-none flex-1 min-w-0"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {SUBJECTS_19.map((s) => (
                        <option key={s.id} value={s.id}>
                          T{s.tier} · {s.name}
                        </option>
                      ))}
                    </select>
                    {doc.detectionConfidence && (
                      <span className="text-[10px] font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {doc.detectionConfidence}% match
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
};
