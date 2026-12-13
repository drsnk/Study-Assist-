import type {
  ChapterStudyPack,
  ClinicalMCQ,
  FlashcardItem,
  FullStudyExportPayload,
  WorkbookDocumentMeta,
  WorkbookStudyState,
} from '../types/workbook';

const SHORTHAND_RULES: Array<[RegExp, string]> = [
  [/\bm\/c\b/gi, 'most common'],
  [/\bd\/t\b/gi, 'due to'],
  [/\ba\/w\b/gi, 'associated with'],
  [/\bc\/i\b/gi, 'contraindicated in'],
  [/\bs\/e\b/gi, 'side effects'],
  [/\bDOC\b/g, 'Drug of Choice'],
  [/\bIOC\b/g, 'Investigation of Choice'],
  [/\bTOC\b/g, 'Treatment of Choice'],
  [/\bc\/f\b/gi, 'clinical features'],
  [/\bt\/t\b/gi, 'treatment'],
  [/\br\/o\b/gi, 'rule out'],
  [/\bb\/w\b/gi, 'between'],
  [/\bpts?\b/gi, 'patients'],
  [/\bRx\b/g, 'prescription/therapy'],
  [/\bDx\b/g, 'diagnosis'],
  [/\bHx\b/g, 'history'],
  [/↑/g, 'increases '],
  [/↓/g, 'decreases '],
  [/⊖/g, 'inhibits '],
  [/⊕/g, 'activates '],
  [/→/g, ' leads to '],
  [/↔/g, ' reversible equilibrium with '],
];

/**
 * Strips Marrow workbook cover/instruction boilerplate, running headers ("Active space"),
 * page footers, and HH:MM:SS video timestamps, while expanding medical shorthand.
 */
export function preprocessWorkbookText(rawPages: string[]): {
  cleanedText: string;
  strippedLinesCount: number;
  expandedShorthandsCount: number;
} {
  let strippedLinesCount = 0;
  let expandedShorthandsCount = 0;

  const cleanedPages = rawPages
    .map((pageText) => {
      // Skip likely cover or instruction pages
      if (
        /how to use this workbook|table of contents|all rights reserved|world of revision\s*edition/i.test(
          pageText,
        ) &&
        pageText.length < 700
      ) {
        strippedLinesCount += pageText.split('\n').length;
        return '';
      }

      const lines = pageText.split(/\r?\n/);
      const kept: string[] = [];

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        // Strip Active Space column headers & running footers
        if (
          /^-*\s*active\s*space\s*-*$/i.test(trimmed) ||
          /^(marrow|world of revision|revision notes|page\s*\d+|\d+\s*\/\s*\d+)$/i.test(
            trimmed,
          ) ||
          /^©|^www\.|^https?:\/\//i.test(trimmed)
        ) {
          strippedLinesCount += 1;
          continue;
        }

        // Remove embedded HH:MM:SS timestamps
        let processed = trimmed.replace(/\b\d{1,2}:\d{2}:\d{2}\b\s*[-–—|:]?\s*/g, () => {
          strippedLinesCount += 1;
          return '';
        });

        // Expand medical shorthand
        for (const [pattern, replacement] of SHORTHAND_RULES) {
          processed = processed.replace(pattern, () => {
            expandedShorthandsCount += 1;
            return replacement;
          });
        }

        const normalized = processed.replace(/\s{2,}/g, ' ').trim();
        if (normalized) {
          kept.push(normalized);
        }
      }

      return kept.join('\n');
    })
    .filter(Boolean);

  return {
    cleanedText: cleanedPages.join('\n\n'),
    strippedLinesCount,
    expandedShorthandsCount,
  };
}

function escapeCsvCell(value: string): string {
  const withBr = value
    .replace(/\r\n/g, '\n')
    .replace(/\n/g, '<br>')
    .trim();
  const escaped = withBr.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Generates an Anki-ready UTF-8 CSV with strictly 3 columns: Front, Back, Tags.
 * No header row, <br> line breaks, space-separated tags.
 */
export function buildAnkiCsv(cards: FlashcardItem[]): string {
  const rows = cards.map((card) => {
    const front = escapeCsvCell(card.front);
    const back = escapeCsvCell(card.back);
    const tags = escapeCsvCell(
      card.tags.map((t) => t.trim().replace(/\s+/g, '_')).join(' '),
    );
    return `${front},${back},${tags}`;
  });
  return '\uFEFF' + rows.join('\n');
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Immediately release object URL for WebKit memory hygiene
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportStudyStateJson(
  doc: WorkbookDocumentMeta,
  state: WorkbookStudyState,
): void {
  const payload: FullStudyExportPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    document: {
      hash: doc.hash,
      title: doc.title,
      fileName: doc.fileName,
      pageCount: doc.pageCount,
      subjectId: doc.subjectId,
      tier: doc.tier,
    },
    state,
  };
  const safeName = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  triggerDownload(
    `${safeName || 'workbook'}-foliomed-backup.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8',
  );
}

export function validateImportedStudyPack(
  json: unknown,
  fallbackChapterId: string,
  fallbackChapterTitle: string,
  startPage: number,
  endPage: number,
): ChapterStudyPack {
  const obj = json as Record<string, unknown>;
  if (!obj || typeof obj !== 'object') {
    throw new Error('Invalid JSON structure for study pack.');
  }

  const rawCards = Array.isArray(obj.flashcards) ? obj.flashcards : [];
  const rawMcqs = Array.isArray(obj.mcqs) ? obj.mcqs : [];
  const rawTables = Array.isArray(obj.tableDrills) ? obj.tableDrills : [];

  if (rawCards.length === 0 && rawMcqs.length === 0 && rawTables.length === 0) {
    throw new Error('Study pack must contain flashcards, mcqs, or tableDrills.');
  }

  const chapterId =
    typeof obj.chapterId === 'string' && obj.chapterId.trim()
      ? obj.chapterId
      : fallbackChapterId;

  const flashcards = rawCards.map((c: Record<string, unknown>, idx: number) => ({
    id: typeof c.id === 'string' ? c.id : `imp-fc-${Date.now()}-${idx}`,
    chapterId,
    type: (c.type === 'cloze' ? 'cloze' : 'qa') as 'qa' | 'cloze',
    front: String(c.front ?? ''),
    back: String(c.back ?? ''),
    tags: Array.isArray(c.tags) ? c.tags.map(String) : ['Imported'],
    pageRef: typeof c.pageRef === 'number' ? c.pageRef : startPage,
    isRedIcon: Boolean(c.isRedIcon),
    isSpotter: Boolean(c.isSpotter),
  }));

  const mcqs = rawMcqs.map((m: Record<string, unknown>, idx: number) => {
    const opts = Array.isArray(m.options) ? m.options.map(String) : [];
    const padded: [string, string, string, string] = [
      opts[0] ?? 'Option A',
      opts[1] ?? 'Option B',
      opts[2] ?? 'Option C',
      opts[3] ?? 'Option D',
    ];
    return {
      id: typeof m.id === 'string' ? m.id : `imp-mcq-${Date.now()}-${idx}`,
      chapterId,
      vignette: String(m.vignette ?? ''),
      options: padded,
      correctIndex:
        typeof m.correctIndex === 'number' && m.correctIndex >= 0 && m.correctIndex <= 3
          ? m.correctIndex
          : 0,
      explanation: String(m.explanation ?? ''),
      highYieldPearl: String(m.highYieldPearl ?? ''),
      pageRef: typeof m.pageRef === 'number' ? m.pageRef : startPage,
      subjectTag: typeof m.subjectTag === 'string' ? m.subjectTag : 'Clinical',
      subjectId: typeof m.subjectId === 'string' ? (m.subjectId as ClinicalMCQ['subjectId']) : undefined,
      isRedIcon: Boolean(m.isRedIcon),
    };
  });

  const tableDrills = rawTables.map((t: Record<string, unknown>, idx: number) => {
    const columns = Array.isArray(t.columns) ? t.columns.map(String) : ['Feature', 'Value'];
    const rows = Array.isArray(t.rows)
      ? (t.rows as unknown[]).map((r) => (Array.isArray(r) ? r.map(String) : []))
      : [];
    const maskedCells = Array.isArray(t.maskedCells)
      ? (t.maskedCells as Array<{ row: number; col: number }>)
      : rows.flatMap((r, rowIdx) =>
          r.slice(1).map((_, colOffset) => ({ row: rowIdx, col: colOffset + 1 })),
        );
    return {
      id: typeof t.id === 'string' ? t.id : `imp-tbl-${Date.now()}-${idx}`,
      chapterId,
      title: String(t.title ?? 'Comparison Table Drill'),
      columns,
      rows,
      maskedCells,
      pageRef: typeof t.pageRef === 'number' ? t.pageRef : startPage,
    };
  });

  return {
    chapterId,
    chapterTitle:
      typeof obj.chapterTitle === 'string' && obj.chapterTitle.trim()
        ? obj.chapterTitle
        : fallbackChapterTitle,
    startPage: typeof obj.startPage === 'number' ? obj.startPage : startPage,
    endPage: typeof obj.endPage === 'number' ? obj.endPage : endPage,
    generatedAt: Date.now(),
    source: 'imported',
    flashcards,
    mcqs,
    tableDrills,
  };
}
