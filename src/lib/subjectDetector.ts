import type {
  ChapterStudyPack,
  DetectedTopicHit,
  FlashcardItem,
  OcclusionRect,
  SubjectRuleConfig,
  SubjectTopicRule,
  TableDrill,
  TextBox,
  TopicPriority,
} from '../types/workbook';
import type { LoadedPdfSession } from './pdfEngine';
import { analyzePdfPage, extractPageTextBoxes } from './pdfEngine';
import { SAMPLE_PAGE_ANALYSES } from '../data/sampleWorkbook';

const PRIORITY_WEIGHT: Record<TopicPriority, number> = {
  'must-know': 30,
  spotter: 22,
  'high-yield': 16,
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

interface TextLineGroup {
  yCenter: number;
  text: string;
  boxes: TextBox[];
}

/**
 * Groups normalized PDF TextBoxes into reading-order horizontal lines so matched
 * terms map cleanly to pixel-exact OcclusionRect highlights.
 */
function groupTextBoxesIntoLines(textBoxes: TextBox[]): TextLineGroup[] {
  if (textBoxes.length === 0) return [];
  const sorted = [...textBoxes].sort((a, b) => {
    const dy = a.y - b.y;
    if (Math.abs(dy) > 0.01) return dy;
    return a.x - b.x;
  });

  const lines: TextLineGroup[] = [];
  for (const box of sorted) {
    const cy = box.y + box.height * 0.5;
    const prev = lines[lines.length - 1];
    const tol = Math.max(0.011, box.height * 0.72);
    if (prev && Math.abs(cy - prev.yCenter) <= tol) {
      prev.boxes.push(box);
      prev.yCenter = (prev.yCenter * (prev.boxes.length - 1) + cy) / prev.boxes.length;
    } else {
      lines.push({ yCenter: cy, text: '', boxes: [box] });
    }
  }

  for (const line of lines) {
    line.boxes.sort((a, b) => a.x - b.x);
    line.text = line.boxes
      .map((b) => b.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return lines.filter((l) => l.text.length >= 3);
}

/**
 * Finds the tightest normalized OcclusionRect[] covering a matched term (or its line)
 * inside the page's exact 1:1 unstretched coordinate space.
 */
function locateTermBoxesOnLine(line: TextLineGroup, matchedTerm: string): OcclusionRect[] {
  if (line.boxes.length === 0) return [];
  const normTerm = matchedTerm.trim().toLowerCase();
  const termWords = normTerm.split(/\s+/).filter((w) => w.length >= 2);

  // 1. Direct box substring match (fast path when PDF.js emits a multi-word span)
  const directBoxes = line.boxes.filter((b) => {
    const bt = b.text.toLowerCase();
    return bt.includes(normTerm) || (termWords.length > 0 && termWords.every((w) => bt.includes(w)));
  });

  const targetBoxes =
    directBoxes.length > 0
      ? directBoxes
      : (() => {
          // 2. Token-window match across adjacent boxes on the same line
          const hits: TextBox[] = [];
          for (const box of line.boxes) {
            const bt = box.text.toLowerCase();
            if (termWords.some((w) => bt.includes(w))) {
              hits.push(box);
            }
          }
          return hits.length > 0 ? hits : line.boxes.slice(0, Math.min(6, line.boxes.length));
        })();

  // Merge adjacent boxes on the same line into clean horizontal highlight strips
  const sorted = [...targetBoxes].sort((a, b) => a.x - b.x);
  const merged: OcclusionRect[] = [];
  for (const b of sorted) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Math.abs(b.y - prev.y) < Math.max(b.height, prev.height) * 0.75 &&
      b.x <= prev.x + prev.width + 0.025
    ) {
      const right = Math.max(prev.x + prev.width, b.x + b.width);
      const top = Math.min(prev.y, b.y);
      const bottom = Math.max(prev.y + prev.height, b.y + b.height);
      prev.x = Math.min(prev.x, b.x);
      prev.y = top;
      prev.width = right - prev.x;
      prev.height = bottom - top;
    } else {
      merged.push({
        x: Math.max(0, b.x - 0.003),
        y: Math.max(0, b.y - 0.002),
        width: Math.min(1, b.width + 0.006),
        height: Math.min(1, b.height + 0.004),
      });
    }
  }
  return merged;
}

function matchRuleAgainstLine(
  rule: SubjectTopicRule,
  lineText: string,
): { matchedTerm: string; bonus: number } | null {
  const lower = lineText.toLowerCase();

  // Prefer longest exact keyword phrase match
  let bestKw = '';
  for (const kw of rule.keywords) {
    const clean = kw.trim();
    if (!clean) continue;
    const lowerKw = clean.toLowerCase();
    // For very short tokens (<=3 chars like "doc", "mac", "km", "sam"), require word boundary
    if (lowerKw.length <= 3) {
      const re = new RegExp(`\\b${escapeRegExp(lowerKw)}\\b`, 'i');
      if (re.test(lineText) && clean.length > bestKw.length) {
        bestKw = clean;
      }
    } else if (lower.includes(lowerKw)) {
      if (clean.length > bestKw.length) {
        bestKw = clean;
      }
    }
  }
  if (bestKw) {
    return { matchedTerm: bestKw, bonus: Math.min(12, bestKw.length * 0.6) };
  }

  // Fallback to optional regex patterns defined in the subject rule file
  if (Array.isArray(rule.patterns)) {
    for (const pat of rule.patterns) {
      const trimmed = pat.trim();
      if (!trimmed) continue;
      try {
        const re = new RegExp(trimmed, 'i');
        const m = lineText.match(re);
        if (m && m[0]) {
          return { matchedTerm: m[0].trim(), bonus: 6 };
        }
      } catch {
        // Ignore invalid user-entered regex patterns safely
      }
    }
  }

  return null;
}

/**
 * Runs a subject's editable topicRules against a single page's extracted text & textBoxes
 * and returns deduplicated, ranked DetectedTopicHit items with pixel-aligned highlights.
 */
export function detectSubjectTopicsOnPage(params: {
  docHash: string;
  pageNumber: number;
  rawText: string;
  textBoxes?: TextBox[];
  subjectConfig: SubjectRuleConfig;
}): DetectedTopicHit[] {
  const { docHash, pageNumber, rawText, textBoxes = [], subjectConfig } = params;
  const rules = subjectConfig.topicRules ?? [];
  if (rules.length === 0) return [];

  const lineGroups = groupTextBoxesIntoLines(textBoxes);
  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(
      (l) =>
        l.length >= 6 &&
        !/^(marrow|world of revision|page\s*\d+|table of contents)$/i.test(l) &&
        !/^-*\s*active\s*space\s*-*$/i.test(l),
    );

  // Build unified candidate lines: prefer grouped TextBox lines when present so boxes stay exact
  const candidates: Array<{ text: string; group?: TextLineGroup; index: number }> =
    lineGroups.length > 0
      ? lineGroups
          .filter(
            (g) =>
              g.text.length >= 5 &&
              !/^(marrow|world of revision|page\s*\d+)$/i.test(g.text) &&
              !/^-*\s*active\s*space\s*-*$/i.test(g.text),
          )
          .map((group, index) => ({ text: group.text, group, index }))
      : rawLines.map((text, index) => ({ text, index }));

  const hits: DetectedTopicHit[] = [];
  const seenKey = new Set<string>();

  for (const cand of candidates) {
    // Allow at most 2 distinct rule hits per visual line to keep highlights crisp & uncluttered
    let hitsOnThisLine = 0;

    for (const rule of rules) {
      const m = matchRuleAgainstLine(rule, cand.text);
      if (!m) continue;

      const dedupeKey = `${rule.id}:${m.matchedTerm.toLowerCase()}:${Math.floor(cand.index / 2)}`;
      if (seenKey.has(dedupeKey)) continue;
      seenKey.add(dedupeKey);

      const boxes = cand.group ? locateTermBoxesOnLine(cand.group, m.matchedTerm) : [];
      const snippet =
        cand.text.length > 150 ? `${cand.text.slice(0, 147).trim()}…` : cand.text;
      const score = PRIORITY_WEIGHT[rule.priority] + m.bonus + (boxes.length > 0 ? 4 : 0);

      hits.push({
        id: `hit-${docHash.slice(0, 8)}-p${pageNumber}-${rule.id}-${hits.length}`,
        docHash,
        pageNumber,
        ruleId: rule.id,
        ruleName: rule.name,
        subjectId: subjectConfig.id,
        category: rule.category,
        priority: rule.priority,
        matchedTerm: m.matchedTerm,
        snippet,
        questionAngle: rule.questionAngle,
        cardTemplate: rule.cardTemplate,
        autoTapeHint: rule.autoTapeHint !== false,
        boxes,
        score,
      });

      hitsOnThisLine += 1;
      if (hitsOnThisLine >= 2) break;
    }
  }

  // Sort by priority & score descending, cap to top 18 per page for readability
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, 18);
}

/**
 * Tests a single SubjectTopicRule against arbitrary text (used for live preview inside Rules Editor).
 */
export function testRuleAgainstText(rule: SubjectTopicRule, rawText: string): string[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 4);
  const matches: string[] = [];
  for (const line of lines) {
    const m = matchRuleAgainstLine(rule, line);
    if (m) {
      matches.push(`${m.matchedTerm} — "${line.slice(0, 95)}"`);
      if (matches.length >= 6) break;
    }
  }
  return matches;
}

/**
 * Converts a single DetectedTopicHit into an instant offline active-recall flashcard/cloze.
 */
export function buildFlashcardFromHit(
  hit: DetectedTopicHit,
  chapterId: string,
): FlashcardItem {
  const snippet = hit.snippet.trim();
  const term = hit.matchedTerm.trim();

  // If snippet has a natural key-value split (`:`, `=`, `→`, `->`, `–`), build a crisp cloze card
  const splitMatch = snippet.match(/^(.{4,70}?)\s*(?:[:=→]|->)\s*(.{4,130})$/);
  if (splitMatch) {
    const lhs = splitMatch[1].trim();
    const rhs = splitMatch[2].trim();
    return {
      id: `off-fc-${hit.id}`,
      chapterId,
      type: 'cloze',
      front: `${lhs}: [[${rhs}]]`,
      back: `${rhs}\n\nExam angle (${hit.category}): ${hit.questionAngle}`,
      tags: [hit.subjectId, hit.category.replace(/\s+/g, '_'), hit.priority],
      pageRef: hit.pageNumber,
      isRedIcon: hit.priority === 'must-know',
      isSpotter: hit.priority === 'spotter',
    };
  }

  const prompt = hit.cardTemplate.includes('{{term}}')
    ? hit.cardTemplate.replace(/\{\{term\}\}/g, term)
    : `${hit.cardTemplate} (${term})`;

  return {
    id: `off-fc-${hit.id}`,
    chapterId,
    type: 'qa',
    front: prompt,
    back: `${snippet}\n\nExam angle: ${hit.questionAngle}`,
    tags: [hit.subjectId, hit.category.replace(/\s+/g, '_'), hit.priority],
    pageRef: hit.pageNumber,
    isRedIcon: hit.priority === 'must-know',
    isSpotter: hit.priority === 'spotter',
  };
}

/**
 * Synthesizes an instant 100%-offline ChapterStudyPack (active recall cards + subject-tailored
 * comparison table drill) directly from detected topic hits without needing an API call.
 */
export function buildOfflineSubjectPack(params: {
  chapterId: string;
  chapterTitle: string;
  startPage: number;
  endPage: number;
  subjectConfig: SubjectRuleConfig;
  hits: DetectedTopicHit[];
}): ChapterStudyPack {
  const { chapterId, chapterTitle, startPage, endPage, subjectConfig, hits } = params;

  // Deduplicate hits by matchedTerm + ruleId for crisp cards
  const uniqueHits: DetectedTopicHit[] = [];
  const seen = new Set<string>();
  for (const h of [...hits].sort((a, b) => b.score - a.score)) {
    const key = `${h.ruleId}:${h.matchedTerm.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueHits.push(h);
  }

  const flashcards: FlashcardItem[] = uniqueHits
    .slice(0, 14)
    .map((hit) => buildFlashcardFromHit(hit, chapterId));

  // Build 1 rapid-fire comparison TableDrill using the subject's editable tableColumns
  const tableDrills: TableDrill[] = [];
  if (uniqueHits.length >= 2) {
    const cols =
      subjectConfig.tableColumns.length >= 3
        ? subjectConfig.tableColumns.slice(0, 3)
        : ['Topic / Term', 'Category', 'High-Yield Note'];
    const rows = uniqueHits.slice(0, 6).map((h) => [
      h.matchedTerm,
      h.category,
      h.snippet.length > 78 ? `${h.snippet.slice(0, 75).trim()}…` : h.snippet,
    ]);
    const maskedCells = rows.flatMap((_, rowIdx) => [
      { row: rowIdx, col: 1 },
      { row: rowIdx, col: 2 },
    ]);
    tableDrills.push({
      id: `off-tbl-${chapterId}-${Date.now()}`,
      chapterId,
      title: `${subjectConfig.shortName} · ${chapterTitle} Rapid Match`,
      columns: cols,
      rows,
      maskedCells,
      pageRef: startPage,
    });
  }

  return {
    chapterId,
    chapterTitle,
    subjectId: subjectConfig.id,
    startPage,
    endPage,
    generatedAt: Date.now(),
    source: 'offline',
    flashcards,
    mcqs: [],
    tableDrills,
  };
}

/**
 * Incrementally scans a range of PDF pages against the active subject's editable rules,
 * yielding cleanly between pages so UI scrolling stays smooth.
 */
export async function scanSubjectTopicsForRange(params: {
  session: LoadedPdfSession;
  startPage: number;
  endPage: number;
  subjectConfig: SubjectRuleConfig;
  onPageHits?: (pageNumber: number, hits: DetectedTopicHit[]) => void;
  onProgress?: (scanned: number, total: number) => void;
  signal?: AbortSignal;
}): Promise<Record<number, DetectedTopicHit[]>> {
  const { session, startPage, endPage, subjectConfig, onPageHits, onProgress, signal } = params;
  const from = Math.max(1, Math.min(startPage, session.pageCount));
  const to = Math.max(from, Math.min(endPage, session.pageCount));
  const total = to - from + 1;
  const results: Record<number, DetectedTopicHit[]> = {};

  for (let p = from; p <= to; p++) {
    if (signal?.aborted) break;

    let rawText = '';
    let textBoxes: TextBox[] = [];

    if (session.isSample || !session.pdfDoc) {
      const sample = SAMPLE_PAGE_ANALYSES[p];
      rawText = sample?.rawText ?? '';
      // Synthesize approximate textBoxes from sample highYieldRegions for clickable highlights
      if (sample?.highYieldRegions) {
        textBoxes = sample.highYieldRegions.map((r) => ({
          x: r.x,
          y: r.y,
          width: r.width,
          height: r.height,
          text: r.snippet,
        }));
      }
    } else {
      try {
        const [analysis, boxes] = await Promise.all([
          analyzePdfPage(session, p),
          extractPageTextBoxes(session, p),
        ]);
        rawText = analysis.rawText;
        textBoxes = boxes;
      } catch {
        rawText = '';
        textBoxes = [];
      }
    }

    if (signal?.aborted) break;

    const hits = detectSubjectTopicsOnPage({
      docHash: session.docHash,
      pageNumber: p,
      rawText,
      textBoxes,
      subjectConfig,
    });

    results[p] = hits;
    onPageHits?.(p, hits);
    onProgress?.(p - from + 1, total);

    // Yield every 2 pages so scrolling and pointer input never jank
    if ((p - from) % 2 === 1) {
      await new Promise((r) => setTimeout(r, 8));
    }
  }

  return results;
}
