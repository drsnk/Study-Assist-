import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  HighYieldRegion,
  PageAnalysis,
  TextBox,
  TocEntry,
} from '../types/workbook';
import {
  SAMPLE_DOC_HASH,
  SAMPLE_PAGE_ANALYSES,
} from '../data/sampleWorkbook';

// Configure PDF.js worker bundled locally via Vite (no external CDN dependency)
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface LoadedPdfSession {
  docHash: string;
  isSample: boolean;
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  loadingTask?: pdfjsLib.PDFDocumentLoadingTask | null;
  pageCount: number;
  objectUrl: string | null;
}

const HIGH_YIELD_PATTERNS: Array<{
  regex: RegExp;
  kind: HighYieldRegion['kind'];
}> = [
  { regex: /\b(DOC|Drug of Choice|IOC|TOC)\b/i, kind: 'doc' },
  { regex: /\b(c\/i|contraindicat\w*)\b/i, kind: 'ci' },
  { regex: /\b(s\/e|side effect|adverse|toxicity)\b/i, kind: 'se' },
  { regex: /\b(mnemonic|remember|trick)\b/i, kind: 'mnemonic' },
  { regex: /(t1\/2|Vd|AUC|EC50|Emax|Css|LD\s*=|MD\s*=)/i, kind: 'formula' },
  { regex: /\b(high[\s-]?yield|m\/c|most common|imp|repeat|gold standard)\b/i, kind: 'capsule' },
];

const TIMESTAMP_REGEX = /\b(\d{1,2}:\d{2}:\d{2})\b/;

export async function openPdfFromBlob(
  docHash: string,
  blob: Blob,
): Promise<LoadedPdfSession> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const loadingTask = pdfjsLib.getDocument({
      url: objectUrl,
      cMapPacked: true,
      disableAutoFetch: true,
      disableStream: false,
      // Cap decoded image memory per image to keep iPadOS WebKit stable on 1000+ page PDFs
      maxImageSize: 4096 * 4096,
    });
    const pdfDoc = await loadingTask.promise;
    return {
      docHash,
      isSample: false,
      pdfDoc,
      loadingTask,
      pageCount: pdfDoc.numPages,
      objectUrl,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Strictly destroys PDF.js session & revokes object URL to prevent iPadOS WebKit memory crashes.
 */
export async function disposePdfSession(session: LoadedPdfSession | null): Promise<void> {
  if (!session) return;
  if (session.pdfDoc) {
    try {
      await session.pdfDoc.cleanup(true);
    } catch {
      // Ignore cleanup errors
    }
  }
  if (session.loadingTask) {
    try {
      await session.loadingTask.destroy();
    } catch {
      // Ignore already destroyed tasks
    }
  }
  if (session.objectUrl) {
    URL.revokeObjectURL(session.objectUrl);
  }
}

/**
 * Explicitly zeros canvas backing store to immediately reclaim GPU/WebKit RAM.
 */
export function destroyCanvasBuffer(canvas: HTMLCanvasElement | null): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  canvas.width = 0;
  canvas.height = 0;
}

interface TextItemLike {
  str?: string;
  transform?: number[];
  width?: number;
  height?: number;
}

const pageTextBoxCache = new Map<string, TextBox[]>();
const MAX_TEXTBOX_CACHE_PAGES = 24;

export function clearTextBoxCache(): void {
  pageTextBoxCache.clear();
}

function charVisualWeight(ch: string): number {
  if (ch === ' ') return 0.44;
  if (/[ilI1.,:;'!|()[\]]/.test(ch)) return 0.46;
  if (/[fjrt\-/]/.test(ch)) return 0.64;
  if (/[mwMW@%]/.test(ch)) return 1.38;
  if (/[A-Z0-9]/.test(ch)) return 1.12;
  return 1.0;
}

/**
 * Extracts exact normalized [0..1] word-level bounding boxes in PDF viewport coordinates.
 * Uses pdfjsLib.Util.transform(viewport.transform, item.transform) so page rotation
 * (0/90/180/270 deg), CropBox, and scaled text matrices map 1:1 onto the rendered canvas.
 */
export async function extractPageTextBoxes(
  session: LoadedPdfSession,
  pageNumber: number,
): Promise<TextBox[]> {
  if (session.isSample || !session.pdfDoc) return [];
  const cacheKey = `${session.docHash}:${pageNumber}`;
  const cached = pageTextBoxCache.get(cacheKey);
  if (cached) return cached;

  const safePage = Math.min(Math.max(1, pageNumber), session.pageCount);
  const page = await session.pdfDoc.getPage(safePage);
  try {
    const viewport = page.getViewport({ scale: 1 });
    const vpW = Math.max(1, viewport.width);
    const vpH = Math.max(1, viewport.height);
    const textContent = await page.getTextContent();
    const items = textContent.items as TextItemLike[];
    const boxes: TextBox[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const rawStr = item.str ?? '';
      if (!rawStr.trim() || !item.transform || item.transform.length < 6) continue;

      // Exact PDF-to-viewport matrix transform (accounts for CropBox, MediaBox & page rotation)
      const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
      const fontHeight =
        Math.hypot(tx[2], tx[3]) ||
        Math.hypot(tx[0], tx[1]) ||
        Math.abs(item.height ?? 0) ||
        10;
      const angle = Math.atan2(tx[1], tx[0]);
      const runWidthPx = Math.max(
        fontHeight * 0.35,
        Math.abs(item.width ?? 0) * viewport.scale,
      );

      // Horizontal text run (normal 0 deg or flipped 180 deg)
      if (Math.abs(Math.sin(angle)) < 0.25) {
        const ascent = fontHeight * 0.84;
        const descent = fontHeight * 0.2;
        const topPx = tx[5] - ascent;
        const heightPx = Math.max(2, ascent + descent);
        const startX = tx[0] < 0 ? tx[4] - runWidthPx : tx[4];

        // Split multi-word runs into proportional word boxes for surgical word/phrase masking
        const weights: number[] = [];
        let totalWeight = 0;
        for (let c = 0; c < rawStr.length; c++) {
          const w = charVisualWeight(rawStr[c]);
          weights.push(w);
          totalWeight += w;
        }
        if (totalWeight <= 0) continue;

        const tokenRegex = /\S+/g;
        let match: RegExpExecArray | null;
        while ((match = tokenRegex.exec(rawStr)) !== null) {
          const word = match[0];
          let prefixW = 0;
          for (let c = 0; c < match.index; c++) prefixW += weights[c];
          let wordW = 0;
          for (let c = match.index; c < match.index + word.length; c++) wordW += weights[c];

          const wordLeftPx = startX + (prefixW / totalWeight) * runWidthPx;
          const wordWidthPx = Math.max(2, (wordW / totalWeight) * runWidthPx);

          const x = Math.max(0, Math.min(1, wordLeftPx / vpW));
          const y = Math.max(0, Math.min(1, topPx / vpH));
          const width = Math.min(1 - x, wordWidthPx / vpW);
          const height = Math.min(1 - y, heightPx / vpH);

          if (width > 0.001 && height > 0.001) {
            boxes.push({ x, y, width, height, text: word });
          }
        }
      } else {
        // Rotated text (90/270 deg axis labels or rotated tables): compute exact 4-corner AABB
        const dx = Math.cos(angle) * runWidthPx;
        const dy = Math.sin(angle) * runWidthPx;
        const nx = Math.sin(angle) * fontHeight;
        const ny = -Math.cos(angle) * fontHeight;
        const xs = [tx[4], tx[4] + dx, tx[4] + nx, tx[4] + dx + nx];
        const ys = [tx[5], tx[5] + dy, tx[5] + ny, tx[5] + dy + ny];
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);

        const x = Math.max(0, Math.min(1, minX / vpW));
        const y = Math.max(0, Math.min(1, minY / vpH));
        const width = Math.min(1 - x, (maxX - minX) / vpW);
        const height = Math.min(1 - y, (maxY - minY) / vpH);

        if (width > 0.001 && height > 0.001) {
          boxes.push({ x, y, width, height, text: rawStr.trim() });
        }
      }
    }

    if (pageTextBoxCache.size >= MAX_TEXTBOX_CACHE_PAGES) {
      const oldest = pageTextBoxCache.keys().next().value;
      if (oldest) pageTextBoxCache.delete(oldest);
    }
    pageTextBoxCache.set(cacheKey, boxes);
    return boxes;
  } finally {
    page.cleanup();
  }
}

/**
 * Analyzes a PDF page's text geometry via page.getTextContent():
 * 1. Extracts HH:MM:SS video timestamps
 * 2. Extracts normalized bounding boxes of High-Yield markers (DOC, c/i, s/e, formulas, mnemonics)
 */
export async function analyzePdfPage(
  session: LoadedPdfSession,
  pageNumber: number,
): Promise<PageAnalysis> {
  if (session.isSample || session.docHash === SAMPLE_DOC_HASH || !session.pdfDoc) {
    return (
      SAMPLE_PAGE_ANALYSES[pageNumber] ?? {
        pageNumber,
        timestamps: [],
        highYieldRegions: [],
        rawText: '',
      }
    );
  }

  const page = await session.pdfDoc.getPage(pageNumber);
  try {
    const viewport = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();
    const items = textContent.items as TextItemLike[];

    const timestamps: Array<{ time: string; label: string }> = [];
    const highYieldRegions: HighYieldRegion[] = [];
    const rawLines: string[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const str = (item.str ?? '').trim();
      if (!str || !item.transform) continue;

      rawLines.push(str);

      const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
      const fontHeight =
        Math.hypot(tx[2], tx[3]) ||
        Math.hypot(tx[0], tx[1]) ||
        Math.abs(item.height ?? 0) ||
        12;
      const xNorm = Math.max(0, Math.min(1, tx[4] / Math.max(1, viewport.width)));
      const itemW = Math.max(0.06, ((item.width ?? 40) * viewport.scale) / Math.max(1, viewport.width));
      const itemH = Math.max(0.022, fontHeight / Math.max(1, viewport.height));
      const yTopNorm = Math.max(0, Math.min(1, (tx[5] - fontHeight * 0.85) / Math.max(1, viewport.height)));

      const tsMatch = str.match(TIMESTAMP_REGEX);
      if (tsMatch) {
        const nextSnippet = items
          .slice(i + 1, i + 5)
          .map((t) => (t.str ?? '').trim())
          .filter(Boolean)
          .join(' ')
          .slice(0, 72);
        timestamps.push({
          time: tsMatch[1],
          label: nextSnippet || `Lecture marker on p.${pageNumber}`,
        });
      }

      for (const rule of HIGH_YIELD_PATTERNS) {
        if (rule.regex.test(str)) {
          const rx = Math.max(0.02, xNorm - 0.02);
          const rw = Math.min(0.96 - rx, Math.max(itemW + 0.28, 0.36));
          const ry = Math.max(0.02, yTopNorm - 0.01);
          const rh = Math.min(0.96 - ry, Math.max(itemH * 2.2, 0.042));
          highYieldRegions.push({
            id: `hy-${pageNumber}-${i}`,
            x: rx,
            y: ry,
            width: rw,
            height: rh,
            kind: rule.kind,
            snippet: str.slice(0, 80),
          });
          break;
        }
      }
    }

    return {
      pageNumber,
      timestamps,
      highYieldRegions: mergeNearbyRegions(highYieldRegions),
      rawText: rawLines.join('\n'),
    };
  } finally {
    page.cleanup();
  }
}

function mergeNearbyRegions(regions: HighYieldRegion[]): HighYieldRegion[] {
  if (regions.length <= 1) return regions;
  const sorted = [...regions].sort((a, b) => a.y - b.y);
  const merged: HighYieldRegion[] = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && Math.abs(last.y - r.y) < 0.032 && Math.abs(last.x - r.x) < 0.35) {
      const minX = Math.min(last.x, r.x);
      const minY = Math.min(last.y, r.y);
      const maxX = Math.max(last.x + last.width, r.x + r.width);
      const maxY = Math.max(last.y + last.height, r.y + r.height);
      last.x = minX;
      last.y = minY;
      last.width = maxX - minX;
      last.height = maxY - minY;
    } else {
      merged.push({ ...r });
    }
  }
  return merged.slice(0, 14);
}

export const CURRENT_TOC_VERSION = 2;

export interface DocumentPageIndex {
  toc: TocEntry[];
  pageOffset: number;
  pageLabels?: string[];
  hasRealToc: boolean;
}

const ROMAN_VALUES: Array<[number, string]> = [
  [100, 'c'],
  [90, 'xc'],
  [50, 'l'],
  [40, 'xl'],
  [10, 'x'],
  [9, 'ix'],
  [5, 'v'],
  [4, 'iv'],
  [1, 'i'],
];

export function toRomanLower(n: number): string {
  if (n <= 0 || n > 399) return String(n);
  let rem = n;
  let out = '';
  for (const [val, sym] of ROMAN_VALUES) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

export function buildPageLabelsFromOffset(pageCount: number, offset: number): string[] {
  const labels: string[] = [];
  for (let p = 1; p <= pageCount; p++) {
    const printed = p - offset;
    if (printed >= 1) {
      labels.push(String(printed));
    } else if (p === 1 && offset >= 2) {
      labels.push('Cover');
    } else {
      labels.push(toRomanLower(p));
    }
  }
  return labels;
}

/**
 * Returns the TOC-accurate displayed page label for a given 1-based PDF page.
 */
export function getDisplayPageLabel(
  pdfPage: number,
  pageOffset = 0,
  pageLabels?: string[],
): string {
  if (pageLabels && pdfPage >= 1 && pdfPage <= pageLabels.length) {
    const lbl = pageLabels[pdfPage - 1]?.trim();
    if (lbl) return lbl;
  }
  if (pageOffset !== 0) {
    const printed = pdfPage - pageOffset;
    if (printed >= 1) return String(printed);
    if (pdfPage === 1 && pageOffset >= 2) return 'Cover';
    return toRomanLower(pdfPage);
  }
  return String(pdfPage);
}

/**
 * Resolves user-typed page input (printed book page, Roman front-matter numeral, or `#pdfPage`)
 * to the exact 1-based PDF page index.
 */
export function resolvePageInputToPdfPage(
  rawInput: string,
  pageCount: number,
  pageOffset = 0,
  pageLabels?: string[],
): number | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Explicit raw PDF page override with `#` prefix (e.g., `#12`)
  if (trimmed.startsWith('#')) {
    const rawNum = parseInt(trimmed.slice(1), 10);
    if (!Number.isNaN(rawNum)) {
      return Math.min(Math.max(1, rawNum), pageCount);
    }
  }

  // Exact match against PDF / TOC pageLabels first (handles Roman numerals, Cover, A-1, printed numbers)
  if (pageLabels && pageLabels.length === pageCount) {
    const lower = trimmed.toLowerCase();
    const exactIdx = pageLabels.findIndex((lbl) => lbl.trim().toLowerCase() === lower);
    if (exactIdx !== -1) {
      return exactIdx + 1;
    }
  }

  // Numeric printed page -> apply calibrated TOC page offset
  const num = parseInt(trimmed, 10);
  if (!Number.isNaN(num)) {
    const targetPdf = pageOffset !== 0 ? num + pageOffset : num;
    return Math.min(Math.max(1, targetPdf), pageCount);
  }

  return null;
}

function attachChapterEndPages(entries: TocEntry[], totalPages: number): TocEntry[] {
  const level1Indices: number[] = [];
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].level === 1) level1Indices.push(i);
  }
  return entries.map((entry, idx) => {
    if (entry.level !== 1) return entry;
    const pos = level1Indices.indexOf(idx);
    const nextIdx = pos !== -1 && pos + 1 < level1Indices.length ? level1Indices[pos + 1] : -1;
    const nextStart = nextIdx !== -1 ? entries[nextIdx].pageNumber : totalPages + 1;
    const computedEnd = Math.max(entry.pageNumber, Math.min(totalPages, nextStart - 1));
    return { ...entry, endPage: computedEnd };
  });
}

/**
 * Re-aligns printed-TOC entries when the user adjusts the book-page offset manually.
 */
export function applyTocOffsetShift(
  toc: TocEntry[],
  pageCount: number,
  oldOffset: number,
  newOffset: number,
): TocEntry[] {
  const delta = newOffset - oldOffset;
  if (delta === 0) return toc;
  const shifted = toc.map((entry) => {
    // Only shift printed-TOC items (native PDF outline & timestamp items are already anchored to exact PDF pages)
    if (entry.id.startsWith('toc-')) {
      const printedNum = entry.printedPage ? parseInt(entry.printedPage, 10) : NaN;
      const nextPdf = !Number.isNaN(printedNum)
        ? Math.min(pageCount, Math.max(1, printedNum + newOffset))
        : Math.min(pageCount, Math.max(1, entry.pageNumber + delta));
      return { ...entry, pageNumber: nextPdf };
    }
    if (entry.id.startsWith('outline-')) {
      return {
        ...entry,
        printedPage: getDisplayPageLabel(entry.pageNumber, newOffset),
      };
    }
    return entry;
  });
  return attachChapterEndPages(shifted, pageCount);
}

interface PositionedToken {
  str: string;
  x: number;
  xEnd: number;
  y: number;
  fontH: number;
}

interface ParsedPrintedTocCandidate {
  tocPdfPage: number;
  title: string;
  printedPage: number;
  printedLabel: string;
  level: 1 | 2;
  exactPdfPage?: number;
}

function normalizeWordsForMatch(str: string): string[] {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !/^(chapter|unit|section|part|module|table|contents|page|topic)$/.test(w));
}

/**
 * Groups viewport-transformed text items into clean visual lines (supporting 1-col & 2-col TOC pages).
 */
function groupTokensIntoTocLines(
  items: TextItemLike[],
  viewport: { width: number; height: number; scale: number; transform: number[] },
): Array<{ text: string; x: number; xEnd: number; y: number; fontH: number; tokens: PositionedToken[] }> {
  const vpW = Math.max(1, viewport.width);
  const vpH = Math.max(1, viewport.height);
  const tokens: PositionedToken[] = [];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const str = (it.str ?? '').trim();
    if (!str || !it.transform || it.transform.length < 6) continue;
    const tx = pdfjsLib.Util.transform(viewport.transform, it.transform);
    const fontH =
      Math.hypot(tx[2], tx[3]) ||
      Math.hypot(tx[0], tx[1]) ||
      Math.abs(it.height ?? 0) ||
      10;
    const y = tx[5];
    // Skip running header/footer bands (top 4% and bottom 4.5%)
    if (y < vpH * 0.04 || y > vpH * 0.955) continue;
    const w = Math.max(fontH * 0.3, Math.abs(it.width ?? 0) * viewport.scale);
    const x = tx[0] < 0 ? tx[4] - w : tx[4];
    tokens.push({ str, x, xEnd: x + w, y, fontH });
  }

  if (tokens.length === 0) return [];

  // Detect 2-column TOC page (substantial items cleanly on left <47% and right >53%, few crossing mid-gutter)
  let leftColCount = 0;
  let rightColCount = 0;
  let crossingCenter = 0;
  for (const t of tokens) {
    if (t.xEnd < vpW * 0.48) leftColCount++;
    else if (t.x > vpW * 0.52) rightColCount++;
    else if (t.x < vpW * 0.46 && t.xEnd > vpW * 0.54) crossingCenter++;
  }
  const isTwoCol = leftColCount >= 12 && rightColCount >= 12 && crossingCenter <= 4;

  const buildLines = (subset: PositionedToken[]) => {
    const sorted = [...subset].sort((a, b) => a.y - b.y || a.x - b.x);
    const rows: PositionedToken[][] = [];
    for (const tok of sorted) {
      let target: PositionedToken[] | null = null;
      for (let r = rows.length - 1; r >= Math.max(0, rows.length - 4); r--) {
        const ref = rows[r][0];
        if (Math.abs(tok.y - ref.y) <= Math.max(ref.fontH * 0.58, 4.2)) {
          target = rows[r];
          break;
        }
      }
      if (target) target.push(tok);
      else rows.push([tok]);
    }

    return rows.map((row) => {
      row.sort((a, b) => a.x - b.x);
      let text = '';
      for (let i = 0; i < row.length; i++) {
        if (i > 0) {
          const gap = row[i].x - row[i - 1].xEnd;
          text += gap > row[i].fontH * 1.1 ? '   ' : ' ';
        }
        text += row[i].str;
      }
      return {
        text: text.trim(),
        x: row[0].x,
        xEnd: row[row.length - 1].xEnd,
        y: row.reduce((sum, t) => sum + t.y, 0) / row.length,
        fontH: row.reduce((sum, t) => sum + t.fontH, 0) / row.length,
        tokens: row,
      };
    });
  };

  if (isTwoCol) {
    const leftTokens = tokens.filter((t) => (t.x + t.xEnd) * 0.5 <= vpW * 0.5);
    const rightTokens = tokens.filter((t) => (t.x + t.xEnd) * 0.5 > vpW * 0.5);
    return [...buildLines(leftTokens), ...buildLines(rightTokens)];
  }
  return buildLines(tokens);
}

/**
 * Parses a single visual TOC line into `{ title, printedPage }` if it represents a real TOC row.
 */
function parseTocVisualLine(
  line: { text: string; x: number; xEnd: number; y: number; fontH: number; tokens: PositionedToken[] },
  totalPages: number,
  colBaseX: number,
): { title: string; printedPage: number; level: 1 | 2 } | null {
  const raw = line.text.trim();
  if (raw.length < 4) return null;

  // Reject pure headers like "Page", "Table of Contents", "Sr. No."
  if (/^(table\s+of\s+contents|contents|index|page\s*no\.?|sr\.?\s*no\.?)$/i.test(raw)) {
    return null;
  }

  // Pattern 1: Dot/dash leaders: "1. General Pharmacology ........ 12" or "Cardiac Drugs --- 45"
  let titlePart = '';
  let pageStr = '';

  const leaderMatch = raw.match(/^(.{2,95}?)\s*[.\-·_…]{2,}\s*(\d{1,4})\s*$/);
  if (leaderMatch) {
    titlePart = leaderMatch[1].trim();
    pageStr = leaderMatch[2];
  } else {
    // Pattern 2: Tabular / right-aligned trailing page number on the same line
    // Requires either a visual column gap >= 1.1*fontH before the final numeric token, OR >= 2 spaces
    const lastTok = line.tokens[line.tokens.length - 1];
    const prevTok = line.tokens.length >= 2 ? line.tokens[line.tokens.length - 2] : null;
    const trailingNumMatch = raw.match(/^(.{2,95}?)\s+(\d{1,4})\s*$/);
    if (trailingNumMatch && lastTok && /^\d{1,4}$/.test(lastTok.str)) {
      const gapPx = prevTok ? lastTok.x - prevTok.xEnd : 0;
      const hasTabularGap = gapPx >= line.fontH * 0.9 || /\s{2,}\d{1,4}\s*$/.test(raw);
      const looksLikeChapterRow =
        /^(?:chapter|unit|section|part|module|\d{1,2}(?:\.\d{1,2})?[.)]?)\s+/i.test(trailingNumMatch[1]);
      if (hasTabularGap || looksLikeChapterRow) {
        titlePart = trailingNumMatch[1].trim();
        pageStr = trailingNumMatch[2];
      }
    }
  }

  if (!titlePart || !pageStr) return null;

  const printedPage = parseInt(pageStr, 10);
  if (Number.isNaN(printedPage) || printedPage < 1 || printedPage > totalPages + 25) {
    return null;
  }

  // Strip trailing dots/colons/hyphens left over on the title
  const cleanedTitle = titlePart
    .replace(/[\s.\-·_…:]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Must contain at least 3 letters (reject pure numeric tables or dates)
  if (cleanedTitle.length < 3 || (cleanedTitle.match(/[A-Za-z]/g)?.length ?? 0) < 3) {
    return null;
  }

  // Reject years like "Edition 2024" or "Copyright 2025"
  if (printedPage >= 1900 && printedPage <= 2100) return null;
  if (/^(copyright|isbn|edition|published|printed|all rights)/i.test(cleanedTitle)) return null;

  // Determine level 1 (major chapter) vs level 2 (indented or decimal sub-heading)
  const isDecimalSub = /^\d+\.\d+/.test(cleanedTitle);
  const isMajorPrefix = /^(chapter|unit|section|part|module)\b/i.test(cleanedTitle);
  const isIndented = line.x - colBaseX >= 14;
  const level: 1 | 2 = isMajorPrefix ? 1 : isDecimalSub || isIndented ? 2 : 1;

  return { title: cleanedTitle, printedPage, level };
}

/**
 * Calibrates exact `pageOffset = pdfPage - printedPage` by checking actual body pages
 * for chapter headings and top/bottom running page numbers.
 */
async function calibratePrintedTocOffset(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  candidates: ParsedPrintedTocCandidate[],
  tocLastPdfPage: number,
  labelOffset: number | null,
): Promise<number> {
  const totalPages = pdfDoc.numPages;

  // 1. If any TOC rows had real PDF Link annotations, take their median exact offset!
  const linkOffsets = candidates
    .filter((c) => typeof c.exactPdfPage === 'number' && c.exactPdfPage >= 1)
    .map((c) => (c.exactPdfPage as number) - c.printedPage);
  if (linkOffsets.length > 0) {
    linkOffsets.sort((a, b) => a - b);
    return linkOffsets[Math.floor(linkOffsets.length / 2)];
  }

  // Pick up to 3 well-spaced numeric chapters to verify offset against actual pages
  const probes: ParsedPrintedTocCandidate[] = [];
  const level1 = candidates.filter((c) => c.level === 1 && c.printedPage >= 1);
  const source = level1.length > 0 ? level1 : candidates;
  if (source.length > 0) probes.push(source[0]);
  if (source.length > 2) probes.push(source[Math.min(2, source.length - 1)]);
  if (source.length > 5) probes.push(source[Math.min(5, source.length - 1)]);

  if (probes.length === 0) return labelOffset ?? 0;

  const firstProbe = probes[0];
  const minOffset = Math.max(0, tocLastPdfPage - firstProbe.printedPage + 1);
  const candidateOffsets: number[] = [];

  if (labelOffset !== null && labelOffset >= 0) candidateOffsets.push(labelOffset);
  if (tocLastPdfPage <= 2) candidateOffsets.push(0);
  for (let off = minOffset; off <= Math.min(totalPages - firstProbe.printedPage, minOffset + 20); off++) {
    if (!candidateOffsets.includes(off)) candidateOffsets.push(off);
  }
  if (!candidateOffsets.includes(0)) candidateOffsets.push(0);

  const scorePageMatch = async (
    pdfPageNum: number,
    probe: ParsedPrintedTocCandidate,
  ): Promise<number> => {
    if (pdfPageNum < 1 || pdfPageNum > totalPages) return -1;
    let page: pdfjsLib.PDFPageProxy | null = null;
    try {
      page = await pdfDoc.getPage(pdfPageNum);
      const vp = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items = content.items as TextItemLike[];
      const topTextParts: string[] = [];
      const edgeNumTokens: string[] = [];

      for (const it of items) {
        const s = (it.str ?? '').trim();
        if (!s || !it.transform) continue;
        const tx = pdfjsLib.Util.transform(vp.transform, it.transform);
        const yNorm = tx[5] / Math.max(1, vp.height);
        if (yNorm <= 0.5) topTextParts.push(s);
        if (yNorm <= 0.12 || yNorm >= 0.88) edgeNumTokens.push(s);
      }

      let score = 0;
      const topJoined = topTextParts.join(' ').toLowerCase();
      const keywords = normalizeWordsForMatch(probe.title);
      if (keywords.length > 0) {
        let hits = 0;
        for (const kw of keywords) {
          if (topJoined.includes(kw)) hits++;
        }
        const ratio = hits / keywords.length;
        if (ratio >= 0.65) score += 7;
        else if (hits >= 1) score += 3;
      }

      // Check header/footer printed page number match
      const targetStr = String(probe.printedPage);
      const footerRegex = new RegExp(`(?:^|\\bpage\\s+|[-–|]\\s*)${targetStr}(?:\\s*[-–|]|$)`, 'i');
      if (edgeNumTokens.some((tok) => tok === targetStr || footerRegex.test(tok))) {
        score += 5;
      }

      return score;
    } catch {
      return -1;
    } finally {
      if (page) {
        try {
          page.cleanup();
        } catch {
          // ignore
        }
      }
    }
  };

  let bestOffset = labelOffset ?? (firstProbe.printedPage === 1 ? tocLastPdfPage : 0);
  let bestScore = -1;

  for (const off of candidateOffsets) {
    const s1 = await scorePageMatch(firstProbe.printedPage + off, firstProbe);
    if (s1 < 3 && bestScore >= 6) continue;
    let totalScore = s1;
    if (s1 >= 3 && probes.length > 1) {
      for (let i = 1; i < probes.length; i++) {
        const si = await scorePageMatch(probes[i].printedPage + off, probes[i]);
        totalScore += Math.max(0, si);
      }
    }
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestOffset = off;
      if (bestScore >= probes.length * 9) break; // Unambiguous lock!
    }
  }

  return bestOffset;
}

/**
 * Scans the front matter (pages 1..20) for a printed Table of Contents, resolves any clickable
 * PDF link annotations, and calibrates exact printed-page -> PDF-page offset.
 */
async function extractPrintedTableOfContents(
  pdfDoc: pdfjsLib.PDFDocumentProxy,
  labelOffset: number | null,
): Promise<{ entries: TocEntry[]; pageOffset: number } | null> {
  const totalPages = pdfDoc.numPages;
  const maxFrontPages = Math.min(totalPages, 20);

  let tocStartPage = -1;
  let tocLastPage = -1;
  const rawCandidates: ParsedPrintedTocCandidate[] = [];

  for (let p = 1; p <= maxFrontPages; p++) {
    // Stop once we've finished a contiguous TOC block and hit 2 non-TOC pages
    if (tocStartPage !== -1 && p > tocLastPage + 2) break;

    let page: pdfjsLib.PDFPageProxy | null = null;
    try {
      page = await pdfDoc.getPage(p);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items = content.items as TextItemLike[];
      const fullText = items.map((it) => (it.str ?? '').trim()).join(' ');
      const hasTocHeading = /\b(table\s+of\s+contents|contents|syllabus|chapters|index)\b/i.test(
        fullText.slice(0, 600),
      );

      const lines = groupTokensIntoTocLines(items, viewport);
      if (lines.length === 0) continue;

      // Estimate column baseline X from the 20th percentile of line start X values
      const xs = lines.map((l) => l.x).sort((a, b) => a - b);
      const colBaseX = xs[Math.floor(xs.length * 0.2)] ?? 0;

      const parsedOnPage: Array<{
        lineY: number;
        title: string;
        printedPage: number;
        level: 1 | 2;
      }> = [];

      for (const line of lines) {
        const parsed = parseTocVisualLine(line, totalPages, colBaseX);
        if (parsed) {
          parsedOnPage.push({ lineY: line.y, ...parsed });
        }
      }

      const isTocPage =
        (hasTocHeading && parsedOnPage.length >= 2) ||
        (tocStartPage !== -1 && parsedOnPage.length >= 2) ||
        parsedOnPage.length >= 5;

      if (!isTocPage) continue;

      if (tocStartPage === -1) tocStartPage = p;
      tocLastPage = p;

      // Check internal PDF Link annotations on this TOC page for 100%-exact destinations
      const linkTargets: Array<{ yCenter: number; pdfPage: number }> = [];
      try {
        const annotations = await page.getAnnotations();
        for (const ann of annotations as Array<{
          subtype?: string;
          dest?: unknown;
          rect?: number[];
        }>) {
          if (ann.subtype !== 'Link' || !ann.dest || !Array.isArray(ann.rect) || ann.rect.length < 4) {
            continue;
          }
          let dest: unknown = ann.dest;
          if (typeof dest === 'string') {
            dest = await pdfDoc.getDestination(dest);
          }
          if (Array.isArray(dest) && dest[0]) {
            const idx = await pdfDoc.getPageIndex(dest[0]);
            const m = viewport.transform;
            const y1 = m[1] * ann.rect[0] + m[3] * ann.rect[1] + m[5];
            const y2 = m[1] * ann.rect[2] + m[3] * ann.rect[3] + m[5];
            const yCenter = (y1 + y2) * 0.5;
            linkTargets.push({ yCenter, pdfPage: idx + 1 });
          }
        }
      } catch {
        // Ignore annotation errors
      }

      for (const row of parsedOnPage) {
        let exactPdfPage: number | undefined;
        let bestDist = 14;
        for (const lt of linkTargets) {
          const d = Math.abs(lt.yCenter - row.lineY);
          if (d < bestDist) {
            bestDist = d;
            exactPdfPage = lt.pdfPage;
          }
        }
        rawCandidates.push({
          tocPdfPage: p,
          title: row.title,
          printedPage: row.printedPage,
          printedLabel: String(row.printedPage),
          level: row.level,
          exactPdfPage,
        });
      }
    } catch {
      // Skip unreadable front-matter page
    } finally {
      if (page) {
        try {
          page.cleanup();
        } catch {
          // ignore
        }
      }
    }
  }

  if (rawCandidates.length < 2) return null;

  const pageOffset = await calibratePrintedTocOffset(
    pdfDoc,
    rawCandidates,
    tocLastPage,
    labelOffset,
  );

  const entries: TocEntry[] = rawCandidates.map((cand, idx) => {
    const resolvedPdfPage =
      cand.exactPdfPage ?? Math.min(totalPages, Math.max(1, cand.printedPage + pageOffset));
    return {
      id: `toc-${cand.tocPdfPage}-${idx}`,
      title: cand.title,
      pageNumber: resolvedPdfPage,
      printedPage: cand.printedLabel,
      level: cand.level,
    };
  });

  const deduped = deduplicateToc(entries);
  return {
    entries: attachChapterEndPages(deduped, totalPages),
    pageOffset,
  };
}

/**
 * TOC-first document page indexer:
 * 1. Reads native PDF page labels & native PDF bookmarks (outline)
 * 2. If native outline is absent/sparse, parses the printed Table of Contents (with link annotations
 *    & automatic printed-page offset calibration against actual chapter pages)
 * 3. Falls back to clean page chunks only if the PDF has neither an outline nor a printed TOC.
 */
export async function extractDocumentPageIndex(
  session: LoadedPdfSession,
): Promise<DocumentPageIndex> {
  if (!session.pdfDoc || session.isSample) {
    return { toc: [], pageOffset: 0, hasRealToc: true };
  }

  const pdfDoc = session.pdfDoc;
  const totalPages = pdfDoc.numPages;

  // 1. Read PDF native PageLabels if authored in the PDF
  let nativeLabels: string[] | undefined;
  let labelOffset: number | null = null;
  try {
    const rawLabels = await pdfDoc.getPageLabels();
    if (Array.isArray(rawLabels) && rawLabels.length === totalPages) {
      const cleaned = rawLabels.map((l, idx) => (l && String(l).trim() ? String(l).trim() : String(idx + 1)));
      const hasCustomLabels = cleaned.some((l, idx) => l !== String(idx + 1));
      if (hasCustomLabels) {
        nativeLabels = cleaned;
        const pageOneIdx = cleaned.findIndex((l) => l === '1');
        if (pageOneIdx !== -1) {
          labelOffset = pageOneIdx;
        }
      }
    }
  } catch {
    // Ignore missing page labels
  }

  // 2. Read native PDF Outline (bookmarks)
  const outlineEntries: TocEntry[] = [];
  try {
    const outline = await pdfDoc.getOutline();
    if (outline && outline.length > 0) {
      const flatten = async (
        items: Awaited<ReturnType<typeof pdfDoc.getOutline>>,
        level: 1 | 2,
      ) => {
        if (!items) return;
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          let pageNumber = 1;
          try {
            let dest = item.dest;
            if (typeof dest === 'string') {
              dest = await pdfDoc.getDestination(dest);
            }
            if (Array.isArray(dest) && dest[0]) {
              const idx = await pdfDoc.getPageIndex(dest[0]);
              pageNumber = Math.min(totalPages, Math.max(1, idx + 1));
            }
          } catch {
            pageNumber = 1;
          }
          const printedPage = nativeLabels ? nativeLabels[pageNumber - 1] : undefined;
          outlineEntries.push({
            id: `outline-${level}-${outlineEntries.length}-${pageNumber}`,
            title: (item.title || `Section ${outlineEntries.length + 1}`).trim(),
            pageNumber,
            printedPage,
            level,
          });
          if (item.items && item.items.length > 0 && outlineEntries.length < 1500) {
            await flatten(item.items, 2);
          }
        }
      };
      await flatten(outline, 1);
    }
  } catch {
    // Ignore outline read errors
  }

  if (outlineEntries.length >= 2) {
    const finalOffset = labelOffset ?? 0;
    const finalLabels =
      nativeLabels ?? (finalOffset !== 0 ? buildPageLabelsFromOffset(totalPages, finalOffset) : undefined);
    const deduped = attachChapterEndPages(deduplicateToc(outlineEntries), totalPages);
    return {
      toc: deduped,
      pageOffset: finalOffset,
      pageLabels: finalLabels,
      hasRealToc: true,
    };
  }

  // 3. Parse printed Table of Contents in front matter + calibrate exact offset
  const printedToc = await extractPrintedTableOfContents(pdfDoc, labelOffset);
  if (printedToc && printedToc.entries.length >= 2) {
    const finalOffset = printedToc.pageOffset;
    const finalLabels =
      nativeLabels ?? (finalOffset !== 0 ? buildPageLabelsFromOffset(totalPages, finalOffset) : undefined);
    return {
      toc: printedToc.entries,
      pageOffset: finalOffset,
      pageLabels: finalLabels,
      hasRealToc: true,
    };
  }

  // If a single outline entry existed, keep it
  if (outlineEntries.length > 0) {
    return {
      toc: attachChapterEndPages(outlineEntries, totalPages),
      pageOffset: labelOffset ?? 0,
      pageLabels: nativeLabels,
      hasRealToc: true,
    };
  }

  // 4. Fallback page landmarks only when neither outline nor printed TOC exists
  const chunks: TocEntry[] = [];
  const step = totalPages <= 20 ? 5 : totalPages <= 120 ? 15 : 25;
  for (let start = 1; start <= totalPages; start += step) {
    const end = Math.min(totalPages, start + step - 1);
    chunks.push({
      id: `chunk-${start}-${end}`,
      title: `Pages ${start}–${end}`,
      pageNumber: start,
      endPage: end,
      level: 1,
    });
  }
  return {
    toc: chunks,
    pageOffset: labelOffset ?? 0,
    pageLabels: nativeLabels,
    hasRealToc: false,
  };
}

/**
 * Backwards-compatible wrapper returning just the TOC entries.
 */
export async function extractFastOutline(session: LoadedPdfSession): Promise<TocEntry[]> {
  const index = await extractDocumentPageIndex(session);
  return index.toc;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number })
        .requestIdleCallback(() => resolve(), { timeout: 60 });
    } else {
      setTimeout(resolve, 16);
    }
  });
}

function deduplicateToc(entries: TocEntry[]): TocEntry[] {
  const seen = new Set<string>();
  return entries.filter((e) => {
    const k = `${e.pageNumber}:${e.timestamp ?? ''}:${e.title.toLowerCase()}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Non-blocking, yield-friendly background scanner that indexes HH:MM:SS lecture timestamps
 * across arbitrarily large PDFs while preserving the authoritative Table of Contents chapters.
 */
export async function scanDocumentTimestampsIncremental(
  session: LoadedPdfSession,
  initialEntries: TocEntry[],
  signal: AbortSignal,
  onBatch: (mergedEntries: TocEntry[], scannedPages: number, totalPages: number) => void,
): Promise<TocEntry[]> {
  if (!session.pdfDoc || session.isSample) return initialEntries;

  const pdfDoc = session.pdfDoc;
  const totalPages = pdfDoc.numPages;
  const hasAuthoritativeToc = initialEntries.some(
    (e) => e.id.startsWith('outline-') || e.id.startsWith('toc-'),
  );
  const baseEntries: TocEntry[] = hasAuthoritativeToc ? [...initialEntries] : [];
  const timestampsFound: TocEntry[] = [];

  const maxPagesToScan = Math.min(totalPages, 1000);
  const BATCH_SIZE = 5;

  const buildMerged = () => {
    if (!hasAuthoritativeToc && timestampsFound.length === 0) {
      return initialEntries;
    }
    const combined = [...baseEntries, ...timestampsFound];
    return attachChapterEndPages(
      deduplicateToc(combined).sort(
        (a, b) => a.pageNumber - b.pageNumber || a.level - b.level,
      ),
      totalPages,
    );
  };

  for (let p = 1; p <= maxPagesToScan; p++) {
    if (signal.aborted) return buildMerged();

    let page: pdfjsLib.PDFPageProxy | null = null;
    try {
      page = await pdfDoc.getPage(p);
      if (signal.aborted) {
        page.cleanup();
        return buildMerged();
      }
      const content = await page.getTextContent();
      const strings = (content.items as TextItemLike[])
        .map((it) => (it.str ?? '').trim())
        .filter(Boolean);

      // Extract HH:MM:SS lecture video timestamps strictly as level 2 sub-markers
      for (let i = 0; i < strings.length; i++) {
        const ts = strings[i].match(TIMESTAMP_REGEX);
        if (ts) {
          const title = strings
            .slice(i + 1, i + 6)
            .join(' ')
            .replace(/\s+/g, ' ')
            .slice(0, 64)
            .trim();
          timestampsFound.push({
            id: `ts-p${p}-${i}`,
            title: title || `Timestamp (${ts[1]})`,
            pageNumber: p,
            timestamp: ts[1],
            level: 2,
          });
        }
      }
    } catch {
      // Skip malformed pages cleanly
    } finally {
      if (page) {
        try {
          page.cleanup();
        } catch {
          // ignore
        }
      }
    }

    if (p % BATCH_SIZE === 0 || p === maxPagesToScan) {
      if (signal.aborted) return buildMerged();
      if (timestampsFound.length > 0 || p === maxPagesToScan) {
        onBatch(buildMerged(), p, maxPagesToScan);
      }
      await yieldToMainThread();
    }
  }

  return buildMerged();
}

/**
 * Extracts raw text across a page range for layout-stripped Gemini study pack generation.
 * Caps range at 25 pages per request so huge PDFs never hang the browser.
 */
export async function extractPageRangeText(
  session: LoadedPdfSession,
  startPage: number,
  endPage: number,
): Promise<string[]> {
  const safeStart = Math.max(1, Math.min(startPage, session.pageCount));
  const safeEnd = Math.max(safeStart, Math.min(endPage, session.pageCount, safeStart + 24));
  const pages: string[] = [];

  for (let p = safeStart; p <= safeEnd; p++) {
    const analysis = await analyzePdfPage(session, p);
    pages.push(analysis.rawText);
    if ((p - safeStart) % 4 === 3) {
      await yieldToMainThread();
    }
  }
  return pages;
}

/**
 * Rapidly scans cover page, TOC, and first 5 content pages (up to 7 pages max)
 * so the 19-subject auto-classifier identifies the workbook subject in < 120ms.
 */
export async function extractClassificationSampleText(
  session: LoadedPdfSession,
): Promise<string> {
  if (!session.pdfDoc || session.isSample) {
    return Object.values(SAMPLE_PAGE_ANALYSES)
      .map((a) => a.rawText)
      .join('\n');
  }

  const limit = Math.min(session.pageCount, 7);
  const chunks: string[] = [];

  // Include outline titles if available
  try {
    const outline = await session.pdfDoc.getOutline();
    if (outline && outline.length > 0) {
      chunks.push(outline.map((o) => o.title).join(' '));
    }
  } catch {
    // ignore
  }

  for (let p = 1; p <= limit; p++) {
    let page: pdfjsLib.PDFPageProxy | null = null;
    try {
      page = await session.pdfDoc.getPage(p);
      const content = await page.getTextContent();
      const text = (content.items as TextItemLike[])
        .map((it) => (it.str ?? '').trim())
        .filter(Boolean)
        .join(' ');
      chunks.push(text.slice(0, 3000));
    } catch {
      // skip unreadable page
    } finally {
      if (page) {
        try {
          page.cleanup();
        } catch {
          // ignore
        }
      }
    }
  }

  return chunks.join('\n');
}

// ============================================================================
// Memory-Safe Thumbnail Engine (Queued 1-at-a-time + Bounded 40-item LRU)
// ============================================================================
const THUMB_LRU_MAX = 40;
const thumbnailLruCache = new Map<string, string>();
let activeThumbDocHash: string | null = null;
let thumbQueueChain: Promise<void> = Promise.resolve();

export function clearThumbnailCache(docHash?: string): void {
  if (!docHash) {
    thumbnailLruCache.clear();
    activeThumbDocHash = null;
    return;
  }
  for (const key of Array.from(thumbnailLruCache.keys())) {
    if (key.startsWith(`${docHash}:`)) {
      thumbnailLruCache.delete(key);
    }
  }
}

export function getCachedThumbnail(docHash: string, pageNumber: number): string | null {
  const key = `${docHash}:${pageNumber}`;
  const hit = thumbnailLruCache.get(key);
  if (!hit) return null;
  // Refresh LRU recency
  thumbnailLruCache.delete(key);
  thumbnailLruCache.set(key, hit);
  return hit;
}

function putCachedThumbnail(docHash: string, pageNumber: number, dataUrl: string): void {
  if (activeThumbDocHash && activeThumbDocHash !== docHash) {
    thumbnailLruCache.clear();
  }
  activeThumbDocHash = docHash;
  const key = `${docHash}:${pageNumber}`;
  if (thumbnailLruCache.has(key)) {
    thumbnailLruCache.delete(key);
  } else if (thumbnailLruCache.size >= THUMB_LRU_MAX) {
    const oldestKey = thumbnailLruCache.keys().next().value;
    if (oldestKey) thumbnailLruCache.delete(oldestKey);
  }
  thumbnailLruCache.set(key, dataUrl);
}

/**
 * Renders a lightweight miniature page preview (~104px wide JPEG data URL).
 * Serialized 1-at-a-time and immediately releases its offscreen canvas + PDFPageProxy
 * so even 1,200-page workbooks never trigger iPadOS Safari memory reloads.
 */
export function renderPdfPageThumbnail(
  session: LoadedPdfSession,
  pageNumber: number,
  sampleRenderer?: (canvas: HTMLCanvasElement, pageNum: number, w: number, h: number) => void,
  signal?: AbortSignal,
  targetWidth = 104,
): Promise<string | null> {
  const cached = getCachedThumbnail(session.docHash, pageNumber);
  if (cached) return Promise.resolve(cached);

  const task = thumbQueueChain.then(async (): Promise<string | null> => {
    if (signal?.aborted) return null;
    const recheck = getCachedThumbnail(session.docHash, pageNumber);
    if (recheck) return recheck;

    const canvas = document.createElement('canvas');
    try {
      if (session.isSample || !session.pdfDoc) {
        if (!sampleRenderer) return null;
        const w = targetWidth;
        const h = Math.round((w * 1131) / 800);
        sampleRenderer(canvas, pageNumber, w, h);
        const url = canvas.toDataURL('image/jpeg', 0.78);
        putCachedThumbnail(session.docHash, pageNumber, url);
        return url;
      }

      const safePage = Math.min(Math.max(1, pageNumber), session.pageCount);
      const page = await session.pdfDoc.getPage(safePage);
      try {
        if (signal?.aborted) return null;
        const baseViewport = page.getViewport({ scale: 1 });
        const scale = targetWidth / Math.max(1, baseViewport.width);
        const vp = page.getViewport({ scale });
        canvas.width = Math.max(1, Math.floor(vp.width));
        canvas.height = Math.max(1, Math.floor(vp.height));
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return null;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        const renderTask = page.render({
          canvasContext: ctx,
          viewport: vp,
          canvas,
        });
        await renderTask.promise;
        if (signal?.aborted) return null;
        const url = canvas.toDataURL('image/jpeg', 0.72);
        putCachedThumbnail(session.docHash, pageNumber, url);
        return url;
      } finally {
        page.cleanup();
      }
    } catch {
      return null;
    } finally {
      destroyCanvasBuffer(canvas);
    }
  });

  thumbQueueChain = task.then(
    () => undefined,
    () => undefined,
  );
  return task;
}


