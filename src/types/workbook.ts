export type ThemeMode = 'light' | 'paper' | 'dark';
export type DockPosition = 'bottom' | 'right';
export type InkTool = 'pen' | 'highlighter' | 'eraser';
export type TapeColor = 'azure' | 'amber' | 'crimson' | 'slate';
export type RightPanelTab = 'topics' | 'study' | 'chapters' | 'bookmarks';
export type CanvasTool = 'pan' | 'pen' | 'highlighter' | 'tape' | 'eraser';
export type FitMode = 'page' | 'width';
export type TopicPriority = 'must-know' | 'high-yield' | 'spotter';

export interface TextBox {
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
}

export interface OcclusionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type SubjectTier = 1 | 2 | 3;
export type SubjectCategory =
  | 'pre-clinical'
  | 'para-clinical'
  | 'clinical-major'
  | 'clinical-short';

export type SubjectId =
  | 'anatomy'
  | 'physiology'
  | 'biochemistry'
  | 'pathology'
  | 'pharmacology'
  | 'microbiology'
  | 'fmt'
  | 'psm'
  | 'medicine'
  | 'surgery'
  | 'obg'
  | 'paediatrics'
  | 'orthopaedics'
  | 'ophthalmology'
  | 'ent'
  | 'dermatology'
  | 'psychiatry'
  | 'radiodiagnosis'
  | 'anaesthesiology';

export interface SubjectTopicRule {
  id: string;
  name: string;
  category: string;
  priority: TopicPriority;
  keywords: string[];
  patterns?: string[];
  questionAngle: string;
  cardTemplate: string;
  autoTapeHint?: boolean;
}

export interface SubjectDefinition {
  id: SubjectId;
  name: string;
  shortName: string;
  category: SubjectCategory;
  tier: SubjectTier;
  dailyWeightPct: number;
  examQuestionsTarget: number; // out of 180 NEET PG MCQs
  signatures: string[];
  primaryMode: 'occlusion' | 'flashcards' | 'mcqs' | 'tables';
  logicSummary: string;
  aiDirective: string;
  sprintEligible: boolean;
}

export interface SubjectRuleConfig extends SubjectDefinition {
  tableColumns: string[];
  drillFocusAreas: string[];
  topicRules: SubjectTopicRule[];
  customNotes?: string;
}

export interface SubjectDetectionResult {
  subjectId: SubjectId;
  tier: SubjectTier;
  confidence: number; // 0..100
  matchedKeywords: string[];
}

export interface DetectedTopicHit {
  id: string;
  docHash: string;
  pageNumber: number;
  ruleId: string;
  ruleName: string;
  subjectId: SubjectId;
  category: string;
  priority: TopicPriority;
  matchedTerm: string;
  snippet: string;
  questionAngle: string;
  cardTemplate: string;
  autoTapeHint: boolean;
  boxes: OcclusionRect[];
  score: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
  p?: number;
}

export interface InkStroke {
  id: string;
  pageNumber: number;
  tool: 'pen' | 'highlighter';
  color: string;
  width: number;
  points: NormalizedPoint[];
  createdAt: number;
}

export interface StickyNote {
  id: string;
  pageNumber: number;
  x: number;
  y: number;
  text: string;
  accent: 'azure' | 'amber' | 'crimson' | 'emerald';
  updatedAt: number;
}

export interface MnemonicCard {
  id: string;
  pageNumber: number;
  trigger: string;
  expansion: string;
  highYieldTag?: string;
  createdAt: number;
}

export interface OcclusionMask {
  id: string;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rects?: OcclusionRect[];
  snappedToText?: boolean;
  color: TapeColor;
  label?: string;
  createdAt: number;
}

export interface HighYieldRegion {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: 'doc' | 'ci' | 'se' | 'capsule' | 'mnemonic' | 'formula';
  snippet: string;
}

export interface SM2Record {
  key: string;
  easinessFactor: number;
  interval: number;
  repetitions: number;
  nextReviewAt: number;
  lastReviewedAt: number;
  lastRating: 'again' | 'good' | 'easy';
}

export interface TocEntry {
  id: string;
  title: string;
  pageNumber: number;
  printedPage?: string;
  endPage?: number;
  timestamp?: string;
  level: 1 | 2;
  subject?: string;
}

export interface FlashcardItem {
  id: string;
  chapterId: string;
  type: 'qa' | 'cloze';
  front: string;
  back: string;
  tags: string[];
  pageRef?: number;
  isRedIcon?: boolean;
  isSpotter?: boolean;
}

export interface ClinicalMCQ {
  id: string;
  chapterId: string;
  subjectId?: SubjectId;
  vignette: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  highYieldPearl: string;
  pageRef?: number;
  subjectTag?: string;
  isRedIcon?: boolean;
}

export interface MCQAttempt {
  mcqId: string;
  selectedIndex: number | null;
  isCorrect: boolean | null;
  bookmarked: boolean;
  attempts: number;
  updatedAt: number;
}

export interface TableDrill {
  id: string;
  chapterId: string;
  title: string;
  columns: string[];
  rows: string[][];
  maskedCells: Array<{ row: number; col: number }>;
  pageRef?: number;
}

export interface ChapterStudyPack {
  chapterId: string;
  chapterTitle: string;
  subjectId?: SubjectId;
  startPage: number;
  endPage: number;
  generatedAt: number;
  source: 'builtin' | 'offline' | 'gemini' | 'imported';
  flashcards: FlashcardItem[];
  mcqs: ClinicalMCQ[];
  tableDrills: TableDrill[];
}

export interface PageAnalysis {
  pageNumber: number;
  timestamps: Array<{ time: string; label: string }>;
  highYieldRegions: HighYieldRegion[];
  rawText: string;
}

export interface WorkbookDocumentMeta {
  hash: string;
  title: string;
  fileName: string;
  fileSize: number;
  pageCount: number;
  addedAt: number;
  lastOpenedAt: number;
  lastPage: number;
  isSample?: boolean;
  subject?: string;
  subjectId?: SubjectId;
  tier?: SubjectTier;
  detectedKeywords?: string[];
  detectionConfidence?: number;
}

export interface WorkbookStudyState {
  docHash: string;
  annotations: {
    strokes: InkStroke[];
    stickyNotes: StickyNote[];
    mnemonics: MnemonicCard[];
  };
  occlusionMasks: OcclusionMask[];
  spacedRepetitionStats: Record<string, SM2Record>;
  studyPacks: Record<string, ChapterStudyPack>;
  mcqProgress: Record<string, MCQAttempt>;
  bookmarkedPages?: number[];
  toc: TocEntry[];
  tocPageOffset?: number;
  pageLabels?: string[];
  tocVersion?: number;
  updatedAt: number;
}

export interface FullStudyExportPayload {
  schemaVersion: 1;
  exportedAt: string;
  document: Pick<
    WorkbookDocumentMeta,
    'hash' | 'title' | 'fileName' | 'pageCount' | 'subjectId' | 'tier'
  >;
  state: WorkbookStudyState;
}

export interface AppSettings {
  theme: ThemeMode;
  dockPosition: DockPosition;
  dockAutoHide: boolean;
  defaultTapeColor: TapeColor;
  snapPages: boolean;
  fitMode: FitMode;
  rightPanelPinned?: boolean;
  syncPanelToPage?: boolean;
  showTopicHighlights?: boolean;
}

export interface SubjectMetricsSummary {
  subjectId: SubjectId;
  docCount: number;
  completionPct: number;
  redIconMasteryPct: number;
  wrongMcqCount: number;
  totalCards: number;
}
