import type { SubjectId, SubjectRuleConfig, SubjectTopicRule, TopicPriority } from '../types/workbook';
import { triggerDownload } from './studyUtils';

import anatomyJson from '../data/subjectRules/anatomy.json';
import physiologyJson from '../data/subjectRules/physiology.json';
import biochemistryJson from '../data/subjectRules/biochemistry.json';
import pathologyJson from '../data/subjectRules/pathology.json';
import pharmacologyJson from '../data/subjectRules/pharmacology.json';
import microbiologyJson from '../data/subjectRules/microbiology.json';
import fmtJson from '../data/subjectRules/fmt.json';
import psmJson from '../data/subjectRules/psm.json';
import medicineJson from '../data/subjectRules/medicine.json';
import surgeryJson from '../data/subjectRules/surgery.json';
import obgJson from '../data/subjectRules/obg.json';
import paediatricsJson from '../data/subjectRules/paediatrics.json';
import orthopaedicsJson from '../data/subjectRules/orthopaedics.json';
import ophthalmologyJson from '../data/subjectRules/ophthalmology.json';
import entJson from '../data/subjectRules/ent.json';
import dermatologyJson from '../data/subjectRules/dermatology.json';
import psychiatryJson from '../data/subjectRules/psychiatry.json';
import radiodiagnosisJson from '../data/subjectRules/radiodiagnosis.json';
import anaesthesiologyJson from '../data/subjectRules/anaesthesiology.json';

const OVERRIDES_STORAGE_KEY = 'foliomed_subject_rules_overrides_v1';

// Ordered by Priority Tier (Tier 1 Core Giants -> Tier 2 Pillars -> Tier 3 Foundation & Short Sprints)
export const DEFAULT_SUBJECT_RULE_LIST: SubjectRuleConfig[] = [
  medicineJson as SubjectRuleConfig,
  surgeryJson as SubjectRuleConfig,
  obgJson as SubjectRuleConfig,
  pathologyJson as SubjectRuleConfig,
  pharmacologyJson as SubjectRuleConfig,
  microbiologyJson as SubjectRuleConfig,
  psmJson as SubjectRuleConfig,
  paediatricsJson as SubjectRuleConfig,
  anatomyJson as SubjectRuleConfig,
  physiologyJson as SubjectRuleConfig,
  biochemistryJson as SubjectRuleConfig,
  fmtJson as SubjectRuleConfig,
  orthopaedicsJson as SubjectRuleConfig,
  ophthalmologyJson as SubjectRuleConfig,
  entJson as SubjectRuleConfig,
  dermatologyJson as SubjectRuleConfig,
  psychiatryJson as SubjectRuleConfig,
  radiodiagnosisJson as SubjectRuleConfig,
  anaesthesiologyJson as SubjectRuleConfig,
];

export const DEFAULT_SUBJECT_RULE_MAP: Record<SubjectId, SubjectRuleConfig> =
  DEFAULT_SUBJECT_RULE_LIST.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<SubjectId, SubjectRuleConfig>,
  );

type RuleChangeListener = () => void;
const listeners = new Set<RuleChangeListener>();

function notifyListeners(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // ignore subscriber errors
    }
  }
}

export function subscribeSubjectRuleChanges(listener: RuleChangeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function loadOverridesMap(): Partial<Record<SubjectId, SubjectRuleConfig>> {
  try {
    const raw = localStorage.getItem(OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Partial<Record<SubjectId, SubjectRuleConfig>>;
  } catch {
    return {};
  }
}

function persistOverridesMap(map: Partial<Record<SubjectId, SubjectRuleConfig>>): void {
  try {
    localStorage.setItem(OVERRIDES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function cloneRuleConfig(config: SubjectRuleConfig): SubjectRuleConfig {
  return {
    ...config,
    signatures: [...config.signatures],
    tableColumns: [...config.tableColumns],
    drillFocusAreas: [...config.drillFocusAreas],
    topicRules: config.topicRules.map((r) => ({
      ...r,
      keywords: [...r.keywords],
      patterns: r.patterns ? [...r.patterns] : [],
    })),
  };
}

export function getDefaultSubjectRule(id: SubjectId): SubjectRuleConfig {
  const base = DEFAULT_SUBJECT_RULE_MAP[id] ?? DEFAULT_SUBJECT_RULE_MAP.pharmacology;
  return cloneRuleConfig(base);
}

export function hasCustomSubjectOverride(id: SubjectId): boolean {
  const overrides = loadOverridesMap();
  return Boolean(overrides[id]);
}

export function getEffectiveSubjectRule(id: SubjectId | undefined): SubjectRuleConfig {
  const safeId: SubjectId = id && DEFAULT_SUBJECT_RULE_MAP[id] ? id : 'pharmacology';
  const overrides = loadOverridesMap();
  const custom = overrides[safeId];
  if (custom) {
    const base = DEFAULT_SUBJECT_RULE_MAP[safeId];
    return cloneRuleConfig({
      ...base,
      ...custom,
      id: safeId,
      signatures: Array.isArray(custom.signatures) ? custom.signatures : base.signatures,
      tableColumns: Array.isArray(custom.tableColumns) ? custom.tableColumns : base.tableColumns,
      drillFocusAreas: Array.isArray(custom.drillFocusAreas)
        ? custom.drillFocusAreas
        : base.drillFocusAreas,
      topicRules: Array.isArray(custom.topicRules) ? custom.topicRules : base.topicRules,
    });
  }
  return cloneRuleConfig(DEFAULT_SUBJECT_RULE_MAP[safeId]);
}

export function getAllEffectiveSubjectRules(): SubjectRuleConfig[] {
  const overrides = loadOverridesMap();
  return DEFAULT_SUBJECT_RULE_LIST.map((base) => {
    const custom = overrides[base.id];
    if (!custom) return cloneRuleConfig(base);
    return cloneRuleConfig({
      ...base,
      ...custom,
      id: base.id,
      signatures: Array.isArray(custom.signatures) ? custom.signatures : base.signatures,
      tableColumns: Array.isArray(custom.tableColumns) ? custom.tableColumns : base.tableColumns,
      drillFocusAreas: Array.isArray(custom.drillFocusAreas)
        ? custom.drillFocusAreas
        : base.drillFocusAreas,
      topicRules: Array.isArray(custom.topicRules) ? custom.topicRules : base.topicRules,
    });
  });
}

export function saveSubjectRuleOverride(config: SubjectRuleConfig): SubjectRuleConfig {
  const base = DEFAULT_SUBJECT_RULE_MAP[config.id];
  if (!base) {
    throw new Error(`Unknown subject id: ${config.id}`);
  }
  const sanitized = validateSubjectRulePayload(config, config.id);
  const overrides = loadOverridesMap();
  overrides[config.id] = sanitized;
  persistOverridesMap(overrides);
  notifyListeners();
  return cloneRuleConfig(sanitized);
}

export function resetSubjectRuleOverride(id: SubjectId): SubjectRuleConfig {
  const overrides = loadOverridesMap();
  if (overrides[id]) {
    delete overrides[id];
    persistOverridesMap(overrides);
    notifyListeners();
  }
  return getDefaultSubjectRule(id);
}

function normalizePriority(val: unknown): TopicPriority {
  if (val === 'must-know' || val === 'high-yield' || val === 'spotter') return val;
  return 'high-yield';
}

export function validateSubjectRulePayload(
  raw: unknown,
  fallbackId: SubjectId,
): SubjectRuleConfig {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid JSON: expected a subject rule object.');
  }
  const obj = raw as Record<string, unknown>;
  const targetId =
    typeof obj.id === 'string' && obj.id in DEFAULT_SUBJECT_RULE_MAP
      ? (obj.id as SubjectId)
      : fallbackId;
  const base = DEFAULT_SUBJECT_RULE_MAP[targetId];

  const signatures = Array.isArray(obj.signatures)
    ? Array.from(
        new Set(
          obj.signatures
            .map((s) => String(s).trim().toLowerCase())
            .filter((s) => s.length > 0),
        ),
      )
    : [...base.signatures];

  const tableColumns = Array.isArray(obj.tableColumns)
    ? obj.tableColumns.map((c) => String(c).trim()).filter(Boolean)
    : [...base.tableColumns];

  const drillFocusAreas = Array.isArray(obj.drillFocusAreas)
    ? obj.drillFocusAreas.map((c) => String(c).trim()).filter(Boolean)
    : [...base.drillFocusAreas];

  const rawRules = Array.isArray(obj.topicRules) ? obj.topicRules : base.topicRules;
  const topicRules: SubjectTopicRule[] = rawRules
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r, idx) => {
      const keywords = Array.isArray(r.keywords)
        ? Array.from(
            new Set(
              r.keywords
                .map((k) => String(k).trim())
                .filter((k) => k.length > 0),
            ),
          )
        : [];
      const patterns = Array.isArray(r.patterns)
        ? r.patterns.map((p) => String(p).trim()).filter((p) => p.length > 0)
        : [];
      return {
        id:
          typeof r.id === 'string' && r.id.trim()
            ? r.id.trim()
            : `${targetId}-rule-${Date.now()}-${idx}`,
        name:
          typeof r.name === 'string' && r.name.trim()
            ? r.name.trim()
            : `Rule ${idx + 1}`,
        category:
          typeof r.category === 'string' && r.category.trim()
            ? r.category.trim()
            : 'High-Yield',
        priority: normalizePriority(r.priority),
        keywords,
        patterns,
        questionAngle:
          typeof r.questionAngle === 'string' && r.questionAngle.trim()
            ? r.questionAngle.trim()
            : 'High-yield NEET PG concept flagged for active recall.',
        cardTemplate:
          typeof r.cardTemplate === 'string' && r.cardTemplate.trim()
            ? r.cardTemplate.trim()
            : 'Explain the clinical exam pearl for {{term}}.',
        autoTapeHint: r.autoTapeHint !== false,
      };
    });

  return {
    ...base,
    logicSummary:
      typeof obj.logicSummary === 'string' && obj.logicSummary.trim()
        ? obj.logicSummary.trim()
        : base.logicSummary,
    aiDirective:
      typeof obj.aiDirective === 'string' && obj.aiDirective.trim()
        ? obj.aiDirective.trim()
        : base.aiDirective,
    customNotes: typeof obj.customNotes === 'string' ? obj.customNotes.trim() : undefined,
    signatures,
    tableColumns: tableColumns.length >= 2 ? tableColumns : base.tableColumns,
    drillFocusAreas,
    topicRules,
  };
}

export function exportSubjectRuleJson(config: SubjectRuleConfig): void {
  const cleanPayload: SubjectRuleConfig = {
    id: config.id,
    name: config.name,
    shortName: config.shortName,
    category: config.category,
    tier: config.tier,
    dailyWeightPct: config.dailyWeightPct,
    examQuestionsTarget: config.examQuestionsTarget,
    primaryMode: config.primaryMode,
    sprintEligible: config.sprintEligible,
    signatures: config.signatures,
    logicSummary: config.logicSummary,
    aiDirective: config.aiDirective,
    tableColumns: config.tableColumns,
    drillFocusAreas: config.drillFocusAreas,
    topicRules: config.topicRules,
    ...(config.customNotes ? { customNotes: config.customNotes } : {}),
  };
  triggerDownload(
    `${config.id}.json`,
    JSON.stringify(cleanPayload, null, 2),
    'application/json;charset=utf-8',
  );
}
