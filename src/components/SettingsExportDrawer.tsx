import React, { useRef, useState } from 'react';
import { Download, Keyboard, Moon, ScrollText, Sun, Upload, X } from 'lucide-react';
import type {
  AppSettings,
  FullStudyExportPayload,
  ThemeMode,
  WorkbookDocumentMeta,
  WorkbookStudyState,
} from '../types/workbook';
import { buildAnkiCsv, exportStudyStateJson, triggerDownload } from '../lib/studyUtils';

interface SettingsExportDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  activeDoc: WorkbookDocumentMeta | null;
  studyState: WorkbookStudyState | null;
  onRestoreStudyState: (state: WorkbookStudyState) => void;
  onOpenRulesEditor: () => void;
}

const SHORTCUTS: Array<{ keys: string; action: string }> = [
  { keys: '← / →', action: 'Prev / Next page' },
  { keys: 'Space', action: 'Reveal / Hide tapes' },
  { keys: 'T', action: 'Occlusion tape' },
  { keys: 'M', action: 'Full-page annotate' },
  { keys: 'W', action: 'Fit Width / Page' },
  { keys: 'V', action: 'Snap pages on/off' },
  { keys: 'H', action: 'High-Yield Dimmer' },
  { keys: 'B', action: 'Bookmark page' },
];

export const SettingsExportDrawer: React.FC<SettingsExportDrawerProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  activeDoc,
  studyState,
  onRestoreStudyState,
  onOpenRulesEditor,
}) => {
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!open) return null;

  const totalFlashcards = studyState
    ? Object.values(studyState.studyPacks).flatMap((p) => p.flashcards)
    : [];

  const handleExportAllAnki = () => {
    if (totalFlashcards.length === 0) {
      setStatusMsg('No flashcards available to export.');
      return;
    }
    const csv = buildAnkiCsv(totalFlashcards);
    const name = (activeDoc?.title ?? 'foliomed')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`${name}-all-anki.csv`, csv, 'text/csv;charset=utf-8');
    setStatusMsg(`Exported ${totalFlashcards.length} cards to Anki CSV.`);
  };

  const handleExportBackup = () => {
    if (!activeDoc || !studyState) return;
    exportStudyStateJson(activeDoc, studyState);
    setStatusMsg('Exported JSON study backup.');
  };

  const handleImportBackup = async (file: File | undefined) => {
    if (!file || !activeDoc) return;
    try {
      const parsed = JSON.parse(await file.text()) as FullStudyExportPayload;
      if (!parsed?.state || typeof parsed.state !== 'object') {
        throw new Error('Not a valid FolioMed JSON backup.');
      }
      onRestoreStudyState({
        ...parsed.state,
        docHash: activeDoc.hash,
        updatedAt: Date.now(),
      });
      setStatusMsg('Study state restored to IndexedDB.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Restore failed.');
    }
  };

  const themes: Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'paper', label: 'Paper', icon: ScrollText },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
  ];

  return (
    <aside
      aria-label="Settings and Portability"
      className="absolute inset-0 z-35 w-full h-full min-h-0 md:static md:z-auto md:w-[300px] lg:w-[320px] xl:w-[340px] shrink-0 md:border-l flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div
        className="flex items-center justify-between px-4 py-2.5 border-b shrink-0"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <h2 className="font-display text-sm font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
          Settings & Export
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="h-9 w-9 flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          style={{ color: 'var(--text-primary)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Responsive 100%-Fit Settings Stack */}
      <div className="flex-1 min-h-0 p-3.5 flex flex-col gap-3.5 overflow-y-auto scrollbar-thin">
        {/* Theme Selector */}
        <section className="space-y-1.5">
          <h3 className="font-display text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
            Surface Theme
          </h3>
          <div className="grid grid-cols-3 gap-1">
            {themes.map((t) => {
              const Icon = t.icon;
              const active = settings.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                  className="h-9 flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface-muted)',
                    color: active ? 'var(--accent-ink)' : 'var(--text-primary)',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`,
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Compact Workspace Toggles */}
        <section className="space-y-1.5">
          <h3 className="font-display text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
            Workspace
          </h3>
          <div className="metro-surface divide-y text-xs" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                Page Fit (W)
              </span>
              <div
                className="flex items-center border overflow-hidden shrink-0"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, fitMode: 'page' })}
                  className="h-7 px-2 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  style={{
                    backgroundColor:
                      (settings.fitMode ?? 'page') === 'page'
                        ? 'var(--accent)'
                        : 'var(--bg-surface-muted)',
                    color:
                      (settings.fitMode ?? 'page') === 'page'
                        ? 'var(--accent-ink)'
                        : 'var(--text-primary)',
                  }}
                >
                  Fit Page
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, fitMode: 'width' })}
                  className="h-7 px-2 border-l text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    backgroundColor:
                      settings.fitMode === 'width'
                        ? 'var(--accent)'
                        : 'var(--bg-surface-muted)',
                    color:
                      settings.fitMode === 'width'
                        ? 'var(--accent-ink)'
                        : 'var(--text-primary)',
                  }}
                >
                  Fit Width
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between px-3 py-2">
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                Snap Pages on Scroll (V)
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    snapPages: !settings.snapPages,
                  })
                }
                className="h-7 px-2.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: settings.snapPages
                    ? 'var(--accent)'
                    : 'var(--bg-surface-muted)',
                  color: settings.snapPages
                    ? 'var(--accent-ink)'
                    : 'var(--text-primary)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                {settings.snapPages ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between px-3 py-2">
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                Sync Panel to Page
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    syncPanelToPage: !(settings.syncPanelToPage !== false),
                  })
                }
                className="h-7 px-2.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    settings.syncPanelToPage !== false
                      ? 'var(--accent)'
                      : 'var(--bg-surface-muted)',
                  color:
                    settings.syncPanelToPage !== false
                      ? 'var(--accent-ink)'
                      : 'var(--text-primary)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                {settings.syncPanelToPage !== false ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between px-3 py-2">
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                On-Page Topic Highlights
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    showTopicHighlights: !(settings.showTopicHighlights !== false),
                  })
                }
                className="h-7 px-2.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    settings.showTopicHighlights !== false
                      ? 'var(--accent)'
                      : 'var(--bg-surface-muted)',
                  color:
                    settings.showTopicHighlights !== false
                      ? 'var(--accent-ink)'
                      : 'var(--text-primary)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                {settings.showTopicHighlights !== false ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between px-3 py-2">
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                19-Subject Detection Rules
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRulesEditor();
                }}
                className="h-7 px-2.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface-muted)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                Edit Rules
              </button>
            </div>

            <div className="flex items-center justify-between px-3 py-2">
              <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                Pin Companion Panel
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    rightPanelPinned: !(settings.rightPanelPinned !== false),
                  })
                }
                className="h-7 px-2.5 text-[11px] font-semibold cursor-pointer"
                style={{
                  backgroundColor:
                    settings.rightPanelPinned !== false
                      ? 'var(--accent)'
                      : 'var(--bg-surface-muted)',
                  color:
                    settings.rightPanelPinned !== false
                      ? 'var(--accent-ink)'
                      : 'var(--text-primary)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                {settings.rightPanelPinned !== false ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </section>

        {/* Compact Offline Backup & Anki Export */}
        <section className="space-y-1.5">
          <h3 className="font-display text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
            Offline Backup & Anki
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleExportBackup}
              className="h-9 px-2.5 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Download className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>Export JSON</span>
            </button>

            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                handleImportBackup(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="h-9 px-2.5 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
              style={{
                backgroundColor: 'var(--bg-surface-muted)',
                border: '1px solid var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <Upload className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>Restore JSON</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportAllAnki}
            className="w-full h-9 px-3 text-[11px] font-semibold flex items-center justify-between cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-ink)',
            }}
          >
            <span>Export Anki .csv ({totalFlashcards.length} cards)</span>
            <Download className="w-3.5 h-3.5" />
          </button>

          {statusMsg && (
            <p className="text-[10.5px] font-mono" style={{ color: 'var(--hy-emerald)' }}>
              {statusMsg}
            </p>
          )}
        </section>

        {/* Compact 2-Column Shortcuts Grid (Zero Scroll) */}
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
            <h3 className="font-display text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              Shortcuts & Gestures
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {SHORTCUTS.map((item) => (
              <div
                key={item.keys}
                className="flex items-center justify-between gap-1 px-2 py-1.5 text-[10.5px]"
                style={{
                  backgroundColor: 'var(--bg-surface-muted)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <span className="truncate" style={{ color: 'var(--text-secondary)' }}>
                  {item.action}
                </span>
                <kbd
                  className="font-mono text-[10px] font-semibold shrink-0"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.keys}
                </kbd>
              </div>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
};
