import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FlaskConical,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  SubjectId,
  SubjectRuleConfig,
  SubjectTopicRule,
  TopicPriority,
} from '../types/workbook';
import {
  DEFAULT_SUBJECT_RULE_LIST,
  exportSubjectRuleJson,
  getEffectiveSubjectRule,
  hasCustomSubjectOverride,
  resetSubjectRuleOverride,
  saveSubjectRuleOverride,
  validateSubjectRulePayload,
} from '../lib/subjectRuleRegistry';
import { testRuleAgainstText } from '../lib/subjectDetector';
import { TIER_META } from '../data/subjects19';

interface SubjectRulesEditorModalProps {
  open: boolean;
  initialSubjectId: SubjectId;
  currentPageNumber: number;
  currentPageText: string;
  onClose: () => void;
  onRulesSaved: (subjectId: SubjectId) => void;
}

const GROUPS: Array<{ label: string; category: SubjectRuleConfig['category'] }> = [
  { label: 'Major Clinical', category: 'clinical-major' },
  { label: 'Para-Clinical', category: 'para-clinical' },
  { label: 'Pre-Clinical', category: 'pre-clinical' },
  { label: 'Short Clinical', category: 'clinical-short' },
];

export const SubjectRulesEditorModal: React.FC<SubjectRulesEditorModalProps> = ({
  open,
  initialSubjectId,
  currentPageNumber,
  currentPageText,
  onClose,
  onRulesSaved,
}) => {
  const [selectedId, setSelectedId] = useState<SubjectId>(initialSubjectId);
  const [draft, setDraft] = useState<SubjectRuleConfig>(() =>
    getEffectiveSubjectRule(initialSubjectId),
  );
  const [dirty, setDirty] = useState(false);
  const [expandedRuleId, setExpandedRuleId] = useState<string | null>(null);
  const [newSignature, setNewSignature] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [testResults, setTestResults] = useState<Record<string, string[]>>({});
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedId(initialSubjectId);
    const loaded = getEffectiveSubjectRule(initialSubjectId);
    setDraft(loaded);
    setExpandedRuleId(loaded.topicRules[0]?.id ?? null);
    setDirty(false);
    setStatusMessage(null);
    setTestResults({});
  }, [open, initialSubjectId]);

  if (!open) return null;

  const selectSubject = (id: SubjectId) => {
    setSelectedId(id);
    const loaded = getEffectiveSubjectRule(id);
    setDraft(loaded);
    setExpandedRuleId(loaded.topicRules[0]?.id ?? null);
    setDirty(false);
    setStatusMessage(null);
    setTestResults({});
  };

  const updateDraft = (updater: (prev: SubjectRuleConfig) => SubjectRuleConfig) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
    setStatusMessage(null);
  };

  const handleAddSignature = () => {
    const tokens = newSignature
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (tokens.length === 0) return;
    updateDraft((prev) => ({
      ...prev,
      signatures: Array.from(new Set([...prev.signatures, ...tokens])),
    }));
    setNewSignature('');
  };

  const handleRemoveSignature = (sig: string) => {
    updateDraft((prev) => ({
      ...prev,
      signatures: prev.signatures.filter((s) => s !== sig),
    }));
  };

  const handleAddRule = () => {
    const newRule: SubjectTopicRule = {
      id: `${draft.id}-custom-${Date.now()}`,
      name: 'Custom High-Yield Topic',
      category: 'Custom PYQ',
      priority: 'must-know',
      keywords: [],
      patterns: [],
      questionAngle: 'Important topic added for quick active recall and exam revision.',
      cardTemplate: 'Recall the key exam fact for {{term}}.',
      autoTapeHint: true,
    };
    updateDraft((prev) => ({
      ...prev,
      topicRules: [newRule, ...prev.topicRules],
    }));
    setExpandedRuleId(newRule.id);
  };

  const handleUpdateRule = (ruleId: string, patch: Partial<SubjectTopicRule>) => {
    updateDraft((prev) => ({
      ...prev,
      topicRules: prev.topicRules.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)),
    }));
  };

  const handleDeleteRule = (ruleId: string) => {
    updateDraft((prev) => ({
      ...prev,
      topicRules: prev.topicRules.filter((r) => r.id !== ruleId),
    }));
    if (expandedRuleId === ruleId) setExpandedRuleId(null);
  };

  const handleTestRule = (rule: SubjectTopicRule) => {
    const matches = testRuleAgainstText(rule, currentPageText);
    setTestResults((prev) => ({ ...prev, [rule.id]: matches }));
  };

  const handleSave = () => {
    try {
      const saved = saveSubjectRuleOverride(draft);
      setDraft(saved);
      setDirty(false);
      setStatusMessage({
        kind: 'ok',
        text: `Saved ${saved.name} rules and refreshed page detection.`,
      });
      onRulesSaved(saved.id);
    } catch (err) {
      setStatusMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to save rules.',
      });
    }
  };

  const handleResetDefault = () => {
    const reset = resetSubjectRuleOverride(selectedId);
    setDraft(reset);
    setDirty(false);
    setExpandedRuleId(reset.topicRules[0]?.id ?? null);
    setStatusMessage({
      kind: 'ok',
      text: `Restored ${reset.name} to bundled file defaults.`,
    });
    onRulesSaved(selectedId);
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validated = validateSubjectRulePayload(parsed, selectedId);
      setSelectedId(validated.id);
      setDraft(validated);
      setDirty(true);
      setExpandedRuleId(validated.topicRules[0]?.id ?? null);
      setStatusMessage({
        kind: 'ok',
        text: `Loaded ${file.name} (${validated.topicRules.length} rules). Click Save & Re-Scan to apply.`,
      });
    } catch (err) {
      setStatusMessage({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Invalid subject rule JSON file.',
      });
    }
  };

  const tierMeta = TIER_META[draft.tier];
  const isOverridden = hasCustomSubjectOverride(selectedId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/50"
      style={{
        paddingTop: 'max(0.5rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))',
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Subject Detection Rules Editor"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1040px] h-[min(88dvh,780px)] flex flex-col overflow-hidden metro-surface shadow-2xl"
      >
        {/* Top Modal Header */}
        <div
          className="px-4 py-2.5 border-b flex items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--bg-toolbar)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="min-w-0">
            <h2
              className="font-display text-[15px] font-bold truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              19-Subject High-Yield Detection Rules
            </h2>
            <p
              className="text-[11px] font-mono truncate"
              style={{ color: 'var(--text-muted)' }}
            >
              Editable file: src/data/subjectRules/{draft.id}.json · Changes apply live & export cleanly
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="kts-row-btn h-7 px-2 inline-flex items-center gap-1 whitespace-nowrap"
              title="Import a subject JSON rule file"
            >
              <Upload className="w-3 h-3" />
              <span className="hidden sm:inline">Import</span>
            </button>
            <button
              type="button"
              onClick={() => exportSubjectRuleJson(draft)}
              className="kts-row-btn h-7 px-2 inline-flex items-center gap-1 whitespace-nowrap"
              title={`Download ${draft.id}.json matching the editable source file`}
            >
              <Download className="w-3 h-3" />
              <span className="hidden sm:inline">Export JSON</span>
            </button>
            <button
              type="button"
              disabled={!isOverridden && !dirty}
              onClick={handleResetDefault}
              className="kts-row-btn h-7 px-2 inline-flex items-center gap-1 whitespace-nowrap disabled:opacity-40"
              title="Reset this subject back to its default file rules"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden md:inline">Reset</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="h-7 px-2.5 text-[11.5px] font-semibold rounded-[2px] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              <Save className="w-3 h-3" />
              <span>Save &amp; Re-Scan</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Rules Editor"
              className="kts-icon-btn w-7 h-7"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Subject Selector Bar */}
        <div
          className="md:hidden px-3 py-2 border-b shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <select
            aria-label="Select subject to edit"
            value={selectedId}
            onChange={(e) => selectSubject(e.target.value as SubjectId)}
            className="w-full h-8 px-2 text-xs font-semibold rounded-[2px]"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              border: '1px solid var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            {GROUPS.map((grp) => (
              <optgroup key={grp.category} label={grp.label}>
                {DEFAULT_SUBJECT_RULE_LIST.filter((s) => s.category === grp.category).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Tier {s.tier})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {/* Main 2-Pane Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Left 19-Subject Navigator */}
          <nav
            aria-label="19 NEET PG Subjects"
            className="hidden md:flex flex-col w-[228px] shrink-0 border-r overflow-y-auto scrollbar-thin py-2"
            style={{
              backgroundColor: 'var(--bg-toolbar)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {GROUPS.map((grp) => (
              <div key={grp.category} className="mb-2.5">
                <div
                  className="px-3 py-1 text-[10.5px] font-mono font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {grp.label}
                </div>
                {DEFAULT_SUBJECT_RULE_LIST.filter((s) => s.category === grp.category).map((s) => {
                  const active = s.id === selectedId;
                  const customized = hasCustomSubjectOverride(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => selectSubject(s.id)}
                      className="w-full px-3 py-1.5 text-left flex items-center justify-between gap-2 text-[12px] transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                        color: active ? 'var(--accent)' : 'var(--text-primary)',
                        fontWeight: active ? 600 : 500,
                      }}
                    >
                      <span className="truncate">{s.name}</span>
                      <span
                        className="text-[10px] font-mono tabular-nums shrink-0"
                        style={{ color: customized ? 'var(--accent)' : 'var(--text-muted)' }}
                      >
                        {customized ? 'Edited' : `T${s.tier}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Right Editor Content */}
          <div className="flex-1 min-w-0 overflow-y-auto scrollbar-thin p-4 space-y-5">
            {statusMessage && (
              <div
                className="px-3 py-2 text-[11.5px] border flex items-center gap-2"
                style={{
                  backgroundColor:
                    statusMessage.kind === 'ok'
                      ? 'rgba(4, 120, 87, 0.08)'
                      : 'rgba(185, 28, 28, 0.08)',
                  borderColor:
                    statusMessage.kind === 'ok' ? 'var(--hy-emerald)' : 'var(--hy-crimson)',
                  color: statusMessage.kind === 'ok' ? 'var(--hy-emerald)' : 'var(--hy-crimson)',
                }}
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{statusMessage.text}</span>
              </div>
            )}

            {/* Subject Identity & Tier Metadata */}
            <div
              className="pb-3 border-b space-y-1"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3
                  className="font-display text-base font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {draft.name}
                </h3>
                <div
                  className="text-[11px] font-mono tabular-nums flex items-center gap-1.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span className="font-semibold" style={{ color: tierMeta.accent }}>
                    {tierMeta.label}
                  </span>
                  <span>·</span>
                  <span>{draft.examQuestionsTarget} exam Qs</span>
                  <span>·</span>
                  <span>Primary: {draft.primaryMode}</span>
                </div>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                {draft.logicSummary}
              </p>
            </div>

            {/* Section 1: Classification Signatures */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4
                  className="text-xs font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  1. Auto-Classification Signatures ({draft.signatures.length})
                </h4>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Scanned across filename, cover, TOC &amp; first 5 pages
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newSignature}
                  onChange={(e) => setNewSignature(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddSignature();
                    }
                  }}
                  placeholder="Add keyword(s) separated by commas (e.g., brachial plexus, nerve palsy)…"
                  className="flex-1 h-8 px-2.5 text-xs rounded-[2px] outline-none"
                  style={{
                    backgroundColor: 'var(--bg-toolbar)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddSignature}
                  className="kts-row-btn h-8 px-3 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {draft.signatures.map((sig) => (
                  <button
                    key={sig}
                    type="button"
                    onClick={() => handleRemoveSignature(sig)}
                    title="Click to remove signature"
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono border hover:border-red-500/60 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-toolbar)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span>{sig}</span>
                    <X className="w-2.5 h-2.5 opacity-60" />
                  </button>
                ))}
              </div>
            </section>

            {/* Section 2: Topic & Question Detection Rules */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4
                    className="text-xs font-semibold"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    2. Important Topic &amp; Question Detectors ({draft.topicRules.length})
                  </h4>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Add subject-specific keywords, phrases, or regex patterns to highlight on pages and convert into cards.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddRule}
                  className="kts-row-btn h-7 px-2.5 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>New Rule</span>
                </button>
              </div>

              <div
                className="border divide-y"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {draft.topicRules.map((rule) => {
                  const expanded = expandedRuleId === rule.id;
                  const tested = testResults[rule.id];

                  return (
                    <div
                      key={rule.id}
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedRuleId(expanded ? null : rule.id)}
                        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {expanded ? (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span
                            className="text-xs font-semibold truncate"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {rule.name}
                          </span>
                        </div>
                        <div
                          className="text-[10.5px] font-mono tabular-nums flex items-center gap-1.5 shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <span>{rule.category}</span>
                          <span>·</span>
                          <span>{rule.priority}</span>
                          <span>·</span>
                          <span>{rule.keywords.length} kw</span>
                        </div>
                      </button>

                      {expanded && (
                        <div
                          className="px-3 pb-3 pt-2 border-t space-y-2.5"
                          style={{
                            backgroundColor: 'var(--bg-toolbar)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <label className="space-y-1">
                              <span className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                                Rule Name
                              </span>
                              <input
                                type="text"
                                value={rule.name}
                                onChange={(e) =>
                                  handleUpdateRule(rule.id, { name: e.target.value })
                                }
                                className="w-full h-7 px-2 text-xs rounded-[2px] outline-none"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  border: '1px solid var(--border-strong)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                            </label>

                            <label className="space-y-1">
                              <span className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                                Category Bucket
                              </span>
                              <input
                                type="text"
                                value={rule.category}
                                onChange={(e) =>
                                  handleUpdateRule(rule.id, { category: e.target.value })
                                }
                                className="w-full h-7 px-2 text-xs rounded-[2px] outline-none"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  border: '1px solid var(--border-strong)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                            </label>

                            <label className="space-y-1">
                              <span className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                                Priority Level
                              </span>
                              <select
                                value={rule.priority}
                                onChange={(e) =>
                                  handleUpdateRule(rule.id, {
                                    priority: e.target.value as TopicPriority,
                                  })
                                }
                                className="w-full h-7 px-2 text-xs rounded-[2px] outline-none"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  border: '1px solid var(--border-strong)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                <option value="must-know">Must-Know (Crimson)</option>
                                <option value="high-yield">High-Yield (Amber)</option>
                                <option value="spotter">Spotter / Visual (Emerald)</option>
                              </select>
                            </label>
                          </div>

                          <label className="block space-y-1">
                            <span className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                              Keywords &amp; Phrases (comma-separated — add your own PYQ terms here)
                            </span>
                            <textarea
                              rows={3}
                              value={rule.keywords.join(', ')}
                              onChange={(e) =>
                                handleUpdateRule(rule.id, {
                                  keywords: e.target.value
                                    .split(',')
                                    .map((k) => k.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="w-full p-2 text-xs font-mono rounded-[2px] outline-none resize-y"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                border: '1px solid var(--border-strong)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </label>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <label className="block space-y-1">
                              <span className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                                Optional Regex Patterns (one per line)
                              </span>
                              <textarea
                                rows={2}
                                value={(rule.patterns ?? []).join('\n')}
                                onChange={(e) =>
                                  handleUpdateRule(rule.id, {
                                    patterns: e.target.value
                                      .split('\n')
                                      .map((p) => p.trim())
                                      .filter(Boolean),
                                  })
                                }
                                placeholder="\bDOC\b"
                                className="w-full p-2 text-xs font-mono rounded-[2px] outline-none resize-y"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  border: '1px solid var(--border-strong)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                            </label>

                            <label className="block space-y-1">
                              <span className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                                Offline Flashcard Prompt Template (use {'{{term}}'})
                              </span>
                              <textarea
                                rows={2}
                                value={rule.cardTemplate}
                                onChange={(e) =>
                                  handleUpdateRule(rule.id, { cardTemplate: e.target.value })
                                }
                                className="w-full p-2 text-xs rounded-[2px] outline-none resize-y"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  border: '1px solid var(--border-strong)',
                                  color: 'var(--text-primary)',
                                }}
                              />
                            </label>
                          </div>

                          <label className="block space-y-1">
                            <span className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                              NEET PG Exam Angle / Question Hint
                            </span>
                            <input
                              type="text"
                              value={rule.questionAngle}
                              onChange={(e) =>
                                handleUpdateRule(rule.id, { questionAngle: e.target.value })
                              }
                              className="w-full h-7 px-2 text-xs rounded-[2px] outline-none"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                border: '1px solid var(--border-strong)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </label>

                          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                            <div className="flex items-center gap-3">
                              <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={rule.autoTapeHint !== false}
                                  onChange={(e) =>
                                    handleUpdateRule(rule.id, { autoTapeHint: e.target.checked })
                                  }
                                />
                                <span style={{ color: 'var(--text-secondary)' }}>
                                  Suggest for Tape Mode occlusion
                                </span>
                              </label>

                              <button
                                type="button"
                                onClick={() => handleTestRule(rule)}
                                className="kts-row-btn inline-flex items-center gap-1"
                              >
                                <FlaskConical className="w-3 h-3" />
                                <span>Test on Page {currentPageNumber}</span>
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleDeleteRule(rule.id)}
                              className="kts-row-btn inline-flex items-center gap-1"
                              style={{ color: 'var(--hy-crimson)' }}
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>

                          {tested && (
                            <div
                              className="p-2 text-[11px] font-mono border space-y-0.5"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                                Live test on page {currentPageNumber}: {tested.length} match
                                {tested.length === 1 ? '' : 'es'}
                              </div>
                              {tested.length === 0 ? (
                                <div style={{ color: 'var(--text-muted)' }}>
                                  No matches on this page. Navigate to a relevant page or add keywords above.
                                </div>
                              ) : (
                                tested.map((m, idx) => (
                                  <div key={idx} className="truncate">
                                    · {m}
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Section 3: AI Study Directive & Drill Focus Areas */}
            <section className="space-y-2">
              <h4 className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                3. Subject Study Engine Directive (Optional AI Drills)
              </h4>
              <textarea
                rows={3}
                value={draft.aiDirective}
                onChange={(e) =>
                  updateDraft((prev) => ({ ...prev, aiDirective: e.target.value }))
                }
                className="w-full p-2.5 text-xs rounded-[2px] outline-none resize-y"
                style={{
                  backgroundColor: 'var(--bg-toolbar)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              />
              <label className="block space-y-1">
                <span className="text-[10.5px] font-medium" style={{ color: 'var(--text-muted)' }}>
                  Comparison Table Columns (comma-separated, 3 columns recommended)
                </span>
                <input
                  type="text"
                  value={draft.tableColumns.join(', ')}
                  onChange={(e) =>
                    updateDraft((prev) => ({
                      ...prev,
                      tableColumns: e.target.value
                        .split(',')
                        .map((c) => c.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="w-full h-8 px-2.5 text-xs rounded-[2px] outline-none"
                  style={{
                    backgroundColor: 'var(--bg-toolbar)',
                    border: '1px solid var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
