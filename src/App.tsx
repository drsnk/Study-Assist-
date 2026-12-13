import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  CanvasTool,
  ChapterStudyPack,
  ClinicalMCQ,
  DetectedTopicHit,
  InkStroke,
  InkTool,
  MnemonicCard,
  OcclusionMask,
  PageAnalysis,
  RightPanelTab,
  StickyNote,
  SubjectId,
  SubjectMetricsSummary,
  TapeColor,
  WorkbookDocumentMeta,
  WorkbookStudyState,
} from './types/workbook';
import {
  computeSHA256,
  createEmptyStudyState,
  deleteDocument,
  getPdfBlob,
  getStudyState,
  listAllStudyStates,
  listDocuments,
  loadAppSettings,
  loadOpenTabHashes,
  saveAppSettings,
  saveDocumentMeta,
  saveOpenTabHashes,
  savePdfBlob,
  saveStudyState,
} from './lib/storage';
import {
  SAMPLE_DOC_HASH,
  SAMPLE_DOCUMENT_META,
  SAMPLE_PAGE_ANALYSES,
  createSampleStudyState,
} from './data/sampleWorkbook';
import { SUBJECTS_19, classifyPdfSubject, getSubjectById } from './data/subjects19';
import { subscribeSubjectRuleChanges } from './lib/subjectRuleRegistry';
import {
  buildFlashcardFromHit,
  buildOfflineSubjectPack,
  detectSubjectTopicsOnPage,
  scanSubjectTopicsForRange,
} from './lib/subjectDetector';
import {
  CURRENT_TOC_VERSION,
  analyzePdfPage,
  applyTocOffsetShift,
  buildPageLabelsFromOffset,
  clearTextBoxCache,
  clearThumbnailCache,
  disposePdfSession,
  extractClassificationSampleText,
  extractDocumentPageIndex,
  extractPageRangeText,
  openPdfFromBlob,
  scanDocumentTimestampsIncremental,
  type LoadedPdfSession,
} from './lib/pdfEngine';
import { computeSM2Review, isDue, type ReviewRating } from './lib/sm2';
import { preprocessWorkbookText } from './lib/studyUtils';
import { PdfStudyCanvas } from './components/PdfStudyCanvas';
import { WorkspaceTopChrome } from './components/WorkspaceTopChrome';
import { RightStudyCompanion } from './components/RightStudyCompanion';
import { LibraryDrawer } from './components/LibraryDrawer';
import { SettingsExportDrawer } from './components/SettingsExportDrawer';
import { NeetMockSimulator } from './components/NeetMockSimulator';
import { SubjectRulesEditorModal } from './components/SubjectRulesEditorModal';

const DEFAULT_PAGE_ANALYSIS = (pageNumber: number): PageAnalysis => ({
  pageNumber,
  timestamps: [],
  highYieldRegions: [],
  rawText: '',
});

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());
  const [documents, setDocuments] = useState<WorkbookDocumentMeta[]>([]);
  const [activeDoc, setActiveDoc] = useState<WorkbookDocumentMeta | null>(null);
  const [session, setSession] = useState<LoadedPdfSession | null>(null);
  const [studyState, setStudyState] = useState<WorkbookStudyState | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageAnalysis, setPageAnalysis] = useState<PageAnalysis>(SAMPLE_PAGE_ANALYSES[1]);
  const [tocIndexingProgress, setTocIndexingProgress] = useState<{
    scanned: number;
    total: number;
  } | null>(null);

  const [allStudyStates, setAllStudyStates] = useState<Record<string, WorkbookStudyState>>({});
  const [openTabHashes, setOpenTabHashes] = useState<string[]>(() => loadOpenTabHashes());

  // Workspace chrome, right companion panel, and canvas interaction tool state
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [rightPanelTab, setRightPanelTab] = useState<RightPanelTab>('topics');
  const [canvasTool, setCanvasTool] = useState<CanvasTool>('pan');
  const [zoom, setZoom] = useState(1);
  const [highYieldDimmer, setHighYieldDimmer] = useState(false);
  const [sprintMode, setSprintMode] = useState(false);
  const [mockOpen, setMockOpen] = useState(false);
  const [filmstripOpen, setFilmstripOpen] = useState(false);
  const [jumpSeq, setJumpSeq] = useState(0);
  const [navHistory, setNavHistory] = useState<{ back: number[]; forward: number[] }>({
    back: [],
    forward: [],
  });
  const [revealAllTapes, setRevealAllTapes] = useState(false);
  const [penColor, setPenColor] = useState('#1e4d8c');
  const [highlighterColor, setHighlighterColor] = useState('#facc15');
  const [reindexingToc, setReindexingToc] = useState(false);

  // Per-subject high-yield detection & editable rules state
  const [ruleVersion, setRuleVersion] = useState(0);
  const [topicHitsByPage, setTopicHitsByPage] = useState<Record<number, DetectedTopicHit[]>>({});
  const [topicScanProgress, setTopicScanProgress] = useState<{
    scanned: number;
    total: number;
  } | null>(null);
  const [focusedHitId, setFocusedHitId] = useState<string | null>(null);
  const [rulesEditorOpen, setRulesEditorOpen] = useState(false);
  const [rulesEditorSubjectId, setRulesEditorSubjectId] = useState<SubjectId>('pharmacology');

  const annotationMode =
    canvasTool === 'pen' || canvasTool === 'highlighter' || canvasTool === 'eraser';
  const annotationTool: InkTool = annotationMode ? (canvasTool as InkTool) : 'pen';
  const tapeMode = canvasTool === 'tape';

  // Import & AI generation states
  const [importingPdf, setImportingPdf] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [lastDetectionNotice, setLastDetectionNotice] = useState<string | null>(null);
  const [generatingPack, setGeneratingPack] = useState(false);
  const [generationInfo, setGenerationInfo] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);

  // Concurrency, memory, and strict cross-document isolation refs
  const analysisCacheRef = useRef<Map<string, PageAnalysis>>(new Map());
  const sessionRef = useRef<LoadedPdfSession | null>(null);
  const activeDocHashRef = useRef<string | null>(null);
  const switchTokenRef = useRef<number>(0);
  const tocAbortRef = useRef<AbortController | null>(null);
  const topicScanAbortRef = useRef<AbortController | null>(null);
  const scannedTopicPagesRef = useRef<Set<string>>(new Set());
  const focusTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<WorkbookStudyState | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const lastPageTimerRef = useRef<number | null>(null);

  // React to live saves/resets inside the Subject Rules Editor
  useEffect(() => {
    return subscribeSubjectRuleChanges(() => {
      scannedTopicPagesRef.current.clear();
      setTopicHitsByPage({});
      setRuleVersion((v) => v + 1);
    });
  }, []);

  // Flush any pending debounced IndexedDB write immediately (guarantees zero data loss & zero cross-doc leak)
  const flushPendingStudySave = useCallback(async () => {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingSaveRef.current;
    pendingSaveRef.current = null;
    if (pending) {
      try {
        await saveStudyState(pending);
        setAllStudyStates((prev) => ({ ...prev, [pending.docHash]: pending }));
      } catch (err) {
        console.error('IndexedDB flush error:', err);
      }
    }
  }, []);

  // Ensure pending writes flush on tab hide / close
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushPendingStudySave();
      }
    };
    const handleBeforeUnload = () => {
      void flushPendingStudySave();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [flushPendingStudySave]);

  // Apply theme to document root (Tailwind v4 .dark + data-theme + iPadOS theme-color)
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    root.style.colorScheme = settings.theme === 'dark' ? 'dark' : 'light';
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeChromeHex =
      settings.theme === 'dark'
        ? '#0a0c10'
        : settings.theme === 'light'
          ? '#e8ecf1'
          : '#e9e5dc';
    let metaTheme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.name = 'theme-color';
      document.head.appendChild(metaTheme);
    }
    metaTheme.content = themeChromeHex;
    saveAppSettings(settings);
  }, [settings]);

  // Persist open document tabs cleanly
  useEffect(() => {
    saveOpenTabHashes(openTabHashes);
  }, [openTabHashes]);

  const handleSelectCanvasTool = useCallback((nextTool: CanvasTool) => {
    setCanvasTool(nextTool);
  }, []);

  // Bulletproof document switch: flushes old doc, cancels background scans, wipes markings immediately
  const openDocumentByHash = useCallback(
    async (hash: string) => {
      const token = ++switchTokenRef.current;

      // 1. Cancel any background timestamp or topic indexing for the previous PDF
      if (tocAbortRef.current) {
        tocAbortRef.current.abort();
        tocAbortRef.current = null;
      }
      if (topicScanAbortRef.current) {
        topicScanAbortRef.current.abort();
        topicScanAbortRef.current = null;
      }
      setTocIndexingProgress(null);
      setTopicScanProgress(null);
      setTopicHitsByPage({});
      setFocusedHitId(null);
      scannedTopicPagesRef.current.clear();

      // 2. Flush any pending study state edits strictly to the OUTGOING docHash
      await flushPendingStudySave();
      if (switchTokenRef.current !== token) return;

      // 3. Immediately clear active markings & transient drawing tools so ZERO markings can bleed
      activeDocHashRef.current = null;
      setStudyState(null);
      setCanvasTool('pan');
      setRevealAllTapes(false);
      setSprintMode(false);
      setNavHistory({ back: [], forward: [] });
      setGenerationInfo(null);
      setGenerationError(null);
      setImportError(null);
      analysisCacheRef.current.clear();
      clearThumbnailCache();
      clearTextBoxCache();

      // 4. Strictly dispose previous PDF.js session & revoke object URL
      if (sessionRef.current) {
        const oldSession = sessionRef.current;
        sessionRef.current = null;
        setSession(null);
        await disposePdfSession(oldSession);
      }
      if (switchTokenRef.current !== token) return;

      const allDocs = await listDocuments();
      if (switchTokenRef.current !== token) return;

      const meta = allDocs.find((d) => d.hash === hash);
      if (!meta) return;

      const updatedMeta: WorkbookDocumentMeta = {
        ...meta,
        lastOpenedAt: Date.now(),
      };
      await saveDocumentMeta(updatedMeta);
      if (switchTokenRef.current !== token) return;

      setDocuments(
        allDocs
          .map((d) => (d.hash === hash ? updatedMeta : d))
          .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt),
      );
      setActiveDoc(updatedMeta);
      setOpenTabHashes((prev) => (prev.includes(hash) ? prev : [...prev, hash]));

      let loadedSession: LoadedPdfSession;
      if (updatedMeta.isSample || hash === SAMPLE_DOC_HASH) {
        loadedSession = {
          docHash: SAMPLE_DOC_HASH,
          isSample: true,
          pdfDoc: null,
          pageCount: SAMPLE_DOCUMENT_META.pageCount,
          objectUrl: null,
        };
      } else {
        const blob = await getPdfBlob(hash);
        if (switchTokenRef.current !== token) return;
        if (!blob) {
          setImportError('Stored PDF binary was not found. Please re-import the file.');
          return;
        }
        loadedSession = await openPdfFromBlob(hash, blob);
        if (switchTokenRef.current !== token) {
          await disposePdfSession(loadedSession);
          return;
        }
      }

      let state = await getStudyState(hash);
      if (switchTokenRef.current !== token) {
        await disposePdfSession(loadedSession);
        return;
      }

      if (!state) {
        state =
          hash === SAMPLE_DOC_HASH
            ? createSampleStudyState()
            : createEmptyStudyState(hash);
        await saveStudyState(state);
      } else if (state.docHash !== hash) {
        // Hard defensive guard against corrupted docHash keys
        state = { ...state, docHash: hash };
      }

      // TOC-first page indexing (reads native outline + page labels + printed TOC with calibrated offset)
      let needsBackgroundTimestampScan = false;
      const needsTocIndex =
        !loadedSession.isSample &&
        (state.toc.length === 0 ||
          (state.tocVersion ?? 0) < CURRENT_TOC_VERSION ||
          state.toc.every((t) => t.id.startsWith('chunk-')));

      if (needsTocIndex) {
        const pageIndex = await extractDocumentPageIndex(loadedSession);
        if (switchTokenRef.current !== token) {
          await disposePdfSession(loadedSession);
          return;
        }
        state = {
          ...state,
          toc: pageIndex.toc,
          tocPageOffset: pageIndex.pageOffset,
          pageLabels: pageIndex.pageLabels,
          tocVersion: CURRENT_TOC_VERSION,
        };
        await saveStudyState(state);
        needsBackgroundTimestampScan = true;
      }

      const targetPage = Math.min(Math.max(1, updatedMeta.lastPage || 1), loadedSession.pageCount);

      // Commit all synchronized state atomically for the new document
      sessionRef.current = loadedSession;
      activeDocHashRef.current = hash;
      setPageAnalysis(
        hash === SAMPLE_DOC_HASH
          ? SAMPLE_PAGE_ANALYSES[targetPage] ?? DEFAULT_PAGE_ANALYSIS(targetPage)
          : DEFAULT_PAGE_ANALYSIS(targetPage),
      );
      setPageNumber(targetPage);
      setSession(loadedSession);
      setStudyState(state);

      // Cooperative non-blocking background timestamp scanner for large PDFs
      if (needsBackgroundTimestampScan && !loadedSession.isSample) {
        const controller = new AbortController();
        tocAbortRef.current = controller;
        const initialToc = state.toc;
        void scanDocumentTimestampsIncremental(
          loadedSession,
          initialToc,
          controller.signal,
          (mergedEntries, scanned, total) => {
            if (controller.signal.aborted || activeDocHashRef.current !== hash) return;
            setTocIndexingProgress(scanned < total ? { scanned, total } : null);
            setStudyState((prev) => {
              if (!prev || prev.docHash !== hash) return prev;
              const next = { ...prev, toc: mergedEntries, updatedAt: Date.now() };
              pendingSaveRef.current = next;
              if (!saveTimerRef.current) {
                saveTimerRef.current = window.setTimeout(() => {
                  void flushPendingStudySave();
                }, 400);
              }
              return next;
            });
          },
        ).finally(() => {
          if (tocAbortRef.current === controller) {
            tocAbortRef.current = null;
            setTocIndexingProgress(null);
          }
        });
      }
    },
    [flushPendingStudySave],
  );

  // Bootstrap local-first library + sample chapter on first mount
  useEffect(() => {
    let mounted = true;
    async function init() {
      let existing = await listDocuments();
      if (!existing.some((d) => d.hash === SAMPLE_DOC_HASH)) {
        await saveDocumentMeta(SAMPLE_DOCUMENT_META);
        const existingSampleState = await getStudyState(SAMPLE_DOC_HASH);
        if (!existingSampleState) {
          await saveStudyState(createSampleStudyState());
        }
        existing = await listDocuments();
      }
      if (!mounted) return;
      setDocuments(existing);
      const statesList = await listAllStudyStates();
      if (mounted) {
        const mapped: Record<string, WorkbookStudyState> = {};
        for (const s of statesList) {
          mapped[s.docHash] = s;
        }
        setAllStudyStates(mapped);
      }
      const existingHashes = new Set(existing.map((d) => d.hash));
      const initialHash = existing[0]?.hash ?? SAMPLE_DOC_HASH;
      setOpenTabHashes((prev) => {
        const valid = prev.filter((h) => existingHashes.has(h));
        if (valid.length === 0) return [initialHash];
        return valid.includes(initialHash) ? valid : [initialHash, ...valid];
      });
      await openDocumentByHash(initialHash);
    }
    init();
    return () => {
      mounted = false;
      if (tocAbortRef.current) tocAbortRef.current.abort();
      if (lastPageTimerRef.current) window.clearTimeout(lastPageTimerRef.current);
      void flushPendingStudySave();
      if (sessionRef.current) {
        void disposePdfSession(sessionRef.current);
        sessionRef.current = null;
      }
    };
  }, [openDocumentByHash, flushPendingStudySave]);

  // Debounced page analysis (prevents heavy text extraction storm during rapid page flipping)
  useEffect(() => {
    if (!session) return;
    const targetDocHash = session.docHash;
    let cancelled = false;

    // Immediately update parity fallback while settled analysis loads
    const cacheKey = `${targetDocHash}:${pageNumber}`;
    const instantCached = analysisCacheRef.current.get(cacheKey);
    if (instantCached) {
      setPageAnalysis(instantCached);
    } else if (session.isSample) {
      setPageAnalysis(SAMPLE_PAGE_ANALYSES[pageNumber] ?? DEFAULT_PAGE_ANALYSIS(pageNumber));
    } else {
      setPageAnalysis(DEFAULT_PAGE_ANALYSIS(pageNumber));
    }

    const loadAnalysis = async (p: number) => {
      const key = `${targetDocHash}:${p}`;
      const cached = analysisCacheRef.current.get(key);
      if (cached) return cached;
      const result = await analyzePdfPage(session, p);
      if (analysisCacheRef.current.size > 10) {
        const oldestKey = analysisCacheRef.current.keys().next().value;
        if (oldestKey) analysisCacheRef.current.delete(oldestKey);
      }
      analysisCacheRef.current.set(key, result);
      return result;
    };

    const timer = window.setTimeout(() => {
      if (cancelled || activeDocHashRef.current !== targetDocHash) return;
      loadAnalysis(pageNumber)
        .then((res) => {
          if (!cancelled && activeDocHashRef.current === targetDocHash) {
            setPageAnalysis(res);
          }
        })
        .catch(() => {
          if (!cancelled && activeDocHashRef.current === targetDocHash) {
            setPageAnalysis(DEFAULT_PAGE_ANALYSIS(pageNumber));
          }
        });

      // Prefetch next page metadata quietly once settled
      if (pageNumber < session.pageCount) {
        loadAnalysis(pageNumber + 1).catch(() => {});
      }
    }, session.isSample || instantCached ? 0 : 110);

    // Debounce persisting lastPage so scrubbing 200 pages writes once to IndexedDB
    if (lastPageTimerRef.current) window.clearTimeout(lastPageTimerRef.current);
    lastPageTimerRef.current = window.setTimeout(() => {
      if (activeDocHashRef.current !== targetDocHash) return;
      setActiveDoc((prev) => {
        if (!prev || prev.hash !== targetDocHash || prev.lastPage === pageNumber) return prev;
        const updated = { ...prev, lastPage: pageNumber };
        saveDocumentMeta(updated).catch(() => {});
        return updated;
      });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [session, pageNumber]);

  // Document-isolated, debounced IndexedDB persistence for all markings & study state
  const mutateStudyState = useCallback(
    (updater: (prev: WorkbookStudyState) => WorkbookStudyState) => {
      const currentHash = activeDocHashRef.current;
      if (!currentHash) return;
      setStudyState((prev) => {
        // Strict cross-document guard: refuse mutation if state doesn't match active document
        if (!prev || prev.docHash !== currentHash) return prev;
        const next: WorkbookStudyState = {
          ...updater(prev),
          docHash: currentHash,
          updatedAt: Date.now(),
        };
        pendingSaveRef.current = next;
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = window.setTimeout(() => {
          void flushPendingStudySave();
        }, 280);
        return next;
      });
    },
    [flushPendingStudySave],
  );

  // Instant PDF Import with automatic 19-Subject Classification
  const handleImportPdf = async (file: File) => {
    setImportingPdf(true);
    setImportError(null);
    setLastDetectionNotice(null);
    try {
      const buffer = await file.arrayBuffer();
      const hash = await computeSHA256(buffer);
      const blob = new Blob([buffer], { type: 'application/pdf' });

      const probeSession = await openPdfFromBlob(hash, blob);
      const numPages = probeSession.pageCount;
      const [pageIndex, classificationSample] = await Promise.all([
        extractDocumentPageIndex(probeSession),
        extractClassificationSampleText(probeSession),
      ]);
      await disposePdfSession(probeSession);

      const detection = classifyPdfSubject(file.name, classificationSample);
      const detectedSubject = getSubjectById(detection.subjectId);

      await savePdfBlob(hash, blob);

      const existingMeta = documents.find((d) => d.hash === hash);
      const meta: WorkbookDocumentMeta = existingMeta
        ? {
            ...existingMeta,
            fileName: file.name,
            subjectId: existingMeta.subjectId ?? detection.subjectId,
            subject: existingMeta.subject ?? detectedSubject.name,
            tier: existingMeta.tier ?? detection.tier,
            detectedKeywords: existingMeta.detectedKeywords ?? detection.matchedKeywords,
            detectionConfidence: existingMeta.detectionConfidence ?? detection.confidence,
            lastOpenedAt: Date.now(),
          }
        : {
            hash,
            title: file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '),
            fileName: file.name,
            fileSize: file.size,
            pageCount: numPages,
            subjectId: detection.subjectId,
            subject: detectedSubject.name,
            tier: detection.tier,
            detectedKeywords: detection.matchedKeywords,
            detectionConfidence: detection.confidence,
            addedAt: Date.now(),
            lastOpenedAt: Date.now(),
            lastPage: 1,
          };

      await saveDocumentMeta(meta);

      const existingState = await getStudyState(hash);
      if (!existingState) {
        const fresh = createEmptyStudyState(hash);
        fresh.toc = pageIndex.toc;
        fresh.tocPageOffset = pageIndex.pageOffset;
        fresh.pageLabels = pageIndex.pageLabels;
        fresh.tocVersion = CURRENT_TOC_VERSION;
        await saveStudyState(fresh);
        setAllStudyStates((prev) => ({ ...prev, [hash]: fresh }));
      }

      setLastDetectionNotice(
        `Auto-detected: ${detectedSubject.name} (Tier ${detection.tier}) · ${detection.confidence}% match`,
      );
      await openDocumentByHash(hash);
      setRightPanelTab('topics');
      setRightPanelOpen(true);
      setLibraryOpen(false);
    } catch (err) {
      setImportError(
        err instanceof Error
          ? err.message
          : 'Could not read PDF file. Ensure it is an unencrypted PDF.',
      );
    } finally {
      setImportingPdf(false);
    }
  };

  const handleOverrideDocumentSubject = async (hash: string, subjectId: SubjectId) => {
    const subj = getSubjectById(subjectId);
    const target = documents.find((d) => d.hash === hash);
    if (!target) return;
    const updated: WorkbookDocumentMeta = {
      ...target,
      subjectId: subj.id,
      subject: subj.name,
      tier: subj.tier,
      detectionConfidence: 100,
    };
    await saveDocumentMeta(updated);
    setDocuments((prev) => prev.map((d) => (d.hash === hash ? updated : d)));
    setActiveDoc((prev) => (prev?.hash === hash ? updated : prev));
    if (activeDocHashRef.current === hash) {
      if (topicScanAbortRef.current) {
        topicScanAbortRef.current.abort();
        topicScanAbortRef.current = null;
      }
      scannedTopicPagesRef.current.clear();
      setTopicHitsByPage({});
      setTopicScanProgress(null);
      setFocusedHitId(null);
    }
    setLastDetectionNotice(`Assigned to ${subj.name} (Tier ${subj.tier})`);
  };

  const handleActivateSubjectSprint = async (subjectId: SubjectId) => {
    const matchingDoc = documents.find((d) => d.subjectId === subjectId);
    if (matchingDoc && matchingDoc.hash !== activeDocHashRef.current) {
      await openDocumentByHash(matchingDoc.hash);
    }
    setSprintMode(true);
    setHighYieldDimmer(true);
    setSettingsOpen(false);
    setRightPanelTab('study');
    setRightPanelOpen(true);
  };

  const handleToggleSprintMode = useCallback(() => {
    setSprintMode((prev) => {
      const next = !prev;
      if (next) setHighYieldDimmer(true);
      return next;
    });
  }, []);

  const handleCloseTab = useCallback(
    async (hash: string) => {
      const remainingTabs = openTabHashes.filter((h) => h !== hash);
      if (remainingTabs.length === 0) return;
      setOpenTabHashes(remainingTabs);
      if (activeDocHashRef.current === hash) {
        const closedIdx = openTabHashes.indexOf(hash);
        const fallbackHash = remainingTabs[Math.max(0, closedIdx - 1)] ?? remainingTabs[0];
        if (fallbackHash) {
          await openDocumentByHash(fallbackHash);
        }
      }
    },
    [openTabHashes, openDocumentByHash],
  );

  const handleDeleteDocument = async (hash: string) => {
    if (hash === SAMPLE_DOC_HASH) return;
    if (activeDocHashRef.current === hash) {
      // Discard any pending save for the deleted document
      if (pendingSaveRef.current?.docHash === hash) {
        pendingSaveRef.current = null;
      }
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    }
    await deleteDocument(hash);
    setAllStudyStates((prev) => {
      const next = { ...prev };
      delete next[hash];
      return next;
    });
    const remaining = await listDocuments();
    setDocuments(remaining);
    setOpenTabHashes((prev) => {
      const filtered = prev.filter((h) => h !== hash);
      return filtered.length > 0 ? filtered : [remaining[0]?.hash ?? SAMPLE_DOC_HASH];
    });
    if (activeDoc?.hash === hash) {
      await openDocumentByHash(remaining[0]?.hash ?? SAMPLE_DOC_HASH);
    }
  };

  // Layout-stripped chapter text extraction -> Server-side Gemini study pack generation
  const handleGenerateChapterPack = async (
    chapterId: string,
    chapterTitle: string,
    startPage: number,
    endPage: number,
  ) => {
    if (!session) return;
    const targetHash = session.docHash;
    setGeneratingPack(true);
    setGenerationError(null);
    setGenerationInfo(null);

    try {
      const rawPages = await extractPageRangeText(session, startPage, endPage);
      if (activeDocHashRef.current !== targetHash) return;

      const { cleanedText, strippedLinesCount, expandedShorthandsCount } =
        preprocessWorkbookText(rawPages);

      const activeSubj = getSubjectById(activeDoc?.subjectId);
      const detectedTopicsForAi = rawPages
        .flatMap((rawText, idx) =>
          detectSubjectTopicsOnPage({
            docHash: targetHash,
            pageNumber: startPage + idx,
            rawText,
            subjectConfig: activeSubj,
          }),
        )
        .slice(0, 16)
        .map((h) => ({
          category: h.category,
          matchedTerm: h.matchedTerm,
          questionAngle: h.questionAngle,
        }));

      const res = await fetch('/api/study/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chapterTitle,
          cleanedText,
          startPage,
          endPage,
          subjectId: activeSubj.id,
          subjectName: activeSubj.name,
          subjectTier: activeSubj.tier,
          subjectDirective: activeSubj.aiDirective,
          drillFocusAreas: activeSubj.drillFocusAreas,
          detectedTopics: detectedTopicsForAi,
        }),
      });

      const data = await res.json();
      if (activeDocHashRef.current !== targetHash) return;
      if (!res.ok) {
        throw new Error(data?.error || `Generation failed (${res.status})`);
      }

      const now = Date.now();
      const pack: ChapterStudyPack = {
        chapterId,
        chapterTitle,
        startPage,
        endPage,
        generatedAt: now,
        source: 'gemini',
        flashcards: (Array.isArray(data.flashcards) ? data.flashcards : []).map(
          (c: Record<string, unknown>, idx: number) => ({
            id: `gen-fc-${now}-${idx}`,
            chapterId,
            type: c.type === 'cloze' ? 'cloze' : 'qa',
            front: String(c.front ?? ''),
            back: String(c.back ?? ''),
            tags: Array.isArray(c.tags) ? c.tags.map(String) : [activeSubj.shortName, 'Revision'],
            pageRef: startPage,
            isRedIcon: Boolean(c.isRedIcon),
            isSpotter: Boolean(c.isSpotter),
          }),
        ),
        mcqs: (Array.isArray(data.mcqs) ? data.mcqs : []).map(
          (m: Record<string, unknown>, idx: number) => {
            const opts = Array.isArray(m.options) ? m.options.map(String) : [];
            return {
              id: `gen-mcq-${now}-${idx}`,
              chapterId,
              vignette: String(m.vignette ?? ''),
              options: [
                opts[0] ?? 'Option A',
                opts[1] ?? 'Option B',
                opts[2] ?? 'Option C',
                opts[3] ?? 'Option D',
              ] as [string, string, string, string],
              correctIndex:
                typeof m.correctIndex === 'number' && m.correctIndex >= 0 && m.correctIndex <= 3
                  ? m.correctIndex
                  : 0,
              explanation: String(m.explanation ?? ''),
              highYieldPearl: String(m.highYieldPearl ?? ''),
              pageRef: startPage,
              subjectTag: typeof m.subjectTag === 'string' ? m.subjectTag : activeSubj.name,
              subjectId: activeSubj.id,
              isRedIcon: Boolean(m.isRedIcon),
            };
          },
        ),
        tableDrills: (Array.isArray(data.tableDrills) ? data.tableDrills : []).map(
          (t: Record<string, unknown>, idx: number) => {
            const columns = Array.isArray(t.columns) ? t.columns.map(String) : ['Feature', 'Detail'];
            const rows = Array.isArray(t.rows)
              ? (t.rows as unknown[]).map((r) => (Array.isArray(r) ? r.map(String) : []))
              : [];
            const maskedCells = rows.flatMap((r, rowIdx) =>
              r
                .slice(1)
                .map((_, cOffset) => ({ row: rowIdx, col: cOffset + 1 }))
                .filter((_, idxInRow) => (rowIdx + idxInRow) % 2 === 0 || r.length <= 2),
            );
            return {
              id: `gen-tbl-${now}-${idx}`,
              chapterId,
              title: String(t.title ?? 'Comparison Table Drill'),
              columns,
              rows,
              maskedCells: maskedCells.slice(0, 8),
              pageRef: startPage,
            };
          },
        ),
      };

      mutateStudyState((prev) => ({
        ...prev,
        studyPacks: {
          ...prev.studyPacks,
          [chapterId]: pack,
        },
      }));

      setGenerationInfo(
        `Built ${pack.flashcards.length} cards, ${pack.mcqs.length} MCQs · stripped ${strippedLinesCount} headers, expanded ${expandedShorthandsCount} shorthands`,
      );
    } catch (err) {
      if (activeDocHashRef.current === targetHash) {
        setGenerationError(
          err instanceof Error ? err.message : 'Unable to generate chapter study pack.',
        );
      }
    } finally {
      if (activeDocHashRef.current === targetHash) {
        setGeneratingPack(false);
      }
    }
  };

  // Page navigation helpers with per-document Back/Forward jump history
  const pageCount = session?.pageCount ?? activeDoc?.pageCount ?? 1;
  const jumpToPage = useCallback(
    (target: number, recordHistory = true) => {
      const clamped = Math.min(Math.max(1, target), pageCount);
      if (clamped === pageNumber) {
        setJumpSeq((s) => s + 1);
        return;
      }
      if (recordHistory) {
        setNavHistory((hist) => {
          const prevBack = hist.back;
          const nextBack =
            prevBack[prevBack.length - 1] === pageNumber
              ? prevBack
              : [...prevBack.slice(-39), pageNumber];
          return { back: nextBack, forward: [] };
        });
      }
      setRevealAllTapes(false);
      setPageNumber(clamped);
      setJumpSeq((s) => s + 1);
    },
    [pageCount, pageNumber],
  );

  const goBackHistory = useCallback(() => {
    if (navHistory.back.length === 0) return;
    const target = navHistory.back[navHistory.back.length - 1];
    const clamped = Math.min(Math.max(1, target), pageCount);
    setNavHistory((hist) => {
      if (hist.back.length === 0) return hist;
      return {
        back: hist.back.slice(0, -1),
        forward: [...hist.forward.slice(-39), pageNumber],
      };
    });
    setRevealAllTapes(false);
    setPageNumber(clamped);
    setJumpSeq((s) => s + 1);
  }, [navHistory.back, pageCount, pageNumber]);

  const goForwardHistory = useCallback(() => {
    if (navHistory.forward.length === 0) return;
    const target = navHistory.forward[navHistory.forward.length - 1];
    const clamped = Math.min(Math.max(1, target), pageCount);
    setNavHistory((hist) => {
      if (hist.forward.length === 0) return hist;
      return {
        back: [...hist.back.slice(-39), pageNumber],
        forward: hist.forward.slice(0, -1),
      };
    });
    setRevealAllTapes(false);
    setPageNumber(clamped);
    setJumpSeq((s) => s + 1);
  }, [navHistory.forward, pageCount, pageNumber]);

  const handleToggleBookmarkForPage = useCallback(
    (targetPage: number) => {
      mutateStudyState((prev) => {
        const existing = prev.bookmarkedPages ?? [];
        const has = existing.includes(targetPage);
        const nextPages = has
          ? existing.filter((p) => p !== targetPage)
          : [...existing, targetPage].sort((a, b) => a - b);
        return {
          ...prev,
          bookmarkedPages: nextPages,
        };
      });
    },
    [mutateStudyState],
  );

  const handleToggleBookmark = useCallback(() => {
    handleToggleBookmarkForPage(pageNumber);
  }, [handleToggleBookmarkForPage, pageNumber]);

  // Pure scroll-driven page sync (never increments jumpSeq so user scroll never fights scrollTo!)
  const handleSyncPageFromScroll = useCallback(
    (scrolledPage: number) => {
      const clamped = Math.min(Math.max(1, scrolledPage), pageCount);
      if (clamped === pageNumber) return;
      setRevealAllTapes(false);
      setPageNumber(clamped);
    },
    [pageCount, pageNumber],
  );

  const goPrevPage = useCallback(() => {
    if (pageNumber <= 1) return;
    setRevealAllTapes(false);
    setPageNumber(pageNumber - 1);
    setJumpSeq((s) => s + 1);
  }, [pageNumber]);

  const goNextPage = useCallback(() => {
    if (pageNumber >= pageCount) return;
    setRevealAllTapes(false);
    setPageNumber(pageNumber + 1);
    setJumpSeq((s) => s + 1);
  }, [pageNumber, pageCount]);

  // Keyboard shortcuts (includes PageUp/PageDown +/-10, Home/End, G filmstrip, B bookmark, V snap toggle, [ / ] history)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrevPage();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNextPage();
      } else if (e.key === '[') {
        e.preventDefault();
        goBackHistory();
      } else if (e.key === ']') {
        e.preventDefault();
        goForwardHistory();
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setFilmstripOpen((v) => !v);
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        handleToggleBookmark();
      } else if (e.key === 'v' || e.key === 'V') {
        e.preventDefault();
        setSettings((s) => ({
          ...s,
          snapPages: !s.snapPages,
        }));
      } else if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setZoom(1);
        setSettings((s) => ({
          ...s,
          fitMode: s.fitMode === 'width' ? 'page' : 'width',
        }));
      } else if (e.key === 'PageUp') {
        e.preventDefault();
        jumpToPage(pageNumber - 10, true);
      } else if (e.key === 'PageDown') {
        e.preventDefault();
        jumpToPage(pageNumber + 10, true);
      } else if (e.key === 'Home') {
        e.preventDefault();
        jumpToPage(1, true);
      } else if (e.key === 'End') {
        e.preventDefault();
        jumpToPage(pageCount, true);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setRevealAllTapes((v) => !v);
      } else if (e.key === 't' || e.key === 'T') {
        e.preventDefault();
        handleSelectCanvasTool(canvasTool === 'tape' ? 'pan' : 'tape');
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleSelectCanvasTool(canvasTool === 'pen' ? 'pan' : 'pen');
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setHighYieldDimmer((v) => !v);
      } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        setSettingsOpen(false);
        setRightPanelTab('study');
        setRightPanelOpen((v) => (rightPanelTab === 'study' ? !v : true));
      } else if (e.key === 'Escape') {
        setLibraryOpen(false);
        setSettingsOpen(false);
        setFilmstripOpen(false);
        setCanvasTool('pan');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    goPrevPage,
    goNextPage,
    goBackHistory,
    goForwardHistory,
    handleToggleBookmark,
    handleSelectCanvasTool,
    canvasTool,
    rightPanelTab,
    jumpToPage,
    pageNumber,
    pageCount,
  ]);

  // Touch gestures: Two-finger tap (High-Yield Dimmer) + Edge swipes (TOC / Study Drawer)
  const touchGestureRef = useRef<{
    twoFingerStartTime: number | null;
    edgeSwipeSide: 'left' | 'right' | null;
    startX: number;
    startY: number;
  }>({
    twoFingerStartTime: null,
    edgeSwipeSide: null,
    startX: 0,
    startY: 0,
  });

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      touchGestureRef.current.twoFingerStartTime = Date.now();
      touchGestureRef.current.edgeSwipeSide = null;
      return;
    }
    if (e.touches.length === 1 && !annotationMode && !tapeMode) {
      const t = e.touches[0];
      const vw = window.innerWidth;
      if (t.clientX <= 36) {
        touchGestureRef.current = {
          twoFingerStartTime: null,
          edgeSwipeSide: 'left',
          startX: t.clientX,
          startY: t.clientY,
        };
      } else if (t.clientX >= vw - 36) {
        touchGestureRef.current = {
          twoFingerStartTime: null,
          edgeSwipeSide: 'right',
          startX: t.clientX,
          startY: t.clientY,
        };
      } else {
        touchGestureRef.current.edgeSwipeSide = null;
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const g = touchGestureRef.current;

    if (g.twoFingerStartTime && e.touches.length === 0) {
      const elapsed = Date.now() - g.twoFingerStartTime;
      g.twoFingerStartTime = null;
      if (elapsed < 280) {
        setHighYieldDimmer((v) => !v);
      }
      return;
    }

    if (g.edgeSwipeSide && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      const dx = t.clientX - g.startX;
      const dy = Math.abs(t.clientY - g.startY);
      if (dy < 80) {
        if (g.edgeSwipeSide === 'left' && dx > 60) {
          setFilmstripOpen(true);
        } else if (g.edgeSwipeSide === 'right' && dx < -60) {
          setSettingsOpen(false);
          setRightPanelOpen(true);
        }
      }
      g.edgeSwipeSide = null;
    }
  };

  const dueCount = useMemo(() => {
    if (!studyState) return 0;
    const allCards = Object.values(studyState.studyPacks).flatMap((p) => p.flashcards);
    return allCards.filter((c) => isDue(studyState.spacedRepetitionStats[`card:${c.id}`])).length;
  }, [studyState]);

  const markedCount = useMemo(() => {
    if (!studyState) return 0;
    const pages = new Set<number>(studyState.bookmarkedPages ?? []);
    for (const m of studyState.occlusionMasks) pages.add(m.pageNumber);
    for (const s of studyState.annotations.strokes) pages.add(s.pageNumber);
    for (const n of studyState.annotations.stickyNotes) pages.add(n.pageNumber);
    for (const mn of studyState.annotations.mnemonics) pages.add(mn.pageNumber);
    return pages.size;
  }, [studyState]);

  const currentDocKey = activeDoc?.hash ?? SAMPLE_DOC_HASH;
  const verifiedState =
    studyState && session && studyState.docHash === session.docHash ? studyState : null;
  const activeSubject = useMemo(
    () => getSubjectById(activeDoc?.subjectId),
    [activeDoc?.subjectId, ruleVersion],
  );

  // Automatic lightweight per-subject topic detection on current & adjacent (+/-1) pages
  useEffect(() => {
    if (!session) return;
    const docHash = session.docHash;
    const subjId = activeSubject.id;
    const candidatePages = [pageNumber, pageNumber + 1, pageNumber - 1].filter(
      (p) => p >= 1 && p <= session.pageCount,
    );
    const missingPages = candidatePages.filter(
      (p) => !scannedTopicPagesRef.current.has(`${docHash}:${subjId}:${ruleVersion}:${p}`),
    );
    if (missingPages.length === 0) return;

    let cancelled = false;
    const controller = new AbortController();

    const runWindowScan = async () => {
      for (const p of missingPages) {
        if (cancelled || activeDocHashRef.current !== docHash) break;
        const cacheKey = `${docHash}:${subjId}:${ruleVersion}:${p}`;
        scannedTopicPagesRef.current.add(cacheKey);
        await scanSubjectTopicsForRange({
          session,
          startPage: p,
          endPage: p,
          subjectConfig: activeSubject,
          signal: controller.signal,
          onPageHits: (pageNum, hits) => {
            if (!cancelled && activeDocHashRef.current === docHash) {
              setTopicHitsByPage((prev) => ({ ...prev, [pageNum]: hits }));
            }
          },
        });
      }
    };

    void runWindowScan();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [session, pageNumber, activeSubject, ruleVersion]);

  // Live merged study states across all stored documents for 19-Subject Shelf & NEET PG Mock
  const mergedStudyStates = useMemo(() => {
    if (!verifiedState) return allStudyStates;
    return {
      ...allStudyStates,
      [verifiedState.docHash]: verifiedState,
    };
  }, [allStudyStates, verifiedState]);

  const subjectMetrics = useMemo(() => {
    const out = {} as Record<SubjectId, SubjectMetricsSummary>;
    for (const s of SUBJECTS_19) {
      const docs = documents.filter((d) => (d.subjectId ?? 'medicine') === s.id);
      let pagePctSum = 0;
      let redTotal = 0;
      let redMastered = 0;
      let wrongMcqs = 0;
      let totalCards = 0;

      for (const doc of docs) {
        pagePctSum += Math.min(100, Math.round((doc.lastPage / Math.max(1, doc.pageCount)) * 100));
        const st = mergedStudyStates[doc.hash];
        if (!st) continue;
        for (const pack of Object.values(st.studyPacks)) {
          totalCards += pack.flashcards.length;
          for (const card of pack.flashcards) {
            if (card.isRedIcon || card.isSpotter) {
              redTotal += 1;
              const rec = st.spacedRepetitionStats[`card:${card.id}`];
              if (rec && rec.repetitions >= 1) redMastered += 1;
            }
          }
        }
        for (const attempt of Object.values(st.mcqProgress)) {
          if (attempt.isCorrect === false) wrongMcqs += 1;
        }
      }

      out[s.id] = {
        subjectId: s.id,
        docCount: docs.length,
        completionPct: docs.length > 0 ? Math.round(pagePctSum / docs.length) : 0,
        redIconMasteryPct: redTotal > 0 ? Math.round((redMastered / redTotal) * 100) : 0,
        wrongMcqCount: wrongMcqs,
        totalCards,
      };
    }
    return out;
  }, [documents, mergedStudyStates]);

  const allUserMcqs = useMemo(() => {
    const collected: ClinicalMCQ[] = [];
    for (const doc of documents) {
      const st = mergedStudyStates[doc.hash];
      if (!st) continue;
      for (const pack of Object.values(st.studyPacks)) {
        for (const mcq of pack.mcqs) {
          collected.push({
            ...mcq,
            subjectId: mcq.subjectId ?? doc.subjectId ?? 'medicine',
          });
        }
      }
    }
    return collected;
  }, [documents, mergedStudyStates]);

  const handleRecordMockResults = useCallback(
    (results: Array<{ mcqId: string; selectedIndex: number; isCorrect: boolean }>) => {
      if (results.length === 0) return;
      mutateStudyState((prev) => {
        const ownMcqIds = new Set(
          Object.values(prev.studyPacks).flatMap((p) => p.mcqs.map((m) => m.id)),
        );
        let changed = false;
        const nextProgress = { ...prev.mcqProgress };
        for (const r of results) {
          if (!ownMcqIds.has(r.mcqId)) continue;
          const existing = nextProgress[r.mcqId];
          nextProgress[r.mcqId] = {
            mcqId: r.mcqId,
            selectedIndex: r.selectedIndex,
            isCorrect: r.isCorrect,
            bookmarked: existing?.bookmarked ?? false,
            attempts: (existing?.attempts ?? 0) + 1,
            updatedAt: Date.now(),
          };
          changed = true;
        }
        return changed ? { ...prev, mcqProgress: nextProgress } : prev;
      });
    },
    [mutateStudyState],
  );

  const isCurrentBookmarked = Boolean(verifiedState?.bookmarkedPages?.includes(pageNumber));
  const hasAnyMasksOnPage = Boolean(
    verifiedState?.occlusionMasks.some((m) => m.pageNumber === pageNumber),
  );
  const currentPageStrokesCount = useMemo(
    () => (verifiedState?.annotations.strokes ?? []).filter((s) => s.pageNumber === pageNumber).length,
    [verifiedState?.annotations.strokes, pageNumber],
  );
  const tocPageOffset = verifiedState?.tocPageOffset ?? 0;
  const pageLabels = verifiedState?.pageLabels;

  const handleUndoCurrentPageStroke = useCallback(() => {
    mutateStudyState((prev) => {
      const pageIndices = prev.annotations.strokes
        .map((s, idx) => (s.pageNumber === pageNumber ? idx : -1))
        .filter((idx) => idx !== -1);
      if (pageIndices.length === 0) return prev;
      const lastIdx = pageIndices[pageIndices.length - 1];
      return {
        ...prev,
        annotations: {
          ...prev.annotations,
          strokes: prev.annotations.strokes.filter((_, i) => i !== lastIdx),
        },
      };
    });
  }, [mutateStudyState, pageNumber]);

  const handleAddQuickNote = useCallback(() => {
    mutateStudyState((prev) => {
      const countOnPage = prev.annotations.stickyNotes.filter(
        (n) => n.pageNumber === pageNumber,
      ).length;
      const note: StickyNote = {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        pageNumber,
        x: Math.min(0.68, 0.14 + (countOnPage % 3) * 0.18),
        y: Math.min(0.74, 0.14 + Math.floor(countOnPage / 3) * 0.18),
        text: '',
        accent: 'amber',
        updatedAt: Date.now(),
      };
      return {
        ...prev,
        annotations: {
          ...prev.annotations,
          stickyNotes: [...prev.annotations.stickyNotes, note],
        },
      };
    });
  }, [mutateStudyState, pageNumber]);

  const handleAddQuickMnemonic = useCallback(
    (trigger: string, expansion: string) => {
      mutateStudyState((prev) => {
        const card: MnemonicCard = {
          id: `mnem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          pageNumber,
          trigger,
          expansion,
          highYieldTag: 'Pinned',
          createdAt: Date.now(),
        };
        return {
          ...prev,
          annotations: {
            ...prev.annotations,
            mnemonics: [...prev.annotations.mnemonics, card],
          },
        };
      });
    },
    [mutateStudyState, pageNumber],
  );

  const handleAdjustTocOffset = useCallback(
    (nextOffset: number) => {
      const clamped = Math.max(-50, Math.min(pageCount - 1, nextOffset));
      mutateStudyState((prev) => {
        const oldOffset = prev.tocPageOffset ?? 0;
        const shiftedToc = applyTocOffsetShift(prev.toc, pageCount, oldOffset, clamped);
        return {
          ...prev,
          toc: shiftedToc,
          tocPageOffset: clamped,
          pageLabels: clamped !== 0 ? buildPageLabelsFromOffset(pageCount, clamped) : undefined,
          tocVersion: CURRENT_TOC_VERSION,
        };
      });
    },
    [mutateStudyState, pageCount],
  );

  const handleReindexToc = useCallback(async () => {
    const activeSession = sessionRef.current;
    if (!activeSession || activeSession.isSample) return;
    setReindexingToc(true);
    try {
      const pageIndex = await extractDocumentPageIndex(activeSession);
      if (activeDocHashRef.current !== activeSession.docHash) return;
      mutateStudyState((prev) => ({
        ...prev,
        toc: pageIndex.toc,
        tocPageOffset: pageIndex.pageOffset,
        pageLabels: pageIndex.pageLabels,
        tocVersion: CURRENT_TOC_VERSION,
      }));
    } finally {
      setReindexingToc(false);
    }
  }, [mutateStudyState]);

  // Scan the entire active TOC chapter (or +/-6 page window if no TOC) with active subject's editable rules
  const handleScanCurrentChapterTopics = useCallback(async () => {
    const activeSession = sessionRef.current;
    if (!activeSession) return;
    const docHash = activeSession.docHash;

    if (topicScanAbortRef.current) {
      topicScanAbortRef.current.abort();
    }
    const controller = new AbortController();
    topicScanAbortRef.current = controller;

    const l1 = (verifiedState?.toc ?? [])
      .filter((e) => e.level === 1)
      .sort((a, b) => a.pageNumber - b.pageNumber);

    let start = Math.max(1, pageNumber - 2);
    let end = Math.min(pageCount, pageNumber + 8);
    if (l1.length > 0) {
      let idx = 0;
      for (let i = 0; i < l1.length; i++) {
        if (l1[i].pageNumber <= pageNumber) idx = i;
        else break;
      }
      start = l1[idx].pageNumber;
      const computedEnd =
        l1[idx].endPage ??
        (l1[idx + 1] ? Math.max(start, l1[idx + 1].pageNumber - 1) : pageCount);
      // Cap single burst scan to 45 pages for smooth mobile memory headroom
      end = Math.min(pageCount, Math.max(start, Math.min(computedEnd, start + 44)));
    }

    setTopicScanProgress({ scanned: 0, total: Math.max(1, end - start + 1) });
    try {
      await scanSubjectTopicsForRange({
        session: activeSession,
        startPage: start,
        endPage: end,
        subjectConfig: activeSubject,
        signal: controller.signal,
        onPageHits: (p, hits) => {
          if (activeDocHashRef.current !== docHash) return;
          scannedTopicPagesRef.current.add(`${docHash}:${activeSubject.id}:${ruleVersion}:${p}`);
          setTopicHitsByPage((prev) => ({ ...prev, [p]: hits }));
        },
        onProgress: (scanned, total) => {
          if (activeDocHashRef.current === docHash) {
            setTopicScanProgress({ scanned, total });
          }
        },
      });
    } finally {
      if (topicScanAbortRef.current === controller) {
        topicScanAbortRef.current = null;
        setTopicScanProgress(null);
      }
    }
  }, [verifiedState?.toc, pageNumber, pageCount, activeSubject, ruleVersion]);

  const handleJumpToTopicHit = useCallback(
    (hit: DetectedTopicHit) => {
      jumpToPage(hit.pageNumber, true);
      setFocusedHitId(hit.id);
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
      focusTimerRef.current = window.setTimeout(() => {
        setFocusedHitId(null);
      }, 3600);
    },
    [jumpToPage],
  );

  const handleTapeTopicHit = useCallback(
    (hit: DetectedTopicHit) => {
      const boxes =
        hit.boxes.length > 0
          ? hit.boxes
          : [{ x: 0.16, y: 0.24, width: 0.34, height: 0.032 }];
      let minX = 1;
      let minY = 1;
      let maxX = 0;
      let maxY = 0;
      for (const b of boxes) {
        minX = Math.min(minX, b.x);
        minY = Math.min(minY, b.y);
        maxX = Math.max(maxX, b.x + b.width);
        maxY = Math.max(maxY, b.y + b.height);
      }
      const mask: OcclusionMask = {
        id: `mask-hit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        pageNumber: hit.pageNumber,
        x: minX,
        y: minY,
        width: Math.max(0.04, maxX - minX),
        height: Math.max(0.016, maxY - minY),
        rects: boxes,
        snappedToText: hit.boxes.length > 0,
        color:
          hit.priority === 'must-know'
            ? 'crimson'
            : hit.priority === 'high-yield'
              ? 'amber'
              : settings.defaultTapeColor,
        label: hit.matchedTerm,
        createdAt: Date.now(),
      };
      mutateStudyState((prev) => ({
        ...prev,
        occlusionMasks: [...prev.occlusionMasks, mask],
      }));
      if (hit.pageNumber !== pageNumber) {
        jumpToPage(hit.pageNumber, true);
      }
    },
    [mutateStudyState, settings.defaultTapeColor, pageNumber, jumpToPage],
  );

  const handleSaveHitAsCard = useCallback(
    (hit: DetectedTopicHit) => {
      const packId = `offline-${activeSubject.id}`;
      const card = buildFlashcardFromHit(hit, packId);
      mutateStudyState((prev) => {
        const existing = prev.studyPacks[packId];
        const existingCards = existing?.flashcards ?? [];
        const deduped = existingCards.some((c) => c.id === card.id)
          ? existingCards
          : [card, ...existingCards];
        const nextPack: ChapterStudyPack = existing
          ? {
              ...existing,
              flashcards: deduped,
              endPage: Math.max(existing.endPage, hit.pageNumber),
              generatedAt: Date.now(),
            }
          : {
              chapterId: packId,
              chapterTitle: `${activeSubject.shortName} · Saved Topic Cards`,
              subjectId: activeSubject.id,
              startPage: hit.pageNumber,
              endPage: hit.pageNumber,
              generatedAt: Date.now(),
              source: 'offline',
              flashcards: deduped,
              mcqs: [],
              tableDrills: [],
            };
        return {
          ...prev,
          studyPacks: {
            ...prev.studyPacks,
            [packId]: nextPack,
          },
        };
      });
    },
    [activeSubject.id, activeSubject.shortName, mutateStudyState],
  );

  const handleBuildOfflineDrillsFromHits = useCallback(
    (hits: DetectedTopicHit[], scopeLabel: string) => {
      if (hits.length === 0) return;
      const pages = hits.map((h) => h.pageNumber);
      const startPage = Math.min(...pages);
      const endPage = Math.max(...pages);
      const packId = `offline-${activeSubject.id}-${startPage}-${endPage}`;
      const pack = buildOfflineSubjectPack({
        chapterId: packId,
        chapterTitle: scopeLabel,
        startPage,
        endPage,
        subjectConfig: activeSubject,
        hits,
      });
      mutateStudyState((prev) => ({
        ...prev,
        studyPacks: {
          ...prev.studyPacks,
          [packId]: pack,
        },
      }));
      setGenerationInfo(
        `Offline ${activeSubject.shortName} deck ready: ${pack.flashcards.length} cards` +
          (pack.tableDrills.length > 0 ? ` + ${pack.tableDrills.length} table drill` : ''),
      );
      setSettingsOpen(false);
      setRightPanelTab('study');
      setRightPanelOpen(true);
    },
    [activeSubject, mutateStudyState],
  );

  const openRulesEditorFor = useCallback(
    (subjectId?: SubjectId) => {
      setRulesEditorSubjectId(subjectId ?? activeSubject.id);
      setRulesEditorOpen(true);
    },
    [activeSubject.id],
  );

  const currentPageTopicHitCount = (topicHitsByPage[pageNumber] ?? []).length;
  const showTopicHighlights = settings.showTopicHighlights !== false;

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full h-[100dvh] overflow-hidden flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      {/* Two-Row Function-Accurate Top Chrome (Document Tabs + Study/Tool/Panel Bar) */}
      <WorkspaceTopChrome
        documents={documents}
        openTabHashes={openTabHashes}
        activeDocHash={currentDocKey}
        libraryOpen={libraryOpen}
        settingsOpen={settingsOpen}
        onToggleLibrary={() => setLibraryOpen((v) => !v)}
        onToggleSettings={() => {
          setSettingsOpen((v) => !v);
        }}
        onSelectTab={(hash) => {
          if (hash !== activeDocHashRef.current) {
            void openDocumentByHash(hash);
          }
        }}
        onCloseTab={(hash) => void handleCloseTab(hash)}
        onImportPdf={handleImportPdf}
        pageNumber={pageNumber}
        pageCount={pageCount}
        tocPageOffset={tocPageOffset}
        pageLabels={pageLabels}
        zoom={zoom}
        fitMode={settings.fitMode ?? 'page'}
        onToggleFitMode={() => {
          setZoom(1);
          setSettings((s) => ({
            ...s,
            fitMode: s.fitMode === 'width' ? 'page' : 'width',
          }));
        }}
        onZoomIn={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
        onZoomOut={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
        onZoomReset={() => setZoom(1)}
        onJumpToPage={jumpToPage}
        canGoBack={navHistory.back.length > 0}
        canGoForward={navHistory.forward.length > 0}
        backTargetPage={navHistory.back[navHistory.back.length - 1]}
        forwardTargetPage={navHistory.forward[navHistory.forward.length - 1]}
        onGoBack={goBackHistory}
        onGoForward={goForwardHistory}
        filmstripOpen={filmstripOpen}
        onToggleFilmstrip={() => setFilmstripOpen((v) => !v)}
        highYieldDimmer={highYieldDimmer}
        onToggleHighYield={() => setHighYieldDimmer((v) => !v)}
        showTopicHighlights={showTopicHighlights}
        onToggleTopicHighlights={() =>
          setSettings((s) => ({
            ...s,
            showTopicHighlights: !(s.showTopicHighlights !== false),
          }))
        }
        pageTopicHitCount={currentPageTopicHitCount}
        snapPages={Boolean(settings.snapPages)}
        onToggleSnapPages={() => setSettings((s) => ({ ...s, snapPages: !s.snapPages }))}
        isCurrentBookmarked={isCurrentBookmarked}
        onToggleBookmark={handleToggleBookmark}
        canvasTool={canvasTool}
        onSelectCanvasTool={handleSelectCanvasTool}
        defaultTapeColor={settings.defaultTapeColor}
        onChangeDefaultTapeColor={(c: TapeColor) =>
          setSettings((s) => ({ ...s, defaultTapeColor: c }))
        }
        penColor={penColor}
        onChangePenColor={setPenColor}
        highlighterColor={highlighterColor}
        onChangeHighlighterColor={setHighlighterColor}
        canUndoStroke={currentPageStrokesCount > 0}
        onUndoStroke={handleUndoCurrentPageStroke}
        onAddQuickNote={handleAddQuickNote}
        onAddQuickMnemonic={handleAddQuickMnemonic}
        rightPanelOpen={rightPanelOpen && !settingsOpen}
        rightPanelTab={rightPanelTab}
        onSelectRightTab={(tab) => {
          setSettingsOpen(false);
          setRightPanelTab(tab);
          setRightPanelOpen(true);
        }}
        onToggleRightPanel={() => {
          setSettingsOpen(false);
          setRightPanelOpen((v) => !v);
        }}
        syncPanelToPage={settings.syncPanelToPage !== false}
        onToggleSyncPanel={() =>
          setSettings((s) => ({ ...s, syncPanelToPage: !(s.syncPanelToPage !== false) }))
        }
        revealAllTapes={revealAllTapes}
        onToggleRevealAllTapes={() => setRevealAllTapes((v) => !v)}
        hasAnyMasksOnPage={hasAnyMasksOnPage}
        markedCount={markedCount}
        dueCount={dueCount}
        subjectShortName={activeSubject.shortName}
      />

      {/* Main Responsive Split Workspace: 100% Native Fit across Phone, iPad & Desktop */}
      <div className="relative flex-1 min-h-0 w-full flex overflow-hidden">
        <LibraryDrawer
          open={libraryOpen}
          onClose={() => setLibraryOpen(false)}
          documents={documents}
          activeDocHash={currentDocKey}
          subjectMetrics={subjectMetrics}
          importing={importingPdf}
          importError={importError}
          lastDetectionNotice={lastDetectionNotice}
          onImportPdf={handleImportPdf}
          onSelectDocument={(hash) => {
            void openDocumentByHash(hash);
            if (window.innerWidth < 1024) setLibraryOpen(false);
          }}
          onDeleteDocument={handleDeleteDocument}
          onOverrideDocumentSubject={handleOverrideDocumentSubject}
          onLaunchMockExam={() => setMockOpen(true)}
          onActivateSubjectSprint={handleActivateSubjectSprint}
        />

        <PdfStudyCanvas
          session={session}
          stateDocHash={verifiedState?.docHash ?? null}
          pageNumber={pageNumber}
          jumpSeq={jumpSeq}
          pageCount={pageCount}
          tocPageOffset={tocPageOffset}
          pageLabels={pageLabels}
          zoom={zoom}
          pageAnalysis={pageAnalysis}
          toc={verifiedState?.toc ?? []}
          bookmarkedPages={verifiedState?.bookmarkedPages ?? []}
          theme={settings.theme}
          fitMode={settings.fitMode ?? 'page'}
          snapPages={Boolean(settings.snapPages)}
          filmstripOpen={filmstripOpen}
          onToggleFilmstrip={() => setFilmstripOpen((v) => !v)}
          annotationMode={annotationMode}
          annotationTool={annotationTool}
          penColor={penColor}
          highlighterColor={highlighterColor}
          penWidth={3}
          tapeMode={tapeMode}
          highYieldDimmer={highYieldDimmer}
          showTopicHighlights={showTopicHighlights}
          topicHitsByPage={topicHitsByPage}
          focusedHitId={focusedHitId}
          revealAllTapes={revealAllTapes}
          defaultTapeColor={settings.defaultTapeColor}
          strokes={verifiedState?.annotations.strokes ?? []}
          stickyNotes={verifiedState?.annotations.stickyNotes ?? []}
          mnemonics={verifiedState?.annotations.mnemonics ?? []}
          occlusionMasks={verifiedState?.occlusionMasks ?? []}
          pageSM2={verifiedState?.spacedRepetitionStats[`page:${pageNumber}`]}
          onToggleBookmark={handleToggleBookmark}
          onJumpToPage={jumpToPage}
          onSyncPageFromScroll={handleSyncPageFromScroll}
          onAddStroke={(stroke: InkStroke) =>
            mutateStudyState((prev) => ({
              ...prev,
              annotations: {
                ...prev.annotations,
                strokes: [...prev.annotations.strokes, stroke],
              },
            }))
          }
          onRemoveStroke={(strokeId: string) =>
            mutateStudyState((prev) => ({
              ...prev,
              annotations: {
                ...prev.annotations,
                strokes: prev.annotations.strokes.filter((s) => s.id !== strokeId),
              },
            }))
          }
          onUpdateStickyNote={(note: StickyNote) =>
            mutateStudyState((prev) => ({
              ...prev,
              annotations: {
                ...prev.annotations,
                stickyNotes: prev.annotations.stickyNotes.map((n) =>
                  n.id === note.id ? note : n,
                ),
              },
            }))
          }
          onDeleteStickyNote={(noteId: string) =>
            mutateStudyState((prev) => ({
              ...prev,
              annotations: {
                ...prev.annotations,
                stickyNotes: prev.annotations.stickyNotes.filter((n) => n.id !== noteId),
              },
            }))
          }
          onDeleteMnemonic={(cardId: string) =>
            mutateStudyState((prev) => ({
              ...prev,
              annotations: {
                ...prev.annotations,
                mnemonics: prev.annotations.mnemonics.filter((m) => m.id !== cardId),
              },
            }))
          }
          onAddMask={(mask: OcclusionMask) =>
            mutateStudyState((prev) => ({
              ...prev,
              occlusionMasks: [...prev.occlusionMasks, mask],
            }))
          }
          onDeleteMask={(maskId: string) =>
            mutateStudyState((prev) => ({
              ...prev,
              occlusionMasks: prev.occlusionMasks.filter((m) => m.id !== maskId),
            }))
          }
          onTapeTopicHit={handleTapeTopicHit}
          onSaveHitAsCard={handleSaveHitAsCard}
          onToggleRevealAll={() => setRevealAllTapes((v) => !v)}
          onRatePage={(rating: ReviewRating) =>
            mutateStudyState((prev) => {
              const key = `page:${pageNumber}`;
              return {
                ...prev,
                spacedRepetitionStats: {
                  ...prev.spacedRepetitionStats,
                  [key]: computeSM2Review(prev.spacedRepetitionStats[key], key, rating),
                },
              };
            })
          }
        />

        {/* Right Docked Panel: Settings Drawer OR Study/Chapters/Bookmarks Companion */}
        {settingsOpen ? (
          <SettingsExportDrawer
            key={`settings:${currentDocKey}`}
            open={true}
            onClose={() => setSettingsOpen(false)}
            settings={settings}
            onUpdateSettings={(next) => {
              if (next.fitMode !== settings.fitMode) {
                setZoom(1);
              }
              setSettings(next);
            }}
            activeDoc={activeDoc}
            studyState={verifiedState}
            onRestoreStudyState={(restored) => {
              const targetHash = activeDocHashRef.current;
              if (!targetHash) return;
              const sanitized = { ...restored, docHash: targetHash, updatedAt: Date.now() };
              setStudyState(sanitized);
              pendingSaveRef.current = sanitized;
              void flushPendingStudySave();
            }}
            onOpenRulesEditor={() => openRulesEditorFor(activeSubject.id)}
          />
        ) : (
          <RightStudyCompanion
            key={`companion:${currentDocKey}`}
            open={rightPanelOpen}
            tab={rightPanelTab}
            syncToPage={settings.syncPanelToPage !== false}
            pinned={settings.rightPanelPinned !== false}
            onClose={() => setRightPanelOpen(false)}
            currentPage={pageNumber}
            pageCount={pageCount}
            toc={verifiedState?.toc ?? []}
            tocPageOffset={tocPageOffset}
            pageLabels={pageLabels}
            reindexingToc={reindexingToc}
            onAdjustTocOffset={handleAdjustTocOffset}
            onReindexToc={() => void handleReindexToc()}
            indexingProgress={tocIndexingProgress}
            bookmarkedPages={verifiedState?.bookmarkedPages ?? []}
            occlusionMasks={verifiedState?.occlusionMasks ?? []}
            strokes={verifiedState?.annotations.strokes ?? []}
            stickyNotes={verifiedState?.annotations.stickyNotes ?? []}
            mnemonics={verifiedState?.annotations.mnemonics ?? []}
            onJumpToPage={jumpToPage}
            onToggleBookmarkForPage={handleToggleBookmarkForPage}
            activeSubject={activeSubject}
            detectionConfidence={activeDoc?.detectionConfidence}
            detectedKeywords={activeDoc?.detectedKeywords}
            topicHitsByPage={topicHitsByPage}
            topicScanProgress={topicScanProgress}
            focusedHitId={focusedHitId}
            onChangeSubject={(nextSubjId) => {
              if (activeDoc) {
                void handleOverrideDocumentSubject(activeDoc.hash, nextSubjId);
              }
            }}
            onOpenRulesEditor={openRulesEditorFor}
            onScanCurrentChapterTopics={() => void handleScanCurrentChapterTopics()}
            onBuildOfflineDrillsFromHits={handleBuildOfflineDrillsFromHits}
            onJumpToTopicHit={handleJumpToTopicHit}
            onTapeTopicHit={handleTapeTopicHit}
            onSaveHitAsCard={handleSaveHitAsCard}
            sprintMode={sprintMode}
            onToggleSprintMode={handleToggleSprintMode}
            onLaunchMockExam={() => setMockOpen(true)}
            studyPacks={verifiedState?.studyPacks ?? {}}
            sm2Stats={verifiedState?.spacedRepetitionStats ?? {}}
            mcqProgress={verifiedState?.mcqProgress ?? {}}
            generating={generatingPack}
            generationInfo={generationInfo}
            generationError={generationError}
            onGenerateChapterPack={handleGenerateChapterPack}
            onImportStudyPack={(pack: ChapterStudyPack) =>
              mutateStudyState((prev) => ({
                ...prev,
                studyPacks: {
                  ...prev.studyPacks,
                  [pack.chapterId]: pack,
                },
              }))
            }
            onRateFlashcard={(cardId: string, rating: ReviewRating) =>
              mutateStudyState((prev) => {
                const key = `card:${cardId}`;
                return {
                  ...prev,
                  spacedRepetitionStats: {
                    ...prev.spacedRepetitionStats,
                    [key]: computeSM2Review(prev.spacedRepetitionStats[key], key, rating),
                  },
                };
              })
            }
            onRecordMCQAnswer={(mcqId: string, selectedIndex: number, isCorrect: boolean) =>
              mutateStudyState((prev) => {
                const existing = prev.mcqProgress[mcqId];
                return {
                  ...prev,
                  mcqProgress: {
                    ...prev.mcqProgress,
                    [mcqId]: {
                      mcqId,
                      selectedIndex,
                      isCorrect,
                      bookmarked: existing?.bookmarked ?? false,
                      attempts: (existing?.attempts ?? 0) + 1,
                      updatedAt: Date.now(),
                    },
                  },
                };
              })
            }
            onToggleMCQBookmark={(mcqId: string) =>
              mutateStudyState((prev) => {
                const existing = prev.mcqProgress[mcqId];
                return {
                  ...prev,
                  mcqProgress: {
                    ...prev.mcqProgress,
                    [mcqId]: {
                      mcqId,
                      selectedIndex: existing?.selectedIndex ?? null,
                      isCorrect: existing?.isCorrect ?? null,
                      bookmarked: !(existing?.bookmarked ?? false),
                      attempts: existing?.attempts ?? 0,
                      updatedAt: Date.now(),
                    },
                  },
                };
              })
            }
          />
        )}
      </div>

      {/* Full-Screen 5-Section NEET PG Timed Mock Simulator */}
      <NeetMockSimulator
        open={mockOpen}
        onClose={() => setMockOpen(false)}
        userMcqs={allUserMcqs}
        onRecordMockResults={handleRecordMockResults}
      />

      {/* Editable 19-Subject High-Yield Detection Rules Modal */}
      <SubjectRulesEditorModal
        open={rulesEditorOpen}
        initialSubjectId={rulesEditorSubjectId}
        currentPageNumber={pageNumber}
        currentPageText={pageAnalysis.rawText}
        onClose={() => setRulesEditorOpen(false)}
        onRulesSaved={() => {
          setFocusedHitId(null);
        }}
      />
    </div>
  );
}
