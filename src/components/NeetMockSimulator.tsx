import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Flag,
  Lock,
  RotateCcw,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { ClinicalMCQ, SubjectId } from '../types/workbook';
import { buildNeetPgMockSections } from '../data/neetPgQuestionBank';
import { getSubjectById } from '../data/subjects19';

interface NeetMockSimulatorProps {
  open: boolean;
  onClose: () => void;
  userMcqs: ClinicalMCQ[];
  onRecordMockResults: (
    results: Array<{ mcqId: string; selectedIndex: number; isCorrect: boolean }>,
  ) => void;
}

type ExamPhase = 'setup' | 'active' | 'summary';
type ExamPreset = 'full' | 'sprint';

const SECTION_LABELS = ['Section A', 'Section B', 'Section C', 'Section D', 'Section E'];

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const NeetMockSimulator: React.FC<NeetMockSimulatorProps> = ({
  open,
  onClose,
  userMcqs,
  onRecordMockResults,
}) => {
  const [phase, setPhase] = useState<ExamPhase>('setup');
  const [preset, setPreset] = useState<ExamPreset>('full');
  const [sections, setSections] = useState<ClinicalMCQ[][]>([]);
  const [sectionIdx, setSectionIdx] = useState(0);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(42 * 60);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [reviewWrongIdx, setReviewWrongIdx] = useState(0);

  const questionsPerSection = preset === 'full' ? 36 : 6;
  const minutesPerSection = preset === 'full' ? 42 : 7;

  // Reset to setup whenever reopened
  useEffect(() => {
    if (open) {
      setPhase('setup');
      setSectionIdx(0);
      setQuestionIdx(0);
      setAnswers({});
      setMarked({});
      setReviewWrongIdx(0);
    }
  }, [open]);

  const finishExam = (finalSections: ClinicalMCQ[][], finalAnswers: Record<string, number>) => {
    const records: Array<{ mcqId: string; selectedIndex: number; isCorrect: boolean }> = [];
    for (const sec of finalSections) {
      for (const q of sec) {
        const sel = finalAnswers[q.id];
        if (sel !== undefined) {
          records.push({
            mcqId: q.id,
            selectedIndex: sel,
            isCorrect: sel === q.correctIndex,
          });
        }
      }
    }
    onRecordMockResults(records);
    setPhase('summary');
  };

  const lockAndAdvanceSection = () => {
    if (sectionIdx >= sections.length - 1) {
      finishExam(sections, answers);
      return;
    }
    setSectionIdx((s) => s + 1);
    setQuestionIdx(0);
    setSecondsLeft(minutesPerSection * 60);
  };

  // Strict per-section countdown timer (auto-locks section at 00:00)
  useEffect(() => {
    if (!open || phase !== 'active') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (sectionIdx >= sections.length - 1) {
            finishExam(sections, answers);
            return 0;
          }
          setSectionIdx((s) => s + 1);
          setQuestionIdx(0);
          return minutesPerSection * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, phase, sectionIdx, sections, answers, minutesPerSection]);

  const summary = useMemo(() => {
    if (phase !== 'summary') return null;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    const wrongList: Array<{ q: ClinicalMCQ; selected: number }> = [];
    const tierStats: Record<1 | 2 | 3, { correct: number; total: number }> = {
      1: { correct: 0, total: 0 },
      2: { correct: 0, total: 0 },
      3: { correct: 0, total: 0 },
    };
    const sectionScores = sections.map((sec, idx) => {
      let c = 0;
      let w = 0;
      for (const q of sec) {
        const subj = getSubjectById(q.subjectId as SubjectId | undefined);
        tierStats[subj.tier].total += 1;
        const sel = answers[q.id];
        if (sel === undefined) {
          skipped += 1;
        } else if (sel === q.correctIndex) {
          c += 1;
          correct += 1;
          tierStats[subj.tier].correct += 1;
        } else {
          w += 1;
          wrong += 1;
          wrongList.push({ q, selected: sel });
        }
      }
      return {
        label: SECTION_LABELS[idx],
        correct: c,
        wrong: w,
        score: c * 4 - w,
      };
    });

    const totalQuestions = sections.reduce((sum, s) => sum + s.length, 0);
    const maxScore = totalQuestions * 4;
    const score = correct * 4 - wrong;
    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

    return {
      score,
      maxScore,
      correct,
      wrong,
      skipped,
      accuracy,
      sectionScores,
      tierStats,
      wrongList,
    };
  }, [phase, sections, answers]);

  if (!open) return null;

  const startMock = () => {
    const built = buildNeetPgMockSections(userMcqs, questionsPerSection);
    setSections(built);
    setSectionIdx(0);
    setQuestionIdx(0);
    setAnswers({});
    setMarked({});
    setSecondsLeft(minutesPerSection * 60);
    setPhase('active');
  };

  const activeSection = sections[sectionIdx] ?? [];
  const activeQ = activeSection[questionIdx];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {/* Top Exam Bar */}
      <header
        className="h-12 px-4 border-b flex items-center justify-between gap-3 shrink-0"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-sm font-bold whitespace-nowrap">
            NEET PG Timed Mock Simulator
          </span>
          {phase === 'active' && (
            <div className="hidden md:flex items-center gap-1">
              {SECTION_LABELS.map((lbl, idx) => {
                const lockedPast = idx < sectionIdx;
                const lockedFuture = idx > sectionIdx;
                const current = idx === sectionIdx;
                return (
                  <div
                    key={lbl}
                    className="h-7 px-2 text-[11px] font-mono font-semibold flex items-center gap-1"
                    style={{
                      backgroundColor: current
                        ? 'var(--accent)'
                        : 'var(--bg-surface-muted)',
                      color: current
                        ? 'var(--accent-ink)'
                        : lockedPast
                          ? 'var(--hy-emerald)'
                          : 'var(--text-muted)',
                      border: '1px solid var(--border-hairline)',
                    }}
                  >
                    {(lockedPast || lockedFuture) && <Lock className="w-2.5 h-2.5" />}
                    <span>{lbl.replace('Section ', 'S')}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {phase === 'active' && (
            <>
              <div
                className="h-8 px-2.5 font-mono text-xs font-bold flex items-center gap-1.5"
                style={{
                  backgroundColor:
                    secondsLeft < 180 ? 'rgba(220,38,38,0.14)' : 'var(--bg-surface-muted)',
                  color: secondsLeft < 180 ? 'var(--hy-crimson)' : 'var(--text-primary)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{formatCountdown(secondsLeft)}</span>
              </div>
              <button
                type="button"
                onClick={lockAndAdvanceSection}
                className="h-8 px-3 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                <span>
                  {sectionIdx < 4 ? `Lock ${SECTION_LABELS[sectionIdx]}` : 'Submit Exam'}
                </span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit mock simulator"
            className="h-8 px-2.5 text-xs font-medium flex items-center gap-1 cursor-pointer hover:bg-black/5 dark:hover:bg-white/10"
            style={{ border: '1px solid var(--border-hairline)', color: 'var(--text-primary)' }}
          >
            <X className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* PHASE 1: SETUP (Zero-Scroll Compact Launchpad) */}
      {phase === 'setup' && (
        <div className="flex-1 flex items-center justify-center p-4 overflow-hidden">
          <div className="metro-surface w-full max-w-[640px] p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold tracking-tight">
                NBEMS 5-Section Time-Bound Examination
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Pulls clinical vignettes proportionally across all 19 NEET PG subjects (Tier 1 45%, Tier 2 35%, Tier 3 20%). Once a section is locked or its timer expires, you cannot return to previous sections.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPreset('full')}
                className="p-3.5 text-left cursor-pointer space-y-1"
                style={{
                  backgroundColor: preset === 'full' ? 'var(--accent-soft)' : 'var(--bg-surface-muted)',
                  border: `1.5px solid ${preset === 'full' ? 'var(--accent)' : 'var(--border-hairline)'}`,
                }}
              >
                <p className="font-display text-sm font-bold">Full NEET PG Pattern</p>
                <p className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                  5 sections × 36 Qs = 180 MCQs
                </p>
                <p className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  42 min/section · +4 / -1 · Max 720
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPreset('sprint')}
                className="p-3.5 text-left cursor-pointer space-y-1"
                style={{
                  backgroundColor: preset === 'sprint' ? 'var(--accent-soft)' : 'var(--bg-surface-muted)',
                  border: `1.5px solid ${preset === 'sprint' ? 'var(--accent)' : 'var(--border-hairline)'}`,
                }}
              >
                <p className="font-display text-sm font-bold">Rapid 5-Section Sprint</p>
                <p className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                  5 sections × 6 Qs = 30 MCQs
                </p>
                <p className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                  7 min/section · +4 / -1 · Max 120
                </p>
              </button>
            </div>

            <div
              className="p-3 flex items-start gap-2.5 text-xs"
              style={{
                backgroundColor: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--hy-amber)' }} />
              <span>
                Strict section lock enforced: {userMcqs.length} MCQs loaded from your imported workbooks + curated 19-subject NEET PG clinical bank.
              </span>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 text-xs font-medium cursor-pointer"
                style={{ border: '1px solid var(--border-hairline)', color: 'var(--text-primary)' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={startMock}
                className="h-10 px-5 text-xs font-bold cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Begin Section A ({minutesPerSection}:00)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 2: ACTIVE TIMED SECTION (Zero-Scroll 2-Column Exam Desk) */}
      {phase === 'active' && activeQ && (
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Question Desk */}
          <div className="flex-1 min-w-0 p-4 md:p-6 flex flex-col justify-between gap-3 overflow-hidden">
            <div className="space-y-3 overflow-y-auto scrollbar-thin pr-1">
              <div className="flex items-center justify-between text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                <span>
                  {SECTION_LABELS[sectionIdx]} · Q{questionIdx + 1} of {activeSection.length}
                </span>
                <span>
                  {activeQ.subjectTag ?? getSubjectById(activeQ.subjectId).name} · +4 / -1
                </span>
              </div>

              <div
                className="metro-surface p-4 text-sm leading-relaxed select-text"
                style={{ color: 'var(--text-primary)' }}
              >
                {activeQ.vignette}
              </div>

              <div className="space-y-2">
                {activeQ.options.map((opt, idx) => {
                  const selected = answers[activeQ.id] === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [activeQ.id]: idx }))
                      }
                      className="w-full text-left px-3.5 py-2.5 text-sm flex items-start gap-3 transition-colors cursor-pointer"
                      style={{
                        backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                        border: `1.5px solid ${selected ? 'var(--accent)' : 'var(--border-hairline)'}`,
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span
                        className="font-mono text-xs font-bold pt-0.5 shrink-0"
                        style={{ color: selected ? 'var(--accent)' : 'var(--text-muted)' }}
                      >
                        {letter}.
                      </span>
                      <span className="leading-snug">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Controls */}
            <div
              className="pt-3 border-t flex items-center justify-between gap-2 flex-wrap shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => {
                      const next = { ...prev };
                      delete next[activeQ.id];
                      return next;
                    })
                  }
                  className="h-9 px-3 text-xs font-medium cursor-pointer"
                  style={{ border: '1px solid var(--border-hairline)', color: 'var(--text-secondary)' }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMarked((prev) => ({ ...prev, [activeQ.id]: !prev[activeQ.id] }))
                  }
                  className="h-9 px-3 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  style={{
                    border: `1px solid ${marked[activeQ.id] ? 'var(--hy-amber)' : 'var(--border-hairline)'}`,
                    backgroundColor: marked[activeQ.id] ? 'rgba(217,119,6,0.12)' : 'transparent',
                    color: marked[activeQ.id] ? 'var(--hy-amber)' : 'var(--text-primary)',
                  }}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>{marked[activeQ.id] ? 'Marked' : 'Mark Review'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={questionIdx === 0}
                  onClick={() => setQuestionIdx((i) => Math.max(0, i - 1))}
                  className="h-9 px-3 text-xs font-medium cursor-pointer disabled:opacity-35"
                  style={{ border: '1px solid var(--border-hairline)', color: 'var(--text-primary)' }}
                >
                  Previous
                </button>
                {questionIdx < activeSection.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setQuestionIdx((i) => Math.min(activeSection.length - 1, i + 1))}
                    className="h-9 px-4 text-xs font-semibold cursor-pointer"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    Save & Next
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={lockAndAdvanceSection}
                    className="h-9 px-4 text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: 'var(--hy-crimson)', color: '#ffffff' }}
                  >
                    {sectionIdx < 4 ? `Lock & Start ${SECTION_LABELS[sectionIdx + 1]}` : 'Finish Exam'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right 36-Question Section Palette (6×6 compact grid — zero scroll) */}
          <aside
            className="w-full md:w-[250px] shrink-0 border-t md:border-t-0 md:border-l p-3.5 flex flex-col justify-between gap-3"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-display font-bold">{SECTION_LABELS[sectionIdx]} Palette</span>
                <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {activeSection.filter((q) => answers[q.id] !== undefined).length}/{activeSection.length}
                </span>
              </div>

              <div className="grid grid-cols-6 gap-1">
                {activeSection.map((q, idx) => {
                  const isAnswered = answers[q.id] !== undefined;
                  const isMarked = Boolean(marked[q.id]);
                  const isCurrent = idx === questionIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQuestionIdx(idx)}
                      className="h-8 text-[11px] font-mono font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: isMarked
                          ? 'rgba(217, 119, 6, 0.22)'
                          : isAnswered
                            ? 'rgba(5, 150, 105, 0.20)'
                            : 'var(--bg-surface-muted)',
                        color: isMarked
                          ? 'var(--hy-amber)'
                          : isAnswered
                            ? 'var(--hy-emerald)'
                            : 'var(--text-secondary)',
                        outline: isCurrent ? '2px solid var(--accent)' : 'none',
                        outlineOffset: '-1px',
                      }}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 text-[11px] font-mono pt-2 border-t" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
              <div className="flex justify-between">
                <span style={{ color: 'var(--hy-emerald)' }}>■ Answered</span>
                <span>{activeSection.filter((q) => answers[q.id] !== undefined).length}</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: 'var(--hy-amber)' }}>■ Marked</span>
                <span>{activeSection.filter((q) => marked[q.id]).length}</span>
              </div>
              <div className="flex justify-between">
                <span>□ Remaining</span>
                <span>{activeSection.filter((q) => answers[q.id] === undefined).length}</span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* PHASE 3: SCORECARD & WRONG-MCQ ERROR REVIEW (Zero-Scroll 2-Column) */}
      {phase === 'summary' && summary && (
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <div className="w-full md:w-[360px] shrink-0 border-b md:border-b-0 md:border-r p-4 flex flex-col justify-between gap-3" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}>
            <div className="space-y-3">
              <div>
                <p className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                  NEET PG SCORE (+4 / -1)
                </p>
                <p className="font-display text-3xl font-extrabold font-mono mt-0.5">
                  {summary.score} <span className="text-base font-normal" style={{ color: 'var(--text-muted)' }}>/ {summary.maxScore}</span>
                </p>
                <div className="flex items-center gap-2 text-xs font-mono mt-1">
                  <span style={{ color: 'var(--hy-emerald)' }}>✓ {summary.correct}</span>
                  <span>·</span>
                  <span style={{ color: 'var(--hy-crimson)' }}>✕ {summary.wrong}</span>
                  <span>·</span>
                  <span style={{ color: 'var(--text-muted)' }}>Skip {summary.skipped}</span>
                  <span>·</span>
                  <span>{summary.accuracy}% acc</span>
                </div>
              </div>

              <div className="metro-surface divide-y text-xs font-mono" style={{ borderColor: 'var(--border-hairline)' }}>
                {summary.sectionScores.map((s) => (
                  <div key={s.label} className="flex items-center justify-between px-3 py-1.5">
                    <span style={{ color: 'var(--text-primary)' }}>{s.label}</span>
                    <span>
                      <span style={{ color: 'var(--hy-emerald)' }}>+{s.correct * 4}</span>{' '}
                      <span style={{ color: 'var(--hy-crimson)' }}>-{s.wrong}</span>{' '}
                      <strong className="ml-1">{s.score}</strong>
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[11px]">
                {([1, 2, 3] as const).map((tier) => {
                  const t = summary.tierStats[tier];
                  const pct = t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0;
                  return (
                    <div key={tier} className="metro-surface p-2">
                      <p style={{ color: 'var(--text-muted)' }}>Tier {tier}</p>
                      <p className="font-bold text-sm mt-0.5">{pct}%</p>
                      <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {t.correct}/{t.total}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="h-9 w-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start New Mock</span>
            </button>
          </div>

          {/* Right Wrong-MCQ Error Log Review */}
          <div className="flex-1 min-w-0 p-4 md:p-5 flex flex-col justify-between gap-3 overflow-hidden">
            {summary.wrongList.length === 0 ? (
              <div className="my-auto text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 mx-auto" style={{ color: 'var(--hy-emerald)' }} />
                <p className="font-display text-base font-bold">Zero Incorrect Responses</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Every attempted clinical vignette was answered accurately.
                </p>
              </div>
            ) : (
              (() => {
                const safeIdx = Math.min(reviewWrongIdx, summary.wrongList.length - 1);
                const item = summary.wrongList[safeIdx];
                return (
                  <>
                    <div className="space-y-2.5 overflow-y-auto scrollbar-thin">
                      <div className="flex items-center justify-between text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                        <span style={{ color: 'var(--hy-crimson)' }}>
                          Wrong-MCQ Error Log · {safeIdx + 1} / {summary.wrongList.length}
                        </span>
                        <span>{item.q.subjectTag}</span>
                      </div>

                      <div className="metro-surface p-3.5 text-xs leading-relaxed">
                        {item.q.vignette}
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 text-xs">
                        <div className="p-2.5 flex items-start gap-2" style={{ backgroundColor: 'rgba(220,38,38,0.10)', border: '1px solid var(--hy-crimson)' }}>
                          <XCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--hy-crimson)' }} />
                          <span>
                            <strong>Your choice:</strong> {item.q.options[item.selected]}
                          </span>
                        </div>
                        <div className="p-2.5 flex items-start gap-2" style={{ backgroundColor: 'rgba(5,150,105,0.10)', border: '1px solid var(--hy-emerald)' }}>
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--hy-emerald)' }} />
                          <span>
                            <strong>Correct:</strong> {item.q.options[item.q.correctIndex]}
                          </span>
                        </div>
                      </div>

                      <div className="metro-surface p-3 text-xs space-y-1.5 leading-relaxed">
                        <p style={{ color: 'var(--text-secondary)' }}>{item.q.explanation}</p>
                        <p className="font-semibold pt-1.5 border-t" style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent)' }}>
                          High-Yield Pearl: {item.q.highYieldPearl}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between shrink-0">
                      <button
                        type="button"
                        disabled={safeIdx === 0}
                        onClick={() => setReviewWrongIdx((i) => Math.max(0, i - 1))}
                        className="h-8 px-3 text-xs font-medium cursor-pointer disabled:opacity-35"
                        style={{ border: '1px solid var(--border-hairline)' }}
                      >
                        Prev Error
                      </button>
                      <button
                        type="button"
                        disabled={safeIdx >= summary.wrongList.length - 1}
                        onClick={() =>
                          setReviewWrongIdx((i) => Math.min(summary.wrongList.length - 1, i + 1))
                        }
                        className="h-8 px-3 text-xs font-semibold cursor-pointer disabled:opacity-35"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                      >
                        Next Error
                      </button>
                    </div>
                  </>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
};
