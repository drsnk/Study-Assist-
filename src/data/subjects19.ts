import type {
  SubjectDefinition,
  SubjectDetectionResult,
  SubjectId,
  SubjectRuleConfig,
  SubjectTier,
} from '../types/workbook';
import {
  DEFAULT_SUBJECT_RULE_LIST,
  DEFAULT_SUBJECT_RULE_MAP,
  getAllEffectiveSubjectRules,
  getEffectiveSubjectRule,
} from '../lib/subjectRuleRegistry';

export const TIER_META: Record<
  SubjectTier,
  { label: string; dailyWeight: string; description: string; accent: string }
> = {
  1: {
    label: 'Tier 1 · Core Giants',
    dailyWeight: '45% Daily Weight',
    description: 'Highest NEET PG yield & clinical algorithms',
    accent: 'var(--hy-crimson)',
  },
  2: {
    label: 'Tier 2 · High-Yield Pillars',
    dailyWeight: '35% Daily Weight',
    description: 'High-weightage tables, formulas & milestones',
    accent: 'var(--accent)',
  },
  3: {
    label: 'Tier 3 · Foundation & Short Sprints',
    dailyWeight: '20% Daily Weight',
    description: '1-Day Rapid Sprint, spotters & visual recall',
    accent: 'var(--hy-emerald)',
  },
};

export const SUBJECTS_19: SubjectDefinition[] = DEFAULT_SUBJECT_RULE_LIST;

export const SUBJECT_MAP: Record<SubjectId, SubjectDefinition> = DEFAULT_SUBJECT_RULE_MAP;

export function getSubjectById(id: SubjectId | undefined): SubjectRuleConfig {
  return getEffectiveSubjectRule(id);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Automatically detects which of the 19 NEET PG subjects a PDF belongs to by
 * scanning the filename, cover page, Table of Contents, and first 5 content pages
 * against the live 19-subject rule registry (including custom user signature additions).
 */
export function classifyPdfSubject(
  fileName: string,
  coverAndSampleText: string,
): SubjectDetectionResult {
  const liveSubjects = getAllEffectiveSubjectRules();
  const normalizedName = fileName.toLowerCase();
  const normalizedText = coverAndSampleText.toLowerCase();

  let bestSubject: SubjectRuleConfig = liveSubjects[0] ?? getEffectiveSubjectRule('medicine');
  let bestScore = -1;
  let bestMatched: string[] = [];

  for (const subject of liveSubjects) {
    let score = 0;
    const matched: string[] = [];

    // Direct subject name/shortName match in filename carries high weight
    if (
      normalizedName.includes(subject.id) ||
      normalizedName.includes(subject.shortName.toLowerCase()) ||
      normalizedName.includes(subject.name.toLowerCase())
    ) {
      score += 14;
      matched.push(subject.shortName);
    }

    // Direct subject name in cover / TOC / first 5 pages
    const nameRegex = new RegExp(`\\b${escapeRegExp(subject.name.toLowerCase())}\\b`, 'g');
    const nameHits = normalizedText.match(nameRegex);
    if (nameHits && nameHits.length > 0) {
      score += Math.min(14, nameHits.length * 4);
      if (!matched.includes(subject.shortName)) matched.push(subject.shortName);
    }

    // Primary signature keyword matching across cover + TOC + first 5 pages
    for (const sig of subject.signatures) {
      const cleanSig = sig.trim().toLowerCase();
      if (!cleanSig) continue;
      const regex = new RegExp(`\\b${escapeRegExp(cleanSig)}\\b`, 'g');
      const hits = normalizedText.match(regex);
      if (hits && hits.length > 0) {
        score += 3 + Math.min(5, hits.length);
        if (!matched.includes(sig)) matched.push(sig);
      } else if (normalizedName.includes(cleanSig)) {
        score += 5;
        if (!matched.includes(sig)) matched.push(sig);
      }
    }

    // Secondary boost from subject-specific topic rule keywords (lower weight so signatures lead)
    let topicBoost = 0;
    for (const rule of subject.topicRules) {
      for (const kw of rule.keywords) {
        const cleanKw = kw.trim().toLowerCase();
        if (cleanKw.length < 4) continue;
        if (normalizedText.includes(cleanKw)) {
          topicBoost += 1.5;
          if (matched.length < 8 && !matched.includes(kw)) {
            matched.push(kw);
          }
          if (topicBoost >= 10) break;
        }
      }
      if (topicBoost >= 10) break;
    }
    score += topicBoost;

    if (score > bestScore) {
      bestScore = score;
      bestSubject = subject;
      bestMatched = matched;
    }
  }

  const confidence =
    bestScore <= 0 ? 35 : Math.min(99, Math.round(45 + Math.min(54, bestScore * 2.1)));

  return {
    subjectId: bestSubject.id,
    tier: bestSubject.tier,
    confidence,
    matchedKeywords: bestMatched.slice(0, 6),
  };
}
