import type {
  PageAnalysis,
  TextBox,
  WorkbookDocumentMeta,
  WorkbookStudyState,
} from '../types/workbook';

export const SAMPLE_DOC_HASH = 'sample-marrow-pharma-v1';

export const SAMPLE_DOCUMENT_META: WorkbookDocumentMeta = {
  hash: SAMPLE_DOC_HASH,
  title: 'General Pharmacology — World of Revision (Sample)',
  fileName: 'Marrow_WOR_General_Pharmacology_Ch01.pdf',
  fileSize: 2_480_000,
  pageCount: 4,
  addedAt: Date.now() - 86_400_000,
  lastOpenedAt: Date.now(),
  lastPage: 1,
  isSample: true,
  subject: 'Pharmacology',
  subjectId: 'pharmacology',
  tier: 2,
  detectedKeywords: ['pharmacokinetics', 'AUC', 'Vd', 'CYP450', 'DOC', 'antagonist'],
  detectionConfidence: 98,
};

export const SAMPLE_PAGE_ANALYSES: Record<number, PageAnalysis> = {
  1: {
    pageNumber: 1,
    timestamps: [
      { time: '00:00:00', label: 'Pharmacokinetics: Absorption & Bioavailability' },
      { time: '00:09:30', label: 'First-Pass Metabolism & Apparent Vd' },
    ],
    highYieldRegions: [
      { id: 'hy-1-1', x: 0.16, y: 0.16, width: 0.68, height: 0.07, kind: 'formula', snippet: 'Bioavailability F = (AUC oral / AUC iv) × 100' },
      { id: 'hy-1-2', x: 0.16, y: 0.285, width: 0.68, height: 0.09, kind: 'capsule', snippet: 'High First-Pass Drugs: Nitroglycerin, Propranolol, Lidocaine, Morphine' },
      { id: 'hy-1-3', x: 0.16, y: 0.555, width: 0.68, height: 0.095, kind: 'doc', snippet: 'DOC for Acidic Drug Poisoning (Aspirin/Phenobarbitone): Urinary Alkalinization (NaHCO3)' },
      { id: 'hy-1-4', x: 0.16, y: 0.78, width: 0.68, height: 0.085, kind: 'ci', snippet: 'c/i in hepatic failure: High extraction drugs (↑ bioavailability dramatically)' },
    ],
    rawText: `Marrow World of Revision - General Pharmacology
00:00:00 Pharmacokinetics: Absorption & Bioavailability
Bioavailability (F) = (AUC oral / AUC IV) x 100. For IV route F = 100%.
m/c mechanism of drug absorption is passive diffusion (lipid soluble, unionized fraction).
00:09:30 First-Pass Metabolism & Apparent Volume of Distribution
High first-pass metabolism drugs (Testosterones, Lidocaine, Nitroglycerin, Propranolol, Morphine) are c/i orally or need high oral dose; Lidocaine is given IV d/t near-complete hepatic extraction.
Ion Trapping: Acidic drugs (Aspirin, Phenobarbitone) ionize in alkaline urine -> DOC for overdose is Sodium Bicarbonate (urinary alkalinization). Basic drugs (Amphetamine, Phencyclidine) trapped in acidic urine (NH4Cl).
Apparent Volume of Distribution: Vd = Dose / C0. High Vd (>42 L): Chloroquine (highest ~15,000 L), Digoxin, Amiodarone -> dialysis ineffective. Low Vd (~3-5 L): Warfarin, Heparin, Furosemide (high plasma protein binding).
s/e: displacement of Warfarin by NSAIDs/Sulfonamides -> ↑ bleeding risk.
Page 1`,
  },
  2: {
    pageNumber: 2,
    timestamps: [
      { time: '00:18:45', label: 'Zero-Order vs First-Order Kinetics' },
      { time: '00:28:10', label: 'Half-Life, Loading & Maintenance Dose' },
    ],
    highYieldRegions: [
      { id: 'hy-2-1', x: 0.16, y: 0.135, width: 0.68, height: 0.235, kind: 'capsule', snippet: 'Zero-Order vs First-Order Comparison Table' },
      { id: 'hy-2-2', x: 0.16, y: 0.39, width: 0.68, height: 0.095, kind: 'mnemonic', snippet: 'Zero Power Tea: Warfarin, Alcohol, Aspirin, Theophylline, Tolbutamide, Phenytoin' },
      { id: 'hy-2-3', x: 0.16, y: 0.55, width: 0.68, height: 0.13, kind: 'formula', snippet: 't1/2 = (0.693 × Vd) / CL; LD = (Css × Vd) / F; MD = (Css × CL) / F' },
      { id: 'hy-2-4', x: 0.16, y: 0.70, width: 0.68, height: 0.125, kind: 'doc', snippet: 'Steady State Css reached in 4-5 half-lives; Renal failure alters MD (↓ CL), NOT LD' },
    ],
    rawText: `Marrow World of Revision - General Pharmacology
00:18:45 Zero-Order vs First-Order Kinetics
First-Order Kinetics: Constant FRACTION eliminated per unit time; rate proportional to plasma concentration; t1/2 is constant; CL is constant; linear elimination.
Zero-Order Kinetics (Capacity-Limited / Saturation): Constant AMOUNT eliminated per unit time; rate independent of concentration; t1/2 increases with dose; CL decreases with dose.
Mnemonic Zero Power Tea (WATT-AP): Warfarin, Alcohol (Ethanol), Aspirin (high dose), Theophylline, Tolbutamide, Phenytoin. Phenytoin follows mixed/Michaelis-Menten kinetics (first-order at low dose -> zero-order near therapeutic ceiling -> s/e nystagmus, ataxia).
00:28:10 Half-Life, Loading & Maintenance Dose
t1/2 = (0.693 x Vd) / CL. Time to reach steady state (Css) = 4 to 5 half-lives (independent of dose or frequency).
Loading Dose (LD) = (Css x Vd) / F -> depends ONLY on Vd, NOT on CL (unchanged in renal/hepatic failure).
Maintenance Dose (MD) = (Css x CL) / F -> depends on Clearance (↓ MD in renal failure d/t ↓ CL).
Page 2`,
  },
  3: {
    pageNumber: 3,
    timestamps: [
      { time: '00:36:10', label: 'Dose-Response Curves (DRC) & Efficacy vs Potency' },
      { time: '00:44:50', label: 'Competitive vs Non-Competitive Antagonism' },
    ],
    highYieldRegions: [
      { id: 'hy-3-1', x: 0.16, y: 0.13, width: 0.68, height: 0.30, kind: 'capsule', snippet: 'Log Dose-Response Curve Shifts: Competitive vs Non-Competitive vs Partial Agonist' },
      { id: 'hy-3-2', x: 0.16, y: 0.485, width: 0.68, height: 0.16, kind: 'doc', snippet: 'Competitive: ↑ EC50, same Emax (surmountable). Non-Competitive: same EC50, ↓ Emax (insurmountable)' },
      { id: 'hy-3-3', x: 0.16, y: 0.665, width: 0.68, height: 0.135, kind: 'se', snippet: 'Partial Agonist (Pindolol, Buprenorphine): acts as antagonist in presence of full agonist -> precipitates withdrawal' },
    ],
    rawText: `Marrow World of Revision - General Pharmacology
00:36:10 Dose-Response Curves (DRC) & Efficacy vs Potency
Potency = EC50 (horizontal position; left shift = ↑ potency). Efficacy = Emax (vertical ceiling height; clinically more important than potency).
00:44:50 Competitive vs Non-Competitive Antagonism
Competitive Antagonist (e.g., Naloxone, Flumazenil, Atropine, Propranolol): Binds reversibly to same orthosteric site. Parallel rightward shift of DRC -> ↑ EC50 (↓ potency), Emax UNCHANGED (surmountable by ↑ agonist dose).
Non-Competitive / Irreversible Antagonist (e.g., Phenoxybenzamine on alpha receptors, Aspirin on COX-1): Binds allosterically or covalently. Flattens DRC -> ↓ Emax (insurmountable), EC50 UNCHANGED.
Partial Agonist (e.g., Buprenorphine, Pindolol, Buspirone): Intrinsic activity 0 < IA < 1. Produces submaximal Emax even at 100% receptor occupancy; c/i with full opioid agonist (Morphine) d/t precipitated withdrawal.
Inverse Agonist (e.g., Beta-carboline at GABA-A, Antihistamines at H1): Negative intrinsic activity (-1 to 0); stabilizes inactive receptor state.
DOC for Pheochromocytoma pre-op alpha blockade: Phenoxybenzamine (irreversible non-competitive alpha blocker).
Page 3`,
  },
  4: {
    pageNumber: 4,
    timestamps: [
      { time: '00:52:20', label: 'CYP450 Enzyme Inducers & Inhibitors' },
      { time: '01:02:15', label: 'Therapeutic Index & TDM Drugs' },
    ],
    highYieldRegions: [
      { id: 'hy-4-1', x: 0.16, y: 0.135, width: 0.68, height: 0.185, kind: 'mnemonic', snippet: 'Inducers (GPRS Cell Phone): Griseofulvin, Phenytoin, Rifampicin, Smoking, Carbamazepine, Phenobarbitone' },
      { id: 'hy-4-2', x: 0.16, y: 0.345, width: 0.68, height: 0.19, kind: 'mnemonic', snippet: 'Inhibitors (Vitamin K Cannot Cause Enzyme Inhibition): Valproate, Ketoconazole, Cimetidine, Ciprofloxacin, Erythromycin, Isoniazid' },
      { id: 'hy-4-3', x: 0.16, y: 0.595, width: 0.68, height: 0.19, kind: 'capsule', snippet: 'Narrow Therapeutic Index (TDM required): Digoxin, Lithium, Warfarin, Phenytoin, Theophylline, Aminoglycosides' },
    ],
    rawText: `Marrow World of Revision - General Pharmacology
00:52:20 CYP450 Enzyme Inducers & Inhibitors
CYP450 Inducers (takes 1-2 weeks -> ↑ metabolism -> ↓ plasma levels -> therapeutic failure, EXCEPT prodrugs like Clopidogrel/Codeine -> ↑ toxicity):
Mnemonic GPRS Cell Phone: Griseofulvin, Phenytoin, Rifampicin (potent CYP3A4/2C9 inducer), Smoking (CYP1A2 -> ↓ Theophylline levels), Carbamazepine (auto-induction), Phenobarbitone, St. John's Wort.
CYP450 Inhibitors (immediate onset -> ↓ metabolism -> ↑ plasma levels -> drug toxicity):
Mnemonic Vitamin K Cannot Cause Enzyme Inhibition: Valproate, Ketoconazole / Azoles, Cimetidine, Ciprofloxacin, Erythromycin / Clarithromycin (NOT Azithromycin), Isoniazid, Ritonavir (most potent CYP3A4 inhibitor), Grapefruit juice.
Clinical Pearl: Rifampicin + OCP -> breakthrough bleeding & contraceptive failure (use barrier contraception). Erythromycin + Warfarin -> ↑ INR & severe bleeding s/e.
01:02:15 Therapeutic Index & TDM Drugs
Therapeutic Index (TI) = TD50 / ED50 (or LD50 / ED50 in animals). Narrow TI drugs requiring TDM: Lithium (0.6-1.2 mEq/L), Digoxin, Warfarin, Phenytoin, Theophylline, Tacrolimus, Vancomycin, Aminoglycosides.
Page 4`,
  },
};

export function createSampleStudyState(): WorkbookStudyState {
  const now = Date.now();
  return {
    docHash: SAMPLE_DOC_HASH,
    bookmarkedPages: [1, 3],
    annotations: {
      strokes: [
        {
          id: 'sample-stroke-1',
          pageNumber: 1,
          tool: 'highlighter',
          color: '#facc15',
          width: 14,
          points: [
            { x: 0.19, y: 0.207, p: 0.6 },
            { x: 0.36, y: 0.207, p: 0.65 },
            { x: 0.56, y: 0.207, p: 0.7 },
          ],
          createdAt: now - 3_600_000,
        },
      ],
      stickyNotes: [
        {
          id: 'sample-note-1',
          pageNumber: 1,
          x: 0.72,
          y: 0.68,
          text: 'Exam Trap: Chloroquine has the highest Vd (~15,000 L) — hemodialysis CANNOT clear high-Vd drugs!',
          accent: 'amber',
          updatedAt: now - 3_500_000,
        },
        {
          id: 'sample-note-2',
          pageNumber: 4,
          x: 0.72,
          y: 0.44,
          text: 'Remember: Azithromycin does NOT inhibit CYP450 (unlike Erythromycin & Clarithromycin). Safe with Warfarin/Statins.',
          accent: 'emerald',
          updatedAt: now - 1_800_000,
        },
      ],
      mnemonics: [
        {
          id: 'sample-mnem-1',
          pageNumber: 2,
          trigger: 'Zero Power Tea (WATT-AP)',
          expansion: 'Warfarin · Alcohol · Aspirin (high dose) · Theophylline · Tolbutamide · Phenytoin -> Zero-Order Kinetics',
          highYieldTag: 'NEET PG Repeat',
          createdAt: now - 3_000_000,
        },
        {
          id: 'sample-mnem-2',
          pageNumber: 4,
          trigger: 'GPRS Cell Phone',
          expansion: 'Griseofulvin · Phenytoin · Rifampicin · Smoking · Carbamazepine · Phenobarbitone -> CYP450 Inducers',
          highYieldTag: 'CYP450',
          createdAt: now - 2_000_000,
        },
      ],
    },
    occlusionMasks: [
      {
        id: 'mask-1-1',
        pageNumber: 1,
        x: 0.34,
        y: 0.312,
        width: 0.33,
        height: 0.032,
        color: 'azure',
        label: 'High First-Pass Drugs',
        createdAt: now - 5000,
      },
      {
        id: 'mask-1-2',
        pageNumber: 1,
        x: 0.36,
        y: 0.596,
        width: 0.28,
        height: 0.032,
        color: 'crimson',
        label: 'DOC Acidic Poisoning',
        createdAt: now - 4500,
      },
      {
        id: 'mask-2-1',
        pageNumber: 2,
        x: 0.52,
        y: 0.242,
        width: 0.19,
        height: 0.034,
        color: 'amber',
        label: 'Zero-Order Rate',
        createdAt: now - 4000,
      },
      {
        id: 'mask-2-2',
        pageNumber: 2,
        x: 0.73,
        y: 0.312,
        width: 0.20,
        height: 0.034,
        color: 'azure',
        label: 'First-Order Half-Life',
        createdAt: now - 3500,
      },
      {
        id: 'mask-2-3',
        pageNumber: 2,
        x: 0.45,
        y: 0.618,
        width: 0.21,
        height: 0.035,
        color: 'crimson',
        label: 'Loading Dose Formula',
        createdAt: now - 3000,
      },
      {
        id: 'mask-3-1',
        pageNumber: 3,
        x: 0.445,
        y: 0.232,
        width: 0.215,
        height: 0.032,
        color: 'azure',
        label: 'Competitive Curve Label',
        createdAt: now - 2500,
      },
      {
        id: 'mask-3-2',
        pageNumber: 3,
        x: 0.445,
        y: 0.345,
        width: 0.235,
        height: 0.032,
        color: 'crimson',
        label: 'Non-Competitive Label',
        createdAt: now - 2000,
      },
    ],
    spacedRepetitionStats: {
      'page:1': {
        key: 'page:1',
        easinessFactor: 2.5,
        interval: 1,
        repetitions: 1,
        nextReviewAt: now - 60_000,
        lastReviewedAt: now - 86_400_000,
        lastRating: 'good',
      },
    },
    toc: [
      {
        id: 'ch-gen-pharma',
        title: 'Ch 01. General Pharmacology (PK & PD)',
        pageNumber: 1,
        endPage: 4,
        timestamp: '00:00:00',
        level: 1,
        subject: 'Pharmacology',
      },
      {
        id: 'sec-absorption',
        title: 'Absorption, Bioavailability & Ion Trapping',
        pageNumber: 1,
        timestamp: '00:00:00',
        level: 2,
      },
      {
        id: 'sec-kinetics',
        title: 'Zero-Order vs First-Order Kinetics & Dosing',
        pageNumber: 2,
        timestamp: '00:18:45',
        level: 2,
      },
      {
        id: 'sec-drc',
        title: 'Dose-Response Curves & Receptor Antagonism',
        pageNumber: 3,
        timestamp: '00:36:10',
        level: 2,
      },
      {
        id: 'sec-cyp',
        title: 'CYP450 Inducers, Inhibitors & TDM Drugs',
        pageNumber: 4,
        timestamp: '00:52:20',
        level: 2,
      },
    ],
    mcqProgress: {},
    studyPacks: {
      'ch-gen-pharma': {
        chapterId: 'ch-gen-pharma',
        chapterTitle: 'Ch 01. General Pharmacology (PK & PD)',
        subjectId: 'pharmacology',
        startPage: 1,
        endPage: 4,
        generatedAt: now - 7_200_000,
        source: 'builtin',
        flashcards: [
          {
            id: 'fc-1',
            chapterId: 'ch-gen-pharma',
            type: 'qa',
            front: 'Write the equations for First-Order Half-Life ($t_{1/2}$), Loading Dose ($LD$), and Maintenance Dose ($MD$).',
            back: '$$t_{1/2} = \\frac{0.693 \\times V_d}{CL}$$\n$$LD = \\frac{C_{ss} \\times V_d}{F} \\quad \\Big| \\quad MD = \\frac{C_{ss} \\times CL}{F}$$\nKey Rule: Renal/hepatic failure reduces $CL$ (adjust $MD$), while $LD$ remains unchanged.',
            tags: ['Pharmacology', 'PK_Formulas', 'HighYield'],
            pageRef: 2,
            isRedIcon: true,
          },
          {
            id: 'fc-2',
            chapterId: 'ch-gen-pharma',
            type: 'cloze',
            front: 'Bioavailability formula: $F = \\frac{[[\\dots]]}{[[\\dots]]} \\times 100$. Which antiarrhythmic has near-complete first-pass extraction and is therefore given IV?',
            back: '$F = \\frac{AUC_{oral}}{AUC_{iv}} \\times 100$\n**Lidocaine** (also Nitroglycerin, Propranolol, Morphine undergo extensive first-pass metabolism).',
            tags: ['Pharmacology', 'Bioavailability'],
            pageRef: 1,
            isRedIcon: true,
          },
          {
            id: 'fc-3',
            chapterId: 'ch-gen-pharma',
            type: 'qa',
            front: 'Which 6 classic drugs follow Zero-Order (capacity-limited) kinetics? (Mnemonic: Zero Power Tea)',
            back: '**W**arfarin, **A**lcohol (Ethanol), **A**spirin (high dose), **T**heophylline, **T**olbutamide, **P**henytoin.\nConstant **amount** eliminated per unit time; $t_{1/2}$ increases as dose increases.',
            tags: ['Pharmacology', 'Kinetics', 'Mnemonic'],
            pageRef: 2,
            isRedIcon: true,
          },
          {
            id: 'fc-4',
            chapterId: 'ch-gen-pharma',
            type: 'qa',
            front: 'How do Competitive vs Non-Competitive antagonists alter $EC_{50}$ (potency) and $E_{max}$ (efficacy) on a log DRC?',
            back: '**Competitive** (e.g., Naloxone, Flumazenil): Parallel right shift → $\\uparrow EC_{50}$, $E_{max}$ **unchanged** (surmountable).\n**Non-Competitive** (e.g., Phenoxybenzamine): Flattened curve → $EC_{50}$ **unchanged**, $\\downarrow E_{max}$ (insurmountable).',
            tags: ['Pharmacology', 'DRC', 'Antagonism'],
            pageRef: 3,
            isRedIcon: true,
            isSpotter: true,
          },
          {
            id: 'fc-5',
            chapterId: 'ch-gen-pharma',
            type: 'cloze',
            front: 'Time required to reach steady-state plasma concentration ($C_{ss}$) during constant-rate infusion is [[4 to 5 half-lives]] and depends ONLY on [[$t_{1/2}$]].',
            back: '**4–5 half-lives** (93.75% at 4 $t_{1/2}$, 96.9% at 5 $t_{1/2}$). Independent of dose size or dosing interval.',
            tags: ['Pharmacology', 'SteadyState'],
            pageRef: 2,
          },
          {
            id: 'fc-6',
            chapterId: 'ch-gen-pharma',
            type: 'qa',
            front: 'What is the Drug of Choice (DOC) to enhance renal elimination in Aspirin or Phenobarbitone overdose, and why?',
            back: '**IV Sodium Bicarbonate ($\\text{NaHCO}_3$)** — causes urinary alkalinization and **ion trapping** of weak acids in their ionized, water-soluble form, preventing tubular reabsorption.',
            tags: ['Pharmacology', 'Toxicology', 'DOC'],
            pageRef: 1,
          },
          {
            id: 'fc-7',
            chapterId: 'ch-gen-pharma',
            type: 'qa',
            front: 'Which macrolide antibiotic does NOT inhibit CYP450 enzymes and is safest alongside Warfarin or Statins?',
            back: '**Azithromycin** (whereas Erythromycin and Clarithromycin are potent CYP3A4 inhibitors causing $\\uparrow$ INR / myopathy).',
            tags: ['Pharmacology', 'CYP450', 'DrugInteractions'],
            pageRef: 4,
          },
          {
            id: 'fc-8',
            chapterId: 'ch-gen-pharma',
            type: 'qa',
            front: 'Why is hemodialysis ineffective for Chloroquine, Digoxin, or Tricyclic Antidepressant overdose?',
            back: 'They have a very large **Apparent Volume of Distribution ($V_d \\gg 42\\text{ L}$)** (Chloroquine $\\approx 15{,}000\\text{ L}$), sequestered extensively in tissues rather than plasma.',
            tags: ['Pharmacology', 'Vd', 'HighYield'],
            pageRef: 1,
          },
        ],
        mcqs: [
          {
            id: 'mcq-1',
            chapterId: 'ch-gen-pharma',
            vignette:
              'A 62-year-old man with chronic kidney disease (eGFR 22 mL/min) develops rapid atrial fibrillation and requires immediate digitalization. Compared to a patient with normal renal function, how should his Loading Dose (LD) and Maintenance Dose (MD) of Digoxin be adjusted?',
            options: [
              'Reduce both Loading Dose and Maintenance Dose by 50%',
              'Keep Loading Dose unchanged; reduce Maintenance Dose',
              'Increase Loading Dose; keep Maintenance Dose unchanged',
              'Reduce Loading Dose; keep Maintenance Dose unchanged',
            ],
            correctIndex: 1,
            explanation:
              'Loading dose depends solely on Apparent Volume of Distribution (LD = Css × Vd / F) and is independent of renal clearance. Maintenance dose depends directly on clearance (MD = Css × CL / F), so renal impairment requires reducing MD (or widening the dosing interval) to prevent Digoxin toxicity.',
            highYieldPearl: 'Renal/hepatic failure alters MD (via ↓ CL) and t1/2, NOT the initial Loading Dose.',
            pageRef: 2,
            subjectTag: 'Pharmacokinetics',
          },
          {
            id: 'mcq-2',
            chapterId: 'ch-gen-pharma',
            vignette:
              'A 28-year-old woman on combined oral contraceptive pills (OCPs) is started on 4-drug ATT (HRZE) for pulmonary tuberculosis. Two months later she presents with breakthrough spotting and a positive urine pregnancy test. Which drug mechanism explains this failure?',
            options: [
              'Isoniazid-mediated inhibition of CYP2C19',
              'Rifampicin-mediated induction of CYP3A4 accelerating ethinylestradiol clearance',
              'Ethambutol displacement of estrogen from SHBG',
              'Pyrazinamide competitive antagonism at estrogen receptors',
            ],
            correctIndex: 1,
            explanation:
              'Rifampicin is a potent CYP3A4/CYP2C9 enzyme inducer (GPRS Cell Phone mnemonic). Induction accelerates hepatic metabolism of OCP steroids, lowering plasma levels below contraceptive efficacy.',
            highYieldPearl: 'Always advise barrier contraception or alternative methods when co-prescribing Rifampicin.',
            pageRef: 4,
            subjectTag: 'Drug Interactions',
          },
          {
            id: 'mcq-3',
            chapterId: 'ch-gen-pharma',
            vignette:
              'In an isolated vascular smooth muscle assay, adding Drug X shifts the Norepinephrine log dose-response curve downward with a 45% reduction in Emax, while the EC50 remains identical. Increasing Norepinephrine concentration 100-fold fails to restore maximal contraction. Drug X is most likely:',
            options: [
              'Prazosin',
              'Phentolamine',
              'Phenoxybenzamine',
              'Pindolol',
            ],
            correctIndex: 2,
            explanation:
              'Phenoxybenzamine binds covalently (irreversibly) to alpha-adrenergic receptors, acting as a non-competitive antagonist. This produces an insurmountable depression of Emax without changing the EC50 of remaining spare receptors.',
            highYieldPearl: 'Competitive = ↑ EC50, same Emax (Prazosin/Phentolamine). Non-competitive = same EC50, ↓ Emax (Phenoxybenzamine).',
            pageRef: 3,
            subjectTag: 'Pharmacodynamics',
          },
          {
            id: 'mcq-4',
            chapterId: 'ch-gen-pharma',
            vignette:
              'A 45-year-old man with generalized tonic-clonic epilepsy has his Phenytoin dose increased modestly from 300 mg/day to 400 mg/day. Ten days later he develops horizontal nystagmus, slurred speech, and truncal ataxia with a disproportionately massive jump in plasma phenytoin level. This phenomenon occurs because:',
            options: [
              'Phenytoin follows strict first-order elimination at all serum concentrations',
              'Hepatic metabolizing enzymes become saturated, shifting elimination to zero-order kinetics',
              'Phenytoin induces its own renal tubular reabsorption',
              'Protein binding exceeds 99% at higher doses',
            ],
            correctIndex: 1,
            explanation:
              'Phenytoin exhibits Michaelis-Menten (saturation/mixed) kinetics: first-order at low concentrations, switching to zero-order near the upper therapeutic window. Once enzymes saturate, a constant amount is eliminated per hour, so small dose hikes trigger steep, non-linear plasma spikes.',
            highYieldPearl: 'Zero-order drugs (Zero Power Tea) show disproportionate toxicity on small dose increments.',
            pageRef: 2,
            subjectTag: 'Kinetics',
          },
          {
            id: 'mcq-5',
            chapterId: 'ch-gen-pharma',
            vignette:
              'A chronic heroin user taking methadone maintenance accidentally receives an injection of Buprenorphine for acute postoperative pain and immediately develops severe diaphoresis, piloerection, lacrimation, and agitation. What pharmacodynamic property of Buprenorphine caused this?',
            options: [
              'Inverse agonism at mu-opioid receptors',
              'Competitive irreversible blockade of kappa receptors',
              'High-affinity partial agonism displacing full agonist methadone at mu receptors',
              'CYP3A4 auto-induction clearing methadone within minutes',
            ],
            correctIndex: 2,
            explanation:
              'Buprenorphine is a high-affinity partial agonist at mu-opioid receptors (0 < intrinsic activity < 1). In the presence of a full agonist (methadone/morphine), it competitively displaces the full agonist and lowers net receptor activation, precipitating acute withdrawal.',
            highYieldPearl: 'Partial agonists act as functional antagonists in the presence of a full agonist.',
            pageRef: 3,
            subjectTag: 'Receptors',
          },
        ],
        tableDrills: [
          {
            id: 'tbl-1',
            chapterId: 'ch-gen-pharma',
            title: 'Zero-Order vs First-Order Kinetics',
            columns: ['Parameter', 'First-Order Kinetics', 'Zero-Order (Saturation)'],
            rows: [
              ['Elimination Rate', 'Constant fraction / time', 'Constant amount / time'],
              ['Half-Life (t1/2)', 'Constant', 'Increases with dose'],
              ['Clearance (CL)', 'Constant', 'Decreases with dose'],
              ['Concentration vs Time', 'Exponential (curved)', 'Linear (straight line)'],
              ['Classic Drugs', 'Most drugs (>95%)', 'Phenytoin, Ethanol, Warfarin, Aspirin'],
            ],
            maskedCells: [
              { row: 0, col: 1 },
              { row: 0, col: 2 },
              { row: 1, col: 2 },
              { row: 2, col: 2 },
              { row: 3, col: 1 },
              { row: 4, col: 2 },
            ],
            pageRef: 2,
          },
          {
            id: 'tbl-2',
            chapterId: 'ch-gen-pharma',
            title: 'Receptor Antagonism DRC Signatures',
            columns: ['Type', 'EC50 (Potency)', 'Emax (Efficacy)', 'Prototypes'],
            rows: [
              ['Competitive', 'Increased (right shift)', 'Unchanged', 'Naloxone, Atropine, Flumazenil'],
              ['Non-Competitive', 'Unchanged', 'Decreased (flattened)', 'Phenoxybenzamine, Aspirin'],
              ['Partial Agonist', 'Variable (high affinity)', 'Submaximal (0 < IA < 1)', 'Buprenorphine, Pindolol'],
              ['Inverse Agonist', 'Binds constitutive receptor', 'Negative (< 0)', 'Beta-carboline, H1 blockers'],
            ],
            maskedCells: [
              { row: 0, col: 1 },
              { row: 0, col: 2 },
              { row: 1, col: 2 },
              { row: 1, col: 3 },
              { row: 2, col: 3 },
              { row: 3, col: 2 },
            ],
            pageRef: 3,
          },
        ],
      },
    },
    updatedAt: now,
  };
}

/**
 * Renders an authentic, publication-grade Marrow "World of Revision" sample workbook page
 * onto an HTML5 <canvas> at high DPI, matching recto (odd: right active space) and
 * verso (even: left active space) workbook geometry.
 */
export function renderSampleWorkbookPage(
  canvas: HTMLCanvasElement,
  pageNumber: number,
  cssWidth: number,
  cssHeight: number,
): TextBox[] {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.25);
  canvas.width = Math.floor(cssWidth * dpr);
  canvas.height = Math.floor(cssHeight * dpr);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  const recordedBoxes: TextBox[] = [];

  ctx.save();
  ctx.scale(dpr, dpr);

  // Coordinate space normalized to logical 800 x 1131 (A4 aspect)
  const scaleX = cssWidth / 800;
  const scaleY = cssHeight / 1131;
  ctx.scale(scaleX, scaleY);

  // Crisp workbook paper sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 800, 1131);

  // Clean full-page symmetric workbook layout (no restricted Active Space band)
  const contentX = 136;
  const contentW = 528;

  // Running top header & footer
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MARROW · WORLD OF REVISION · PHARMACOLOGY', contentX, 42);

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(contentX, 54);
  ctx.lineTo(contentX + contentW, 54);
  ctx.stroke();

  // Footer
  ctx.beginPath();
  ctx.moveTo(contentX, 1082);
  ctx.lineTo(contentX + contentW, 1082);
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 11px "IBM Plex Mono", monospace';
  ctx.fillText(`Ch 01 · General Pharmacology`, contentX, 1104);
  ctx.textAlign = 'right';
  ctx.fillText(`Page ${pageNumber} / 4`, contentX + contentW, 1104);
  ctx.textAlign = 'left';

  // Instrument ctx.fillText for exact word-level normalized TextBox capture on study content
  const originalFillText = ctx.fillText.bind(ctx);
  ctx.fillText = ((text: string, x: number, y: number, maxWidth?: number) => {
    if (maxWidth !== undefined) {
      originalFillText(text, x, y, maxWidth);
    } else {
      originalFillText(text, x, y);
    }
    const str = String(text ?? '');
    if (!str.trim()) return;
    const align = ctx.textAlign;
    const totalW = ctx.measureText(str).width;
    const baseStartX =
      align === 'center' ? x - totalW / 2 : align === 'right' || align === 'end' ? x - totalW : x;

    const fontMatch = ctx.font.match(/(\d+(?:\.\d+)?)px/);
    const fontPx = fontMatch ? parseFloat(fontMatch[1]) : 13;
    const tokenRegex = /\S+/g;
    let m: RegExpExecArray | null;
    while ((m = tokenRegex.exec(str)) !== null) {
      const word = m[0];
      const prefixW = ctx.measureText(str.slice(0, m.index)).width;
      const metrics = ctx.measureText(word);
      const wordW = Math.max(2, metrics.width);
      const ascent =
        metrics.actualBoundingBoxAscent > 0 ? metrics.actualBoundingBoxAscent : fontPx * 0.82;
      const descent =
        metrics.actualBoundingBoxDescent > 0 ? metrics.actualBoundingBoxDescent : fontPx * 0.22;

      const left = (baseStartX + prefixW) / 800;
      const top = (y - ascent) / 1131;
      const width = wordW / 800;
      const height = (ascent + descent) / 1131;
      if (width > 0 && height > 0) {
        recordedBoxes.push({
          x: Math.max(0, Math.min(1, left)),
          y: Math.max(0, Math.min(1, top)),
          width: Math.min(1 - Math.max(0, left), width),
          height: Math.min(1 - Math.max(0, top), height),
          text: word,
        });
      }
    }
  }) as typeof ctx.fillText;

  // Helper drawing primitives
  const drawTimestamp = (y: number, time: string, heading: string) => {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(contentX, y - 13, 68, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 10.5px "IBM Plex Mono", monospace';
    ctx.fillText(time, contentX + 7, y);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(heading, contentX + 78, y + 1);
  };

  const drawRedCapsule = (x: number, y: number, label: string) => {
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(x, y - 11, w, 15);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, x + 7, y);
    return w;
  };

  const drawCalloutBox = (
    x: number,
    y: number,
    w: number,
    h: number,
    bg: string,
    border: string,
  ) => {
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(x, y, w, h);
  };

  if (pageNumber === 1) {
    drawTimestamp(92, '00:00:00', '1. Absorption, Bioavailability & First-Pass');

    ctx.fillStyle = '#1E293B';
    ctx.font = '500 13.5px "DM Sans", sans-serif';
    ctx.fillText('• m/c mechanism of absorption: Passive diffusion (lipid soluble, unionized).', contentX, 128);
    ctx.fillText('• Weak acids absorb best in stomach; weak bases in duodenum/jejunum.', contentX, 152);

    // Formula box
    drawCalloutBox(contentX, 182, contentW, 74, '#F0F9FF', '#7DD3FC');
    ctx.fillStyle = '#0369A1';
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('BIOAVAILABILITY (F) & APPARENT VOLUME OF DISTRIBUTION (Vd)', contentX + 14, 204);
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    ctx.fillText('F = (AUC oral / AUC iv) × 100      |      Vd = Dose / C0', contentX + 14, 234);

    // First pass block
    drawTimestamp(298, '00:09:30', 'First-Pass Metabolism (Presystemic)');
    drawCalloutBox(contentX, 322, contentW, 102, '#FEF2F2', '#FCA5A5');
    const capW = drawRedCapsule(contentX + 14, 344, 'HIGH YIELD');
    ctx.fillStyle = '#991B1B';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Drugs with High First-Pass Metabolism (Oral Bioavailability ↓):', contentX + 22 + capW, 344);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 14px "DM Sans", sans-serif';
    ctx.fillText('Nitroglycerin · Propranolol · Lidocaine · Morphine · Testosterone', contentX + 14, 372);
    ctx.fillStyle = '#334155';
    ctx.font = '500 12.5px "DM Sans", sans-serif';
    ctx.fillText('• Lidocaine is c/i orally (near-100% hepatic extraction) → given IV.', contentX + 14, 398);
    ctx.fillText('• Nitroglycerin given sublingual/transdermal to bypass portal circulation.', contentX + 14, 415);

    // Plasma Concentration vs Time Curve illustration
    drawCalloutBox(contentX, 448, contentW, 154, '#FFFFFF', '#CBD5E1');
    ctx.fillStyle = '#475569';
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PLASMA CONCENTRATION VS TIME (IV BOLUS VS ORAL AUC)', contentX + 14, 468);

    // Axes
    const ax = contentX + 54;
    const ay = 578;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ax, 482);
    ctx.lineTo(ax, ay);
    ctx.lineTo(contentX + 490, ay);
    ctx.stroke();

    // IV curve
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ax + 2, 492);
    ctx.quadraticCurveTo(ax + 90, 545, contentX + 470, 572);
    ctx.stroke();

    // Oral curve
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.bezierCurveTo(ax + 45, 502, ax + 115, 514, contentX + 470, 574);
    ctx.stroke();

    ctx.fillStyle = '#0284C7';
    ctx.font = '700 11px "IBM Plex Mono", monospace';
    ctx.fillText('IV Bolus (F=100%)', ax + 24, 504);
    ctx.fillStyle = '#DC2626';
    ctx.fillText('Oral (Cmax, Tmax)', ax + 140, 526);
    ctx.fillStyle = '#64748B';
    ctx.fillText('Time →', contentX + 440, 594);

    // Ion trapping & DOC
    drawCalloutBox(contentX, 628, contentW, 108, '#F8FAFC', '#CBD5E1');
    const docW = drawRedCapsule(contentX + 14, 650, 'DOC');
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Ion Trapping in Drug Overdose', contentX + 22 + docW, 650);
    ctx.font = '500 13px "DM Sans", sans-serif';
    ctx.fillText('• Acidic drugs (Aspirin, Phenobarbitone): Alkalinize urine → IV NaHCO3', contentX + 14, 682);
    ctx.fillText('• Basic drugs (Amphetamine, Phencyclidine): Acidify urine → NH4Cl', contentX + 14, 706);
    ctx.fillStyle = '#475569';
    ctx.fillText('  Principle: Ionized (polar) drug cannot cross renal tubule → ↑ excretion.', contentX + 14, 725);

    // High Vd vs Low Vd
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Volume of Distribution (Vd) Clinical Correlations:', contentX, 774);
    ctx.font = '500 13px "DM Sans", sans-serif';
    ctx.fillStyle = '#1E293B';
    ctx.fillText('• Very High Vd (>42 L): Chloroquine (~15,000 L), Digoxin, Amiodarone.', contentX, 800);
    ctx.fillText('  → Sequestered in tissues; Hemodialysis is INEFFECTIVE.', contentX, 822);
    ctx.fillText('• Low Vd (3–5 L): Warfarin, Heparin, Furosemide (high plasma protein binding).', contentX, 848);

    drawCalloutBox(contentX, 882, contentW, 88, '#FFFBEB', '#FCD34D');
    const ciW = drawRedCapsule(contentX + 14, 905, 'c/i & s/e');
    ctx.fillStyle = '#92400E';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Protein Binding Displacement & Hepatic Failure', contentX + 22 + ciW, 905);
    ctx.fillStyle = '#1E293B';
    ctx.font = '500 12.5px "DM Sans", sans-serif';
    ctx.fillText('• NSAIDs / Sulfonamides displace Warfarin from albumin → ↑ free drug → bleeding s/e.', contentX + 14, 934);
    ctx.fillText('• High-extraction drugs c/i at standard oral dose in cirrhosis d/t ↓ first-pass.', contentX + 14, 956);
  } else if (pageNumber === 2) {
    drawTimestamp(92, '00:18:45', '2. Zero-Order vs First-Order Kinetics');

    ctx.fillStyle = '#334155';
    ctx.font = '500 13px "DM Sans", sans-serif';
    ctx.fillText('Most drugs (>95%) follow First-Order kinetics. Zero-order occurs when enzymes saturate.', contentX, 126);

    // High-yield comparison table
    const tx = contentX;
    const ty = 152;
    const colW = [164, 182, 182];
    const rowH = 44;
    const tableRows = [
      ['Parameter', 'Zero-Order (Saturation)', 'First-Order Kinetics'],
      ['Elimination Rate', 'Constant AMOUNT / time', 'Constant FRACTION / time'],
      ['Rate vs Plasma [C]', 'Independent of [C]', 'Proportional to [C]'],
      ['Half-Life (t1/2)', 'Increases with dose', 'Constant (independent)'],
      ['Clearance (CL)', 'Decreases with dose', 'Constant'],
      ['Plasma Curve', 'Linear (straight line)', 'Exponential (curved)'],
    ];

    tableRows.forEach((row, rIdx) => {
      const y = ty + rIdx * rowH;
      ctx.fillStyle = rIdx === 0 ? '#0F172A' : rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      ctx.fillRect(tx, y, contentW, rowH);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.strokeRect(tx, y, contentW, rowH);

      let cx = tx;
      row.forEach((cell, cIdx) => {
        if (cIdx > 0) {
          ctx.beginPath();
          ctx.moveTo(cx, y);
          ctx.lineTo(cx, y + rowH);
          ctx.stroke();
        }
        ctx.fillStyle = rIdx === 0 ? '#FFFFFF' : cIdx === 0 ? '#0F172A' : '#1E293B';
        ctx.font =
          rIdx === 0 || cIdx === 0
            ? '700 12.5px "Plus Jakarta Sans", sans-serif'
            : '500 12.5px "DM Sans", sans-serif';
        ctx.fillText(cell, cx + 10, y + 26);
        cx += colW[cIdx];
      });
    });

    // Mnemonic box
    drawCalloutBox(contentX, 444, contentW, 108, '#FEF2F2', '#FCA5A5');
    const mW = drawRedCapsule(contentX + 14, 468, 'MNEMONIC');
    ctx.fillStyle = '#991B1B';
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Zero-Order Drugs — "Zero Power Tea" (WATT-AP)', contentX + 22 + mW, 468);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13.5px "DM Sans", sans-serif';
    ctx.fillText('Warfarin · Alcohol (Ethanol) · Aspirin (high) · Theophylline · Tolbutamide · Phenytoin', contentX + 14, 498);
    ctx.fillStyle = '#334155';
    ctx.font = '500 12.5px "DM Sans", sans-serif';
    ctx.fillText('• Phenytoin shows Michaelis-Menten (mixed) kinetics → tiny dose hike → nystagmus/ataxia s/e.', contentX + 14, 526);

    // Dosing formulas
    drawTimestamp(596, '00:28:10', 'Half-Life, Loading & Maintenance Dose');
    drawCalloutBox(contentX, 622, contentW, 146, '#F0F9FF', '#7DD3FC');
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 14.5px "IBM Plex Mono", monospace';
    ctx.fillText('1) Half-Life:          t1/2 = (0.693 × Vd) / CL', contentX + 16, 656);
    ctx.fillText('2) Loading Dose:       LD   = (Css × Vd) / F', contentX + 16, 694);
    ctx.fillText('3) Maintenance Dose:   MD   = (Css × CL) / F', contentX + 16, 732);

    // Steady state rules
    drawCalloutBox(contentX, 796, contentW, 142, '#ECFDF5', '#6EE7B7');
    const ruleW = drawRedCapsule(contentX + 14, 820, 'HIGH YIELD');
    ctx.fillStyle = '#065F46';
    ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Steady State (Css) & Organ Failure Rules', contentX + 22 + ruleW, 820);
    ctx.fillStyle = '#0F172A';
    ctx.font = '500 13px "DM Sans", sans-serif';
    ctx.fillText('• Time to reach Steady State (Css) = 4 to 5 half-lives (94–97% complete).', contentX + 14, 852);
    ctx.fillText('• Time to Css depends ONLY on t1/2 — independent of dose or frequency.', contentX + 14, 878);
    ctx.fillText('• In Renal/Hepatic Failure: CL ↓ → reduce Maintenance Dose (MD).', contentX + 14, 904);
    ctx.fillText('• Loading Dose (LD) depends only on Vd → UNCHANGED in renal failure.', contentX + 14, 926);
  } else if (pageNumber === 3) {
    drawTimestamp(92, '00:36:10', '3. Dose-Response Curves & Antagonism');

    ctx.fillStyle = '#334155';
    ctx.font = '500 13px "DM Sans", sans-serif';
    ctx.fillText('Potency = EC50 (left shift = ↑ potency). Efficacy = Emax (ceiling height; clinically decisive).', contentX, 126);

    // DRC Graph box
    drawCalloutBox(contentX, 150, contentW, 338, '#FFFFFF', '#CBD5E1');
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('LOG DOSE-RESPONSE CURVE (DRC) SHIFTS', contentX + 16, 174);

    const gx = contentX + 60;
    const gy = 438;
    const gw = 435;
    const gh = 230;

    // Gridlines
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(gx, gy - gh * 0.5);
    ctx.lineTo(gx + gw, gy - gh * 0.5);
    ctx.moveTo(gx, gy - gh);
    ctx.lineTo(gx + gw, gy - gh);
    ctx.stroke();
    ctx.setLineDash([]);

    // Axes
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx, gy - gh - 12);
    ctx.lineTo(gx, gy);
    ctx.lineTo(gx + gw, gy);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '600 10.5px "IBM Plex Mono", monospace';
    ctx.fillText('Emax', gx - 42, gy - gh + 4);
    ctx.fillText('50%', gx - 34, gy - gh * 0.5 + 4);
    ctx.fillText('Log [Agonist Dose] →', gx + gw - 140, gy + 24);

    // Helper sigmoid plotter
    const plotSigmoid = (
      xMid: number,
      maxHeight: number,
      color: string,
      dash: number[] = [],
    ) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i <= 100; i++) {
        const px = gx + (i / 100) * gw;
        const t = (i - xMid) / 9;
        const val = maxHeight / (1 + Math.exp(-t));
        const py = gy - val;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };

    // Agonist alone
    plotSigmoid(34, gh, '#0284C7');
    // Competitive antagonist (parallel right shift, same Emax)
    plotSigmoid(62, gh, '#7C3AED', [6, 3]);
    // Non-competitive antagonist (same EC50, depressed Emax)
    plotSigmoid(34, gh * 0.54, '#DC2626');
    // Partial agonist
    plotSigmoid(40, gh * 0.36, '#059669', [3, 3]);

    // Curve labels (aligned with pre-loaded occlusion masks on page 3)
    ctx.fillStyle = '#0284C7';
    ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Agonist Alone', gx + 75, 222);

    ctx.fillStyle = '#7C3AED';
    ctx.fillText('+ Competitive (↑EC50, =Emax)', gx + 258, 282);

    ctx.fillStyle = '#DC2626';
    ctx.fillText('+ Non-Competitive (↓Emax)', gx + 258, 408);

    ctx.fillStyle = '#059669';
    ctx.fillText('Partial Agonist (0 < IA < 1)', gx + 235, 366);

    // Antagonism breakdown
    drawTimestamp(528, '00:44:50', 'Antagonist Clinical Profiles');
    drawCalloutBox(contentX, 550, contentW, 178, '#F8FAFC', '#CBD5E1');
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('1. Competitive (Reversible): Naloxone, Flumazenil, Atropine, Propranolol', contentX + 14, 578);
    ctx.fillStyle = '#334155';
    ctx.font = '500 12.5px "DM Sans", sans-serif';
    ctx.fillText('   • Surmountable by ↑ agonist dose → parallel rightward shift (↑ EC50, Emax unchanged).', contentX + 14, 600);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('2. Non-Competitive / Irreversible: Phenoxybenzamine (α), Aspirin (COX-1)', contentX + 14, 636);
    ctx.fillStyle = '#334155';
    ctx.font = '500 12.5px "DM Sans", sans-serif';
    ctx.fillText('   • Insurmountable → ↓ Emax (efficacy drops), EC50 unchanged.', contentX + 14, 658);
    const docW3 = drawRedCapsule(contentX + 14, 692, 'DOC');
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 12.5px "DM Sans", sans-serif';
    ctx.fillText('Pheochromocytoma pre-op α-blockade: Phenoxybenzamine.', contentX + 22 + docW3, 692);

    // Partial & Inverse Agonist card
    drawCalloutBox(contentX, 756, contentW, 148, '#FEF2F2', '#FCA5A5');
    const seW = drawRedCapsule(contentX + 14, 780, 's/e & c/i');
    ctx.fillStyle = '#991B1B';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Partial Agonists vs Inverse Agonists', contentX + 22 + seW, 780);
    ctx.fillStyle = '#1E293B';
    ctx.font = '500 12.8px "DM Sans", sans-serif';
    ctx.fillText('• Partial Agonist (Buprenorphine, Pindolol, Buspirone): 0 < IA < 1.', contentX + 14, 812);
    ctx.fillText('  c/i with full opioid agonist (Morphine/Methadone) → precipitates withdrawal!', contentX + 14, 836);
    ctx.fillText('• Inverse Agonist (β-carboline at GABA-A, H1 blockers): Negative IA (-1 to 0).', contentX + 14, 868);
    ctx.fillText('  Stabilizes inactive receptor conformation → opposite effect to agonist.', contentX + 14, 890);
  } else {
    drawTimestamp(92, '00:52:20', '4. CYP450 Inducers, Inhibitors & TDM');

    // Inducers box
    drawCalloutBox(contentX, 156, contentW, 206, '#FFFBEB', '#FCD34D');
    const indW = drawRedCapsule(contentX + 14, 180, 'INDUCERS');
    ctx.fillStyle = '#92400E';
    ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Mnemonic: "GPRS Cell Phone" (Onset: 1–2 weeks)', contentX + 22 + indW, 180);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13.5px "DM Sans", sans-serif';
    ctx.fillText('Griseofulvin · Phenytoin · Rifampicin · Smoking · Carbamazepine · Phenobarbitone', contentX + 14, 214);
    ctx.fillStyle = '#334155';
    ctx.font = '500 12.8px "DM Sans", sans-serif';
    ctx.fillText('• ↑ Hepatic CYP synthesis → ↓ plasma levels of co-drugs → therapeutic failure.', contentX + 14, 246);
    ctx.fillText('• Exception: Prodrugs (Clopidogrel, Codeine) → ↑ active metabolite → toxicity.', contentX + 14, 272);
    ctx.fillText('• Carbamazepine shows auto-induction; Smoking induces CYP1A2 (↓ Theophylline).', contentX + 14, 298);
    ctx.fillText('• Rifampicin + OCP → contraceptive failure (c/i without backup barrier).', contentX + 14, 326);

    // Inhibitors box
    drawCalloutBox(contentX, 392, contentW, 210, '#FEF2F2', '#FCA5A5');
    const inhW = drawRedCapsule(contentX + 14, 416, 'INHIBITORS');
    ctx.fillStyle = '#991B1B';
    ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('"Vitamin K Cannot Cause Enzyme Inhibition" (Immediate)', contentX + 22 + inhW, 416);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13.5px "DM Sans", sans-serif';
    ctx.fillText('Valproate · Ketoconazole · Cimetidine · Ciprofloxacin · Erythromycin · Isoniazid', contentX + 14, 450);
    ctx.fillStyle = '#334155';
    ctx.font = '500 12.8px "DM Sans", sans-serif';
    ctx.fillText('• Ritonavir = most potent CYP3A4 inhibitor (used as PK booster in HIV/Paxlovid).', contentX + 14, 482);
    ctx.fillText('• Grapefruit juice inhibits intestinal CYP3A4 → ↑ Statin / CCB levels.', contentX + 14, 508);
    ctx.fillText('• Erythromycin / Clarithromycin inhibit CYP → Warfarin bleeding s/e.', contentX + 14, 534);
    ctx.fillStyle = '#047857';
    ctx.font = '700 12.8px "DM Sans", sans-serif';
    ctx.fillText('• Clinical Pearl: Azithromycin is NOT a CYP inhibitor (safe alternative).', contentX + 14, 566);

    // TDM & Therapeutic Index
    drawTimestamp(652, '01:02:15', 'Therapeutic Index & TDM Drugs');
    drawCalloutBox(contentX, 678, contentW, 210, '#F0F9FF', '#7DD3FC');
    ctx.fillStyle = '#0369A1';
    ctx.font = '700 13px "IBM Plex Mono", monospace';
    ctx.fillText('Therapeutic Index (TI) = TD50 / ED50   (Animals: LD50 / ED50)', contentX + 16, 708);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 13.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Narrow TI Drugs Requiring Therapeutic Drug Monitoring (TDM):', contentX + 16, 746);
    ctx.font = '500 13px "DM Sans", sans-serif';
    ctx.fillText('1. Lithium (0.6 – 1.2 mEq/L) — toxicity d/t thiazides, NSAIDs, ACEi', contentX + 16, 776);
    ctx.fillText('2. Digoxin (0.5 – 0.9 ng/mL) — ↑ toxicity with hypokalemia, Verapamil', contentX + 16, 802);
    ctx.fillText('3. Warfarin (monitored by INR) · Phenytoin · Theophylline · Carbamazepine', contentX + 16, 828);
    ctx.fillText('4. Immunosuppressants (Tacrolimus, Cyclosporine) · Vancomycin · Aminoglycosides', contentX + 16, 854);
  }

  ctx.fillText = originalFillText;
  ctx.restore();
  return recordedBoxes;
}
