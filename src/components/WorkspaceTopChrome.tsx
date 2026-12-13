import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Bookmark,
  Eraser,
  Eye,
  EyeOff,
  Hand,
  Highlighter,
  LayoutGrid,
  Link2,
  Magnet,
  Minus,
  PanelRightClose,
  PanelRightOpen,
  PenTool,
  Pin,
  Plus,
  Radar,
  Settings,
  SquareDashed,
  StickyNote as StickyNoteIcon,
  SunDim,
  Undo2,
  X,
} from 'lucide-react';
import type {
  CanvasTool,
  FitMode,
  RightPanelTab,
  TapeColor,
  WorkbookDocumentMeta,
} from '../types/workbook';
import { getDisplayPageLabel, resolvePageInputToPdfPage } from '../lib/pdfEngine';
import { TAPE_PALETTE } from './OcclusionOverlay';
import { HIGHLIGHTER_COLORS, PEN_COLORS } from './PageAnnotationOverlay';

interface WorkspaceTopChromeProps {
  documents: WorkbookDocumentMeta[];
  openTabHashes: string[];
  activeDocHash: string;
  libraryOpen: boolean;
  settingsOpen: boolean;
  onToggleLibrary: () => void;
  onToggleSettings: () => void;
  onSelectTab: (hash: string) => void;
  onCloseTab: (hash: string) => void;
  onImportPdf: (file: File) => void;

  // Canvas navigation & view state
  pageNumber: number;
  pageCount: number;
  tocPageOffset: number;
  pageLabels?: string[];
  zoom: number;
  fitMode: FitMode;
  onToggleFitMode: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onJumpToPage: (page: number, recordHistory?: boolean) => void;
  canGoBack: boolean;
  canGoForward: boolean;
  backTargetPage?: number;
  forwardTargetPage?: number;
  onGoBack: () => void;
  onGoForward: () => void;
  filmstripOpen: boolean;
  onToggleFilmstrip: () => void;

  // View & Study mode toggles
  highYieldDimmer: boolean;
  onToggleHighYield: () => void;
  showTopicHighlights: boolean;
  onToggleTopicHighlights: () => void;
  pageTopicHitCount: number;
  snapPages: boolean;
  onToggleSnapPages: () => void;
  isCurrentBookmarked: boolean;
  onToggleBookmark: () => void;

  // Interaction tools (Scroll/Pan · Occlusion Tape · Full-Page Annotate)
  canvasTool: CanvasTool;
  onSelectCanvasTool: (tool: CanvasTool) => void;
  defaultTapeColor: TapeColor;
  onChangeDefaultTapeColor: (color: TapeColor) => void;
  penColor: string;
  onChangePenColor: (hex: string) => void;
  highlighterColor: string;
  onChangeHighlighterColor: (hex: string) => void;
  canUndoStroke: boolean;
  onUndoStroke: () => void;
  onAddQuickNote: () => void;
  onAddQuickMnemonic: (trigger: string, expansion: string) => void;

  // Right companion panel controls
  rightPanelOpen: boolean;
  rightPanelTab: RightPanelTab;
  onSelectRightTab: (tab: RightPanelTab) => void;
  onToggleRightPanel: () => void;
  syncPanelToPage: boolean;
  onToggleSyncPanel: () => void;
  revealAllTapes: boolean;
  onToggleRevealAllTapes: () => void;
  hasAnyMasksOnPage: boolean;
  markedCount: number;
  dueCount: number;
  subjectShortName?: string;
}

export const WorkspaceTopChrome: React.FC<WorkspaceTopChromeProps> = ({
  documents,
  openTabHashes,
  activeDocHash,
  libraryOpen,
  settingsOpen,
  onToggleLibrary,
  onToggleSettings,
  onSelectTab,
  onCloseTab,
  onImportPdf,
  pageNumber,
  pageCount,
  tocPageOffset,
  pageLabels,
  zoom,
  fitMode,
  onToggleFitMode,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onJumpToPage,
  canGoBack,
  canGoForward,
  backTargetPage,
  forwardTargetPage,
  onGoBack,
  onGoForward,
  filmstripOpen,
  onToggleFilmstrip,
  highYieldDimmer,
  onToggleHighYield,
  showTopicHighlights,
  onToggleTopicHighlights,
  pageTopicHitCount,
  snapPages,
  onToggleSnapPages,
  isCurrentBookmarked,
  onToggleBookmark,
  canvasTool,
  onSelectCanvasTool,
  defaultTapeColor,
  onChangeDefaultTapeColor,
  penColor,
  onChangePenColor,
  highlighterColor,
  onChangeHighlighterColor,
  canUndoStroke,
  onUndoStroke,
  onAddQuickNote,
  onAddQuickMnemonic,
  rightPanelOpen,
  rightPanelTab,
  onSelectRightTab,
  onToggleRightPanel,
  syncPanelToPage,
  onToggleSyncPanel,
  revealAllTapes,
  onToggleRevealAllTapes,
  hasAnyMasksOnPage,
  markedCount,
  dueCount,
  subjectShortName,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const displayPageLabel = getDisplayPageLabel(pageNumber, tocPageOffset, pageLabels);
  const displayTotalLabel = getDisplayPageLabel(pageCount, tocPageOffset, pageLabels);
  const [pageDraft, setPageDraft] = useState(displayPageLabel);
  const [isEditingPage, setIsEditingPage] = useState(false);
  const [mnemonicOpen, setMnemonicOpen] = useState(false);
  const [mnemonicTrigger, setMnemonicTrigger] = useState('');
  const [mnemonicExpansion, setMnemonicExpansion] = useState('');

  useEffect(() => {
    if (!isEditingPage) {
      setPageDraft(displayPageLabel);
    }
  }, [displayPageLabel, isEditingPage]);

  const openTabs = openTabHashes
    .map((hash) => documents.find((d) => d.hash === hash))
    .filter((d): d is WorkbookDocumentMeta => Boolean(d));

  const isAnnotateActive =
    canvasTool === 'pen' || canvasTool === 'highlighter' || canvasTool === 'eraser';

  useEffect(() => {
    if (!isAnnotateActive) {
      setMnemonicOpen(false);
    }
  }, [isAnnotateActive]);

  const commitPageDraft = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const resolvedPdf = resolvePageInputToPdfPage(
      pageDraft,
      pageCount,
      tocPageOffset,
      pageLabels,
    );
    if (resolvedPdf !== null) {
      onJumpToPage(resolvedPdf, true);
    }
    setIsEditingPage(false);
    setPageDraft(displayPageLabel);
  };

  const handleSubmitMnemonic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mnemonicTrigger.trim() || !mnemonicExpansion.trim()) return;
    onAddQuickMnemonic(mnemonicTrigger.trim(), mnemonicExpansion.trim());
    setMnemonicTrigger('');
    setMnemonicExpansion('');
    setMnemonicOpen(false);
  };

  return (
    <header
      className="shrink-0 w-full select-none z-40"
      style={{
        backgroundColor: 'var(--bg-chrome)',
        paddingTop: 'env(safe-area-inset-top, 0px)',
      }}
    >
      {/* Hidden quick-import input for the "+" tab button */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportPdf(file);
          e.target.value = '';
        }}
      />

      {/* ================================================================= */}
      {/* ROW 1: NATIVE DOCUMENT TAB BAR (Library · Open PDF Tabs · Settings) */}
      {/* ================================================================= */}
      <div
        className="h-[38px] w-full flex items-stretch border-b"
        style={{
          backgroundColor: 'var(--bg-chrome)',
          borderColor: 'var(--border-hairline)',
          paddingLeft: 'env(safe-area-inset-left, 0px)',
          paddingRight: 'env(safe-area-inset-right, 0px)',
        }}
      >
        {/* 19-Subject Shelf & Library Trigger */}
        <button
          type="button"
          onClick={onToggleLibrary}
          aria-pressed={libraryOpen}
          className="px-2.5 sm:px-3.5 h-full flex items-center gap-1.5 text-[12px] font-semibold border-r transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: libraryOpen ? 'var(--bg-surface)' : 'transparent',
            color: libraryOpen ? 'var(--accent)' : 'var(--text-primary)',
          }}
          title="Open 19-Subject Shelf & PDF Library"
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden xs:inline sm:inline">Library</span>
        </button>

        {/* Multi-PDF Document Tabs (horizontally swipeable, zero scrollbar clutter) */}
        <div className="flex-1 min-w-0 flex items-stretch overflow-x-auto no-scrollbar">
          {openTabs.map((doc) => {
            const isActive = doc.hash === activeDocHash;
            const canClose = openTabs.length > 1;
            const displayTitle = doc.fileName
              ? doc.fileName.replace(/\.pdf$/i, '')
              : doc.title;

            return (
              <div
                key={doc.hash}
                className="relative flex items-stretch border-r shrink-0 max-w-[190px] sm:max-w-[230px]"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: isActive ? 'var(--bg-surface)' : 'transparent',
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectTab(doc.hash)}
                  title={`${doc.title} (${doc.pageCount} pages)`}
                  className="pl-3 pr-2 h-full flex items-center gap-1.5 text-[12px] transition-colors cursor-pointer min-w-0"
                  style={{
                    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: isActive ? 600 : 500,
                  }}
                >
                  <span className="truncate max-w-[120px] sm:max-w-[155px]">
                    {displayTitle}
                  </span>
                  {isActive && subjectShortName && (
                    <span
                      className="hidden lg:inline font-mono text-[10px] shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      · {subjectShortName}
                    </span>
                  )}
                </button>
                {canClose && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(doc.hash);
                    }}
                    aria-label={`Close ${displayTitle}`}
                    className="pr-2 pl-0.5 flex items-center justify-center opacity-55 hover:opacity-100 cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px]"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </div>
            );
          })}

          {/* Import New PDF Tab (+) */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import a PDF workbook into a new tab"
            aria-label="Import new PDF workbook"
            className="w-9 h-full flex items-center justify-center border-r hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Settings Trigger */}
        <button
          type="button"
          onClick={onToggleSettings}
          aria-pressed={settingsOpen}
          className="px-2.5 sm:px-3.5 h-full flex items-center gap-1.5 text-[12px] font-semibold border-l transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            borderColor: 'var(--border-hairline)',
            backgroundColor: settingsOpen ? 'var(--bg-surface)' : 'transparent',
            color: settingsOpen ? 'var(--accent)' : 'var(--text-primary)',
          }}
          title="Themes, Reading Settings, JSON Backup & Anki Export"
        >
          <Settings className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Settings</span>
        </button>
      </div>

      {/* ================================================================= */}
      {/* ROW 2: FUNCTION-ACCURATE STUDY TOOLBAR + COMPANION PANEL BAR      */}
      {/* 100% Fit Rule: zero clipped buttons at any screen width           */}
      {/* ================================================================= */}
      <div
        className="h-[42px] w-full flex items-stretch border-b"
        style={{
          backgroundColor: 'var(--bg-toolbar)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {/* Left/Center PDF Study Toolbar */}
        <div className="flex-1 min-w-0 px-2 flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
          {/* GROUP 1 & 2: Navigation · Visual Filmstrip · Zoom & 100% Fit */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Jump History Back / Forward (only occupies space when history exists) */}
            {(canGoBack || canGoForward) && (
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={!canGoBack}
                  onClick={onGoBack}
                  title={backTargetPage ? `Jump back to p.${backTargetPage} ([)` : 'No back history'}
                  aria-label="Back to previous page"
                  className="kts-icon-btn w-[26px]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canGoForward}
                  onClick={onGoForward}
                  title={forwardTargetPage ? `Jump forward to p.${forwardTargetPage} (])` : 'No forward history'}
                  aria-label="Forward in jump history"
                  className="kts-icon-btn w-[26px]"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Direct TOC-Accurate Page Jump [ 4 ] / 361 */}
            <form onSubmit={commitPageDraft} className="flex items-center gap-1 shrink-0">
              <input
                type="text"
                aria-label="Jump to page number"
                title={
                  tocPageOffset !== 0
                    ? `TOC Page ${displayPageLabel} (PDF sheet ${pageNumber}/${pageCount}) — type book page or #PDF page`
                    : 'Type a page number and press Enter'
                }
                value={pageDraft}
                onFocus={(e) => {
                  setIsEditingPage(true);
                  e.target.select();
                }}
                onChange={(e) => setPageDraft(e.target.value)}
                onBlur={() => commitPageDraft()}
                className="w-10 sm:w-11 h-[28px] px-1 text-center text-[11.5px] font-mono font-semibold rounded-[2px] outline-none select-text"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: `1px solid ${isEditingPage ? 'var(--accent)' : 'var(--border-strong)'}`,
                  color: 'var(--text-primary)',
                }}
              />
              <span
                className="text-[11px] font-mono tabular-nums"
                style={{ color: 'var(--text-muted)' }}
                title={tocPageOffset !== 0 ? `PDF total: ${pageCount} sheets` : undefined}
              >
                /{displayTotalLabel}
              </span>
            </form>

            {/* Visual Page Filmstrip Toggle */}
            <button
              type="button"
              onClick={onToggleFilmstrip}
              aria-pressed={filmstripOpen}
              title="Visual Page Filmstrip & Scrubber (G)"
              className={`kts-icon-btn px-1.5 gap-1 text-[11px] font-semibold whitespace-nowrap ${
                filmstripOpen ? 'kts-icon-btn-active' : ''
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden 2xl:inline">Pages</span>
            </button>

            <div className="h-4 w-px shrink-0 mx-0.5" style={{ backgroundColor: 'var(--border-hairline)' }} />

            {/* Zoom & Fit Mode Controls */}
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={onZoomOut}
                aria-label="Zoom out"
                title="Zoom out"
                className="kts-icon-btn w-[26px]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onZoomReset}
                title={
                  fitMode === 'width'
                    ? 'Reset to 100% Fit-to-Width'
                    : 'Reset to 100% full-page fit'
                }
                className="h-[28px] px-1.5 text-[11px] font-mono font-semibold tabular-nums rounded-[2px] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
                style={{
                  color: zoom === 1 ? 'var(--text-primary)' : 'var(--accent)',
                }}
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={onZoomIn}
                aria-label="Zoom in"
                title="Zoom in"
                className="kts-icon-btn w-[26px]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleFitMode}
                aria-pressed={fitMode === 'width'}
                title={
                  fitMode === 'width'
                    ? 'Fit to Width active — click for Fit Full Page (W)'
                    : 'Fit Full Page active — click for Fit to Width (W)'
                }
                className={`kts-icon-btn px-1.5 ml-0.5 gap-1 text-[11px] font-semibold whitespace-nowrap ${
                  fitMode === 'width' ? 'kts-icon-btn-active' : ''
                }`}
                style={{
                  borderColor: fitMode === 'width' ? 'var(--accent)' : 'var(--border-strong)',
                }}
              >
                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">{fitMode === 'width' ? 'Fit W' : 'Fit P'}</span>
              </button>
            </div>

            <div className="h-4 w-px shrink-0 mx-0.5" style={{ backgroundColor: 'var(--border-hairline)' }} />

            {/* GROUP 3: Reading Modes (High-Yield Dimmer · Scroll Snap · Bookmark) */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleHighYield}
                aria-pressed={highYieldDimmer}
                title="High-Yield Dimmer — dim non-highlighted text (H)"
                className={`kts-icon-btn px-1.5 gap-1 text-[11px] font-semibold whitespace-nowrap ${
                  highYieldDimmer ? 'kts-icon-btn-active' : ''
                }`}
                style={{
                  borderColor: highYieldDimmer ? 'var(--accent)' : 'var(--border-strong)',
                }}
              >
                <SunDim className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Dim</span>
              </button>

              <button
                type="button"
                onClick={onToggleTopicHighlights}
                aria-pressed={showTopicHighlights}
                title={`Subject High-Yield Highlights: ${showTopicHighlights ? 'On' : 'Off'}`}
                className={`kts-icon-btn px-1.5 gap-1 text-[11px] font-semibold whitespace-nowrap ${
                  showTopicHighlights ? 'kts-icon-btn-active' : ''
                }`}
                style={{
                  borderColor: showTopicHighlights ? 'var(--accent)' : 'var(--border-strong)',
                }}
              >
                <Radar className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden 2xl:inline">Topics</span>
              </button>

              <button
                type="button"
                onClick={onToggleSnapPages}
                aria-pressed={snapPages}
                title={`Snap Pages on Scroll: ${snapPages ? 'On' : 'Off'} (V)`}
                className={`kts-icon-btn px-1.5 gap-1 text-[11px] font-semibold whitespace-nowrap ${
                  snapPages ? 'kts-icon-btn-active' : ''
                }`}
                style={{
                  borderColor: snapPages ? 'var(--accent)' : 'var(--border-strong)',
                }}
              >
                <Magnet className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden xl:inline">Snap</span>
              </button>

              <button
                type="button"
                onClick={onToggleBookmark}
                aria-pressed={isCurrentBookmarked}
                title={isCurrentBookmarked ? 'Remove bookmark from this page (B)' : 'Bookmark current page (B)'}
                className="kts-icon-btn"
                style={{
                  borderColor: isCurrentBookmarked ? 'var(--hy-amber)' : 'var(--border-strong)',
                  backgroundColor: isCurrentBookmarked ? 'rgba(180, 83, 9, 0.12)' : undefined,
                  color: isCurrentBookmarked ? 'var(--hy-amber)' : 'var(--text-primary)',
                }}
              >
                <Bookmark
                  className="w-3.5 h-3.5"
                  fill={isCurrentBookmarked ? 'currentColor' : 'none'}
                />
              </button>
            </div>
          </div>

          {/* GROUP 4: Mutually Exclusive Interaction Mode (Read · Occlusion Tape · Full-Page Annotate) */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Contextual Tape Color Picker (only shown when Tape tool is active) */}
            {canvasTool === 'tape' && (
              <div
                className="flex items-center gap-1 px-1.5 h-[28px] rounded-[2px] border shrink-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
                title="Occlusion tape color"
              >
                {(Object.keys(TAPE_PALETTE) as TapeColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChangeDefaultTapeColor(c)}
                    title={`Tape color: ${TAPE_PALETTE[c].label}`}
                    aria-label={TAPE_PALETTE[c].label}
                    className="w-3.5 h-3.5 rounded-[1px] cursor-pointer"
                    style={{
                      backgroundColor: TAPE_PALETTE[c].swatch,
                      outline: defaultTapeColor === c ? '2px solid var(--text-primary)' : 'none',
                      outlineOffset: '1px',
                    }}
                  />
                ))}
              </div>
            )}

            {/* Contextual Full-Page Annotate Sub-Tools (Pen · Highlighter · Eraser · Colors · Undo · +Note · +Card) */}
            {isAnnotateActive && (
              <div
                className="flex items-center gap-1 px-1 h-[28px] rounded-[2px] border shrink-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectCanvasTool('pen')}
                  aria-pressed={canvasTool === 'pen'}
                  title="Full-Page Pen"
                  className={`h-[22px] w-[24px] rounded-[1px] flex items-center justify-center cursor-pointer ${
                    canvasTool === 'pen' ? 'kts-icon-btn-active' : ''
                  }`}
                >
                  <PenTool className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectCanvasTool('highlighter')}
                  aria-pressed={canvasTool === 'highlighter'}
                  title="Full-Page Highlighter"
                  className={`h-[22px] w-[24px] rounded-[1px] flex items-center justify-center cursor-pointer ${
                    canvasTool === 'highlighter' ? 'kts-icon-btn-active' : ''
                  }`}
                >
                  <Highlighter className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectCanvasTool('eraser')}
                  aria-pressed={canvasTool === 'eraser'}
                  title="Stroke Eraser — tap or drag across strokes"
                  className={`h-[22px] w-[24px] rounded-[1px] flex items-center justify-center cursor-pointer ${
                    canvasTool === 'eraser' ? 'kts-icon-btn-active' : ''
                  }`}
                >
                  <Eraser className="w-3 h-3" />
                </button>

                {/* Color Swatches for active Pen or Highlighter */}
                {(canvasTool === 'pen' || canvasTool === 'highlighter') && (
                  <>
                    <div className="h-3.5 w-px" style={{ backgroundColor: 'var(--border-hairline)' }} />
                    <div className="flex items-center gap-1 px-0.5">
                      {(canvasTool === 'pen' ? PEN_COLORS : HIGHLIGHTER_COLORS).map((c) => {
                        const isSelected =
                          canvasTool === 'pen'
                            ? penColor === c.hex
                            : highlighterColor === c.hex;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              canvasTool === 'pen'
                                ? onChangePenColor(c.hex)
                                : onChangeHighlighterColor(c.hex)
                            }
                            title={c.label}
                            aria-label={c.label}
                            className="w-3 h-3 rounded-[1px] cursor-pointer"
                            style={{
                              backgroundColor: c.hex,
                              outline: isSelected ? '2px solid var(--text-primary)' : 'none',
                              outlineOffset: '1px',
                            }}
                          />
                        );
                      })}
                    </div>
                  </>
                )}

                <div className="h-3.5 w-px" style={{ backgroundColor: 'var(--border-hairline)' }} />

                <button
                  type="button"
                  disabled={!canUndoStroke}
                  onClick={onUndoStroke}
                  title="Undo last stroke on page"
                  aria-label="Undo last stroke"
                  className="h-[22px] w-[22px] rounded-[1px] flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Undo2 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={onAddQuickNote}
                  title="Add draggable sticky note onto page"
                  className="h-[22px] px-1.5 rounded-[1px] flex items-center gap-0.5 text-[10.5px] font-semibold hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <StickyNoteIcon className="w-3 h-3" />
                  <span className="hidden xl:inline">Note</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMnemonicOpen((v) => !v)}
                  aria-pressed={mnemonicOpen}
                  title="Pin a mnemonic card onto page"
                  className={`h-[22px] px-1.5 rounded-[1px] flex items-center gap-0.5 text-[10.5px] font-semibold hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap ${
                    mnemonicOpen ? 'kts-icon-btn-active' : ''
                  }`}
                  style={{ color: mnemonicOpen ? 'var(--accent)' : 'var(--text-primary)' }}
                >
                  <Pin className="w-3 h-3" />
                  <span className="hidden 2xl:inline">Card</span>
                </button>
              </div>
            )}

            {/* Primary 3-Mode Interaction Switcher: Read/Scroll · Occlusion Tape · Full-Page Annotate */}
            <div
              className="flex items-center rounded-[2px] border overflow-hidden shrink-0"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <button
                type="button"
                onClick={() => onSelectCanvasTool('pan')}
                aria-pressed={canvasTool === 'pan'}
                title="Read & Scroll Mode (Esc)"
                className="h-[28px] px-2 flex items-center gap-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                style={{
                  backgroundColor: canvasTool === 'pan' ? 'var(--accent-soft)' : 'transparent',
                  color: canvasTool === 'pan' ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <Hand className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden 2xl:inline">Read</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectCanvasTool(canvasTool === 'tape' ? 'pan' : 'tape')}
                aria-pressed={canvasTool === 'tape'}
                title="Occlusion Tape — tap words or drag over text/diagrams to mask (T)"
                className="h-[28px] px-2 border-l flex items-center gap-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: canvasTool === 'tape' ? 'var(--accent-soft)' : 'transparent',
                  color: canvasTool === 'tape' ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <SquareDashed className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Tape</span>
              </button>

              <button
                type="button"
                onClick={() => onSelectCanvasTool(isAnnotateActive ? 'pan' : 'pen')}
                aria-pressed={isAnnotateActive}
                title="Full-Page Annotate — pen, highlighter, eraser & sticky notes across the entire page (M)"
                className="h-[28px] px-2 border-l flex items-center gap-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                style={{
                  borderColor: 'var(--border-hairline)',
                  backgroundColor: isAnnotateActive ? 'var(--accent-soft)' : 'transparent',
                  color: isAnnotateActive ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <PenTool className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Annotate</span>
              </button>
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* GROUP 5: RIGHT COMPANION PANEL BAR (Always Accessible on ALL sizes) */}
        {/* ================================================================= */}
        <div
          className={`shrink-0 h-full px-2 flex items-center justify-between gap-1.5 border-l ${
            rightPanelOpen ? 'w-auto md:w-[300px] lg:w-[320px] xl:w-[340px]' : 'w-auto'
          }`}
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {rightPanelOpen ? (
            <>
              {/* Panel Tabs: Topics · Study · Chapters · Saved */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectRightTab('topics')}
                  aria-pressed={rightPanelTab === 'topics'}
                  title="Per-Subject High-Yield Topics & Rules Radar"
                  className="h-[28px] px-2 rounded-[2px] text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor:
                      rightPanelTab === 'topics' ? 'var(--accent)' : 'var(--bg-surface)',
                    color: rightPanelTab === 'topics' ? 'var(--accent-ink)' : 'var(--text-primary)',
                    border: `1px solid ${
                      rightPanelTab === 'topics' ? 'var(--accent)' : 'var(--border-strong)'
                    }`,
                  }}
                >
                  <span>Topics</span>
                  {pageTopicHitCount > 0 && (
                    <span className="font-mono text-[10px] tabular-nums opacity-90">
                      {pageTopicHitCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSelectRightTab('study')}
                  aria-pressed={rightPanelTab === 'study'}
                  title="Subject Study Engine: Flashcards, Clinical MCQs & Tables (Q)"
                  className="h-[28px] px-2 rounded-[2px] text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor:
                      rightPanelTab === 'study' ? 'var(--accent)' : 'var(--bg-surface)',
                    color: rightPanelTab === 'study' ? 'var(--accent-ink)' : 'var(--text-primary)',
                    border: `1px solid ${
                      rightPanelTab === 'study' ? 'var(--accent)' : 'var(--border-strong)'
                    }`,
                  }}
                >
                  <span>Study</span>
                  {dueCount > 0 && (
                    <span className="font-mono text-[10px] tabular-nums opacity-90">{dueCount}</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onSelectRightTab('chapters')}
                  aria-pressed={rightPanelTab === 'chapters'}
                  title="Chapters & Video Timestamps Outline"
                  className="h-[28px] px-1.5 rounded-[2px] text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor:
                      rightPanelTab === 'chapters' ? 'var(--accent)' : 'var(--bg-surface)',
                    color:
                      rightPanelTab === 'chapters' ? 'var(--accent-ink)' : 'var(--text-primary)',
                    border: `1px solid ${
                      rightPanelTab === 'chapters' ? 'var(--accent)' : 'var(--border-strong)'
                    }`,
                  }}
                >
                  TOC
                </button>

                <button
                  type="button"
                  onClick={() => onSelectRightTab('bookmarks')}
                  aria-pressed={rightPanelTab === 'bookmarks'}
                  title="Saved Bookmarks, Masked Pages & Notes"
                  className="h-[28px] px-1.5 rounded-[2px] text-[11px] font-semibold flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor:
                      rightPanelTab === 'bookmarks' ? 'var(--accent)' : 'var(--bg-surface)',
                    color:
                      rightPanelTab === 'bookmarks' ? 'var(--accent-ink)' : 'var(--text-primary)',
                    border: `1px solid ${
                      rightPanelTab === 'bookmarks' ? 'var(--accent)' : 'var(--border-strong)'
                    }`,
                  }}
                >
                  <Bookmark className="w-3 h-3 shrink-0" />
                  {markedCount > 0 && (
                    <span className="font-mono text-[10px] tabular-nums">{markedCount}</span>
                  )}
                </button>
              </div>

              {/* Panel Utilities: Sync · Reveal Tapes · Close Sidebar */}
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={onToggleSyncPanel}
                  aria-pressed={syncPanelToPage}
                  title={
                    syncPanelToPage
                      ? 'Auto-sync panel highlight to current page: On'
                      : 'Auto-sync panel highlight to current page: Off'
                  }
                  className={`kts-icon-btn w-[26px] hidden md:inline-flex ${
                    syncPanelToPage ? 'kts-icon-btn-active' : ''
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                </button>

                {hasAnyMasksOnPage && (
                  <button
                    type="button"
                    onClick={onToggleRevealAllTapes}
                    aria-pressed={revealAllTapes}
                    title={
                      revealAllTapes
                        ? 'Hide occlusion tapes on page (Space)'
                        : 'Reveal all occlusion tapes on page (Space)'
                    }
                    className={`kts-icon-btn w-[26px] hidden md:inline-flex ${
                      revealAllTapes ? 'kts-icon-btn-active' : ''
                    }`}
                  >
                    {revealAllTapes ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleRightPanel}
                  title="Hide Study Companion panel"
                  aria-label="Hide right study panel"
                  className="kts-icon-btn w-[26px]"
                >
                  <PanelRightClose className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={onToggleRightPanel}
              title="Open Study, Chapters & Saved panel"
              className="h-[28px] px-2 rounded-[2px] text-[11.5px] font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-ink)',
              }}
            >
              <PanelRightOpen className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Study</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Popover Mnemonic Pin Composer (anchored neatly below toolbar, zero page obstruction) */}
      {isAnnotateActive && mnemonicOpen && (
        <div
          className="absolute right-4 top-[84px] z-50 w-[264px] metro-glass p-3 shadow-lg"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <form onSubmit={handleSubmitMnemonic} className="space-y-2">
            <div className="flex items-center justify-between">
              <span
                className="text-[11px] font-mono font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Pin Mnemonic · p.{displayPageLabel}
              </span>
              <button
                type="button"
                onClick={() => setMnemonicOpen(false)}
                className="p-0.5 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              value={mnemonicTrigger}
              onChange={(e) => setMnemonicTrigger(e.target.value)}
              placeholder="Mnemonic trigger..."
              className="w-full px-2 py-1.5 text-xs outline-none select-text"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            />
            <textarea
              rows={2}
              value={mnemonicExpansion}
              onChange={(e) => setMnemonicExpansion(e.target.value)}
              placeholder="Expansion / clinical pearl..."
              className="w-full px-2 py-1.5 text-xs outline-none resize-none select-text"
              style={{
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            />
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setMnemonicOpen(false)}
                className="px-2 py-1 text-[11px] cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1 text-[11px] font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                Pin to Page
              </button>
            </div>
          </form>
        </div>
      )}
    </header>
  );
};
