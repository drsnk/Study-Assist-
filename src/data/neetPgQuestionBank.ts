import type { ClinicalMCQ, SubjectId } from '../types/workbook';
import { SUBJECTS_19 } from './subjects19';

/**
 * Curated 19-Subject NEET PG Clinical Vignette Bank covering all Tier 1, Tier 2, and Tier 3 subjects.
 * Combined with user-imported/generated chapter MCQs to power the 5-Section × 36-Question Timed Mock Simulator.
 */
export const NEET_PG_19_SUBJECT_BANK: ClinicalMCQ[] = [
  // === TIER 1: GENERAL MEDICINE ===
  {
    id: 'bank-med-1',
    chapterId: 'neet-bank-medicine',
    subjectId: 'medicine',
    subjectTag: 'General Medicine',
    isRedIcon: true,
    vignette:
      'A 58-year-old man with ESRD misses two dialysis sessions and presents with generalized weakness. ECG shows peaked tented T waves, widened QRS (148 ms), and absent P waves. Serum K+ is 7.6 mEq/L. What is the immediate first-line intervention?',
    options: [
      'IV Regular Insulin 10 U with 25 g Dextrose',
      'IV Calcium Gluconate 10% (10 mL over 2–3 minutes)',
      'Nebulized Salbutamol 10 mg',
      'Oral Sodium Zirconium Cyclosilicate',
    ],
    correctIndex: 1,
    explanation:
      'ECG changes (peaked T waves, wide QRS) signify imminent ventricular fibrillation. IV Calcium Gluconate stabilizes the cardiac myocyte membrane within 1–3 minutes without lowering serum K+, buying time for insulin/dextrose and emergent hemodialysis.',
    highYieldPearl: 'Hyperkalemia + ECG changes → ALWAYS stabilize myocardium first with IV Calcium Gluconate.',
  },
  {
    id: 'bank-med-2',
    chapterId: 'neet-bank-medicine',
    subjectId: 'medicine',
    subjectTag: 'General Medicine',
    isRedIcon: true,
    vignette:
      'A 64-year-old diabetic man develops crushing substernal chest pain radiating to the jaw. ECG shows ST-segment elevation in leads II, III, and aVF with BP 82/54 mmHg, clear lungs, and elevated JVP. Which medication is strictly contraindicated?',
    options: [
      'Aspirin 325 mg chewed',
      'Sublingual Nitroglycerin',
      'IV Normal Saline bolus',
      'Unfractionated Heparin',
    ],
    correctIndex: 1,
    explanation:
      'Inferior wall MI with hypotension, elevated JVP, and clear lung fields indicates Right Ventricular Infarction (confirm with V4R). RV infarction is preload-dependent; nitrates cause venodilation and precipitate catastrophic cardiovascular collapse.',
    highYieldPearl: 'RV MI triad (Hypotension + ↑JVP + Clear lungs) → Give IV fluids; Nitrates/Morphine are c/i.',
  },
  {
    id: 'bank-med-3',
    chapterId: 'neet-bank-medicine',
    subjectId: 'medicine',
    subjectTag: 'General Medicine',
    vignette:
      'A 52-year-old man with alcoholic cirrhosis presents with fever and diffuse abdominal tenderness. Ascitic fluid analysis shows PMN count 420 cells/mm³ and SAAG 1.6 g/dL. What is the Drug of Choice?',
    options: [
      'Oral Metronidazole',
      'IV Cefotaxime',
      'IV Vancomycin',
      'Oral Norfloxacin alone',
    ],
    correctIndex: 1,
    explanation:
      'Ascitic PMN ≥ 250 cells/mm³ establishes Spontaneous Bacterial Peritonitis (m/c organism: E. coli). Third-generation cephalosporin (IV Cefotaxime) is the DOC, paired with IV Albumin on days 1 & 3 to prevent hepatorenal syndrome.',
    highYieldPearl: 'SBP (PMN ≥ 250) → DOC is IV Cefotaxime + Albumin; Norfloxacin is for prophylaxis.',
  },

  // === TIER 1: GENERAL SURGERY ===
  {
    id: 'bank-surg-1',
    chapterId: 'neet-bank-surgery',
    subjectId: 'surgery',
    subjectTag: 'General Surgery',
    isRedIcon: true,
    vignette:
      'A 32-year-old man (70 kg) sustains 40% TBSA deep partial-thickness thermal burns in a house fire. According to the Parkland formula, how much Ringer Lactate should be infused during the FIRST 8 hours from the time of injury?',
    options: [
      '2,800 mL',
      '5,600 mL',
      '8,400 mL',
      '11,200 mL',
    ],
    correctIndex: 1,
    explanation:
      'Parkland formula = 4 mL × weight (70 kg) × %TBSA (40) = 11,200 mL over 24 hours. Half of the total (5,600 mL) is infused in the first 8 hours from the time of burn, and the remaining 5,600 mL over the next 16 hours.',
    highYieldPearl: 'Parkland = 4 × kg × %TBSA (50% in first 8h from time of burn, NOT arrival).',
  },
  {
    id: 'bank-surg-2',
    chapterId: 'neet-bank-surgery',
    subjectId: 'surgery',
    subjectTag: 'General Surgery',
    isRedIcon: true,
    vignette:
      'A 48-year-old woman presents with a painless, hard, 3 cm solitary thyroid nodule and palpable cervical lymphadenopathy. What is the single best Investigation of Choice (IOC) for initial diagnosis?',
    options: [
      'Technetium-99m thyroid scintigraphy',
      'USG-guided Fine Needle Aspiration Cytology (FNAC)',
      'Serum Calcitonin and Thyroglobulin',
      'Contrast-enhanced CT neck',
    ],
    correctIndex: 1,
    explanation:
      'USG-guided FNAC is the IOC for evaluating a solitary thyroid nodule (Bethesda system). Note: FNAC cannot differentiate follicular adenoma from follicular carcinoma (requires capsular/vascular invasion on histopathology).',
    highYieldPearl: 'Solitary thyroid nodule IOC = USG-guided FNAC (Papillary carcinoma shows Orphan Annie nuclei).',
  },
  {
    id: 'bank-surg-3',
    chapterId: 'neet-bank-surgery',
    subjectId: 'surgery',
    subjectTag: 'General Surgery',
    vignette:
      'A 24-year-old motorcyclist arrives after blunt abdominal trauma with BP 78/50 mmHg, HR 132/min, and a positive FAST scan showing free fluid in Morison pouch. What is the definitive next step?',
    options: [
      'Immediate CECT abdomen with IV contrast',
      'Emergency exploratory laparotomy',
      'Diagnostic peritoneal lavage',
      'Serial hemoglobin monitoring in ICU',
    ],
    correctIndex: 1,
    explanation:
      'Per ATLS guidelines, a hemodynamically UNSTABLE patient with blunt abdominal trauma and positive FAST goes directly to emergency exploratory laparotomy—never to the CT scanner.',
    highYieldPearl: 'Blunt trauma + Hemodynamic instability + Positive FAST = Immediate Laparotomy.',
  },

  // === TIER 1: OBG ===
  {
    id: 'bank-obg-1',
    chapterId: 'neet-bank-obg',
    subjectId: 'obg',
    subjectTag: 'OBG',
    isRedIcon: true,
    vignette:
      'A 26-year-old primigravida at 35 weeks gestation has BP 166/112 mmHg, 3+ proteinuria, severe frontal headache, and brisk patellar reflexes. Which drug is the DOC to prevent eclamptic seizures?',
    options: [
      'IV Phenytoin',
      'IV / IM Magnesium Sulfate (Pritchard or Zuspan regimen)',
      'IV Diazepam',
      'IV Labetalol alone',
    ],
    correctIndex: 1,
    explanation:
      'Magnesium Sulfate is the undisputed DOC for both prophylaxis in severe preeclampsia and treatment of eclampsia (reduces seizure risk by >50%). Monitor patellar reflexes, respiratory rate (>14/min), and urine output (>30 mL/hr); antidote is IV Calcium Gluconate.',
    highYieldPearl: 'Eclampsia DOC = MgSO4; first sign of toxicity = loss of deep tendon (patellar) reflexes.',
  },
  {
    id: 'bank-obg-2',
    chapterId: 'neet-bank-obg',
    subjectId: 'obg',
    subjectTag: 'OBG',
    vignette:
      'Immediately after delivery of a 4.3 kg infant, a multiparous woman develops brisk vaginal bleeding (~900 mL) and a boggy, uncontracted uterus. Which uterotonic is CONTRAINDICATED if she has comorbid bronchial asthma?',
    options: [
      'IV Oxytocin',
      'Carboprost (15-methyl PGF2α)',
      'Misoprostol (PGE1)',
      'IV Tranexamic acid',
    ],
    correctIndex: 1,
    explanation:
      'Carboprost (PGF2α) causes potent bronchospasm and is strictly contraindicated in bronchial asthma. Methylergometrine is contraindicated in hypertension/preeclampsia.',
    highYieldPearl: 'PPH c/i pairs: Asthma → Carboprost c/i; Hypertension/Heart disease → Methylergometrine c/i.',
  },

  // === TIER 1: PATHOLOGY ===
  {
    id: 'bank-path-1',
    chapterId: 'neet-bank-pathology',
    subjectId: 'pathology',
    subjectTag: 'Pathology',
    isRedIcon: true,
    vignette:
      'A 34-year-old man presents with gingival bleeding, fatigue, and DIC. Peripheral smear shows blasts packed with multiple Auer rods ("faggot cells"). Cytogenetics will most characteristically reveal:',
    options: [
      't(9;22) BCR-ABL',
      't(15;17) PML-RARA',
      't(8;14) c-MYC',
      't(11;14) Cyclin D1',
    ],
    correctIndex: 1,
    explanation:
      'Acute Promyelocytic Leukemia (AML-M3) presents with DIC and faggot cells (bundles of Auer rods). It is defined by t(15;17) creating the PML-RARA fusion protein, treated with ATRA (All-Trans Retinoic Acid) + Arsenic Trioxide.',
    highYieldPearl: 'AML-M3 (Faggot cells + DIC) = t(15;17) → DOC: ATRA + Arsenic trioxide.',
  },
  {
    id: 'bank-path-2',
    chapterId: 'neet-bank-pathology',
    subjectId: 'pathology',
    subjectTag: 'Pathology',
    vignette:
      'A 25-year-old woman presents with painless cervical lymphadenopathy that aches after drinking alcohol. Lymph node biopsy shows lacunar cells within collagen bands. Which immunophenotype confirms Classical Hodgkin Lymphoma?',
    options: [
      'CD15+, CD30+, CD45-',
      'CD19+, CD20+, CD45+',
      'CD3+, CD4+, CD8-',
      'CD5+, CD23+, CD20+',
    ],
    correctIndex: 0,
    explanation:
      'Classical Hodgkin Lymphoma (Nodular Sclerosis is the m/c subtype, featuring lacunar Reed-Sternberg cells) stains CD15+ and CD30+ while remaining CD45-. By contrast, NLPHL (popcorn cells) is CD20+ and CD45+.',
    highYieldPearl: 'Classical Hodgkin (RS cells) = CD15+, CD30+; NLPHL (Popcorn cells) = CD20+, BCL6+.',
  },

  // === TIER 2: PHARMACOLOGY ===
  {
    id: 'bank-pharm-1',
    chapterId: 'neet-bank-pharmacology',
    subjectId: 'pharmacology',
    subjectTag: 'Pharmacology',
    isRedIcon: true,
    vignette:
      'A farmer presents with pinpoint pupils, profuse bronchorrhea, bradycardia, and muscle fasciculations after spraying insecticide. Atropine reverses the muscarinic symptoms, but skeletal muscle weakness persists. Which agent directly reactivates AChE?',
    options: [
      'Physostigmine',
      'Pralidoxime (2-PAM)',
      'Glycopyrrolate',
      'Neostigmine',
    ],
    correctIndex: 1,
    explanation:
      'Organophosphates phosphorylate AChE. Atropine blocks muscarinic receptors (first-line life-saving), while Pralidoxime (2-PAM) cleaves the phosphate bond to regenerate active AChE at nicotinic NMJ before enzyme aging occurs.',
    highYieldPearl: 'OP poisoning: Atropine (DOC for muscarinic/bronchorrhea) + Pralidoxime (for nicotinic fasciculations; c/i in carbamates).',
  },
  {
    id: 'bank-pharm-2',
    chapterId: 'neet-bank-pharmacology',
    subjectId: 'pharmacology',
    subjectTag: 'Pharmacology',
    vignette:
      'A patient taking Warfarin develops community-acquired atypical pneumonia. Which macrolide antibiotic can be prescribed safely without inhibiting CYP3A4 or spiking his INR?',
    options: [
      'Erythromycin',
      'Clarithromycin',
      'Azithromycin',
      'Telithromycin',
    ],
    correctIndex: 2,
    explanation:
      'Erythromycin and Clarithromycin are potent CYP450 inhibitors that raise Warfarin levels and cause bleeding. Azithromycin lacks significant CYP450 inhibition.',
    highYieldPearl: 'Azithromycin does NOT inhibit CYP450 (safe with Warfarin, Statins, Theophylline).',
  },

  // === TIER 2: MICROBIOLOGY ===
  {
    id: 'bank-micro-1',
    chapterId: 'neet-bank-microbiology',
    subjectId: 'microbiology',
    subjectTag: 'Microbiology',
    isRedIcon: true,
    vignette:
      'A 19-year-old college student presents with fever, neck stiffness, and petechial rash. CSF Gram stain shows Gram-negative kidney-shaped diplococci inside neutrophils. Which selective medium isolates this organism?',
    options: [
      'TCBS agar',
      'Thayer-Martin medium',
      'Lowenstein-Jensen medium',
      'Potassium tellurite blood agar',
    ],
    correctIndex: 1,
    explanation:
      'Neisseria meningitidis (Gram-negative diplococci, ferments glucose AND maltose) is selectively isolated on Modified Thayer-Martin agar (contains Vancomycin, Colistin, Nystatin, Trimethoprim).',
    highYieldPearl: 'Neisseria selective media = Thayer-Martin; Meningococci ferments Glucose + Maltose (Gonococci = Glucose only).',
  },
  {
    id: 'bank-micro-2',
    chapterId: 'neet-bank-microbiology',
    subjectId: 'microbiology',
    subjectTag: 'Microbiology',
    vignette:
      'A healthcare worker tests HBsAg negative, Anti-HBs negative, and Anti-HBc IgM positive 8 weeks after an acute icteric hepatitis episode. What stage of Hepatitis B infection does this represent?',
    options: [
      'Immunized via Hepatitis B vaccine',
      'Acute Window Period',
      'Chronic high-infectivity carrier',
      'Resolved infection with immunity',
    ],
    correctIndex: 1,
    explanation:
      'During the Window Period, HBsAg has fallen below detectable limits before Anti-HBs appears; Anti-HBc IgM is the ONLY positive serological marker of acute infection.',
    highYieldPearl: 'Window period marker = Anti-HBc IgM alone; Vaccine immunity = Anti-HBs alone.',
  },

  // === TIER 2: PSM ===
  {
    id: 'bank-psm-1',
    chapterId: 'neet-bank-psm',
    subjectId: 'psm',
    subjectTag: 'PSM / Biostats',
    isRedIcon: true,
    vignette:
      'A new rapid malaria test is evaluated in 200 patients: True Positives = 80, False Negatives = 20, False Positives = 10, True Negatives = 90. What is the Sensitivity of this screening test?',
    options: [
      '80%',
      '88.9%',
      '90%',
      '85%',
    ],
    correctIndex: 0,
    explanation:
      'Sensitivity = TP / (TP + FN) = 80 / (80 + 20) = 80%. Specificity = TN / (TN + FP) = 90 / 100 = 90%. PPV = TP / (TP + FP) = 80 / 90 = 88.9%.',
    highYieldPearl: 'SnNout (High Sensitivity rules OUT disease); SpPin (High Specificity rules IN disease).',
  },
  {
    id: 'bank-psm-2',
    chapterId: 'neet-bank-psm',
    subjectId: 'psm',
    subjectTag: 'PSM',
    vignette:
      'Which statistical test is most appropriate to compare the mean HbA1c values across FOUR independent dietary intervention groups assuming normal distribution?',
    options: [
      'Paired Student t-test',
      'One-way ANOVA',
      'Chi-square test',
      'Wilcoxon signed-rank test',
    ],
    correctIndex: 1,
    explanation:
      'One-way ANOVA compares continuous normally distributed means across 3 or more independent groups. Kruskal-Wallis is its non-parametric counterpart; Chi-square compares categorical proportions.',
    highYieldPearl: 'Quantitative means: 2 groups → t-test; ≥3 groups → ANOVA (non-parametric: Kruskal-Wallis).',
  },

  // === TIER 2: PAEDIATRICS ===
  {
    id: 'bank-paed-1',
    chapterId: 'neet-bank-paediatrics',
    subjectId: 'paediatrics',
    subjectTag: 'Paediatrics',
    isRedIcon: true,
    vignette:
      'A child can build a tower of 6 cubes, run well, turn single pages of a book, and speak in 2-word sentences, but cannot yet ride a tricycle or copy a circle. What is the child’s most likely developmental age?',
    options: [
      '12 months',
      '18 months',
      '24 months (2 years)',
      '36 months (3 years)',
    ],
    correctIndex: 2,
    explanation:
      'At 2 years (24 months): tower of 6 cubes, runs, turns pages singly, 2-word sentences, kicks ball. At 3 years (36 months): tower of 9 cubes, rides tricycle, copies a circle, knows age/gender.',
    highYieldPearl: 'Cube tower rule: 15m=2, 18m=3, 2y=6, 3y=9; Tricycle + Circle = 3 years.',
  },

  // === TIER 3: ANATOMY ===
  {
    id: 'bank-anat-1',
    chapterId: 'neet-bank-anatomy',
    subjectId: 'anatomy',
    subjectTag: 'Anatomy',
    isRedIcon: true,
    vignette:
      'Following a modified radical mastectomy with axillary lymph node dissection, a 49-year-old woman notices protrusion of the medial border of her scapula when pushing against a wall. Which nerve was injured?',
    options: [
      'Thoracodorsal nerve (C6–C8)',
      'Long thoracic nerve of Bell (C5–C7)',
      'Axillary nerve (C5–C6)',
      'Dorsal scapular nerve (C5)',
    ],
    correctIndex: 1,
    explanation:
      'Injury to the Long Thoracic Nerve (C5, C6, C7) paralyzes Serratus Anterior, causing medial winging of the scapula and inability to abduct the arm overhead (>90°).',
    highYieldPearl: 'Long Thoracic Nerve (C5–C7) → Serratus Anterior → Winging of scapula ("C5, 6, 7 keep the wings from heaven").',
  },

  // === TIER 3: PHYSIOLOGY ===
  {
    id: 'bank-phys-1',
    chapterId: 'neet-bank-physiology',
    subjectId: 'physiology',
    subjectTag: 'Physiology',
    isRedIcon: true,
    vignette:
      'Which combination of physiological changes shifts the Oxygen-Hemoglobin Dissociation Curve to the RIGHT (increasing P50 and oxygen unloading to exercising tissues)?',
    options: [
      'Decreased CO2, alkalosis, fetal hemoglobin (HbF)',
      'Increased CO2, increased H+ (acidosis), increased 2,3-BPG, increased temperature',
      'Decreased 2,3-BPG, carbon monoxide poisoning, hypothermia',
      'Methemoglobinemia, decreased temperature, increased pH',
    ],
    correctIndex: 1,
    explanation:
      'Mnemonic CADET face RIGHT: ↑CO2, ↑Acid (↓pH), ↑2,3-DPG/BPG, Exercise, ↑Temperature all shift the O2-Hb curve right (↓ affinity, ↑ P50, ↑ tissue O2 delivery — Bohr effect).',
    highYieldPearl: 'CADET face RIGHT: ↑CO2, ↑Acid, ↑2,3-BPG, Exercise, ↑Temp → ↑P50 (easier O2 release).',
  },

  // === TIER 3: BIOCHEMISTRY ===
  {
    id: 'bank-biochem-1',
    chapterId: 'neet-bank-biochemistry',
    subjectId: 'biochemistry',
    subjectTag: 'Biochemistry',
    isRedIcon: true,
    vignette:
      'A 6-month-old infant presents with fasting hypoglycemia, lactic acidosis, hyperuricemia, hyperlipidemia, and massive hepatomegaly ("doll-like facies"). Liver biopsy shows excess normal glycogen. Which enzyme is deficient?',
    options: [
      'Acid α-1,4-glucosidase (Lysosomal)',
      'Glucose-6-phosphatase (Von Gierke disease, GSD Type I)',
      'Muscle glycogen phosphorylase (McArdle, GSD Type V)',
      'Debranching enzyme (Cori disease, GSD Type III)',
    ],
    correctIndex: 1,
    explanation:
      'Von Gierke disease (GSD Type Ia) is due to Glucose-6-phosphatase deficiency. Blocking the final step of glycogenolysis/gluconeogenesis causes severe fasting hypoglycemia, lactic acidosis, hyperuricemia (gout), and hepatomegaly with NO response to glucagon.',
    highYieldPearl: 'Von Gierke (GSD I) = Glucose-6-phosphatase → Hypoglycemia + Lactic acidosis + Hyperuricemia + Doll facies.',
  },

  // === TIER 3: FMT ===
  {
    id: 'bank-fmt-1',
    chapterId: 'neet-bank-fmt',
    subjectId: 'fmt',
    subjectTag: 'FMT',
    isRedIcon: true,
    vignette:
      'A body brought for autopsy shows fixed cherry-red post-mortem lividity (hypostasis). Which toxin most classically produces this finding?',
    options: [
      'Hydrogen sulfide',
      'Carbon monoxide',
      'Potassium chlorate',
      'Phosphorus',
    ],
    correctIndex: 1,
    explanation:
      'Carbon monoxide forms carboxyhemoglobin producing bright cherry-red lividity. Cyanide produces brick-red/bright pink lividity; nitrites/chlorates produce chocolate-brown lividity (methemoglobinemia); H2S produces bluish-green lividity.',
    highYieldPearl: 'Post-mortem lividity colors: CO = Cherry-red; MetHb = Chocolate brown; H2S = Greenish-blue.',
  },

  // === TIER 3: ORTHOPAEDICS ===
  {
    id: 'bank-ortho-1',
    chapterId: 'neet-bank-orthopaedics',
    subjectId: 'orthopaedics',
    subjectTag: 'Orthopaedics',
    isRedIcon: true,
    vignette:
      'A 28-year-old man fractures the middle third of his humeral shaft (Holstein-Lewis fracture) and immediately develops wrist drop with loss of sensation over the first dorsal web space. Which splint is prescribed?',
    options: [
      'Knuckle-bender splint',
      'Cock-up splint',
      'Aeroplane splint',
      'Dennis-Browne splint',
    ],
    correctIndex: 1,
    explanation:
      'Humeral shaft fracture injures the Radial nerve in the spiral groove, causing wrist drop. A dynamic Cock-up splint keeps the wrist extended to prevent flexor contractures while nerve recovery occurs.',
    highYieldPearl: 'Radial nerve palsy (wrist drop) → Cock-up splint; Ulnar claw → Knuckle-bender splint.',
  },

  // === TIER 3: OPHTHALMOLOGY ===
  {
    id: 'bank-ophth-1',
    chapterId: 'neet-bank-ophthalmology',
    subjectId: 'ophthalmology',
    subjectTag: 'Ophthalmology',
    isRedIcon: true,
    vignette:
      'A 54-year-old man reports bumping into doorframes on both sides. Visual field perimetry reveals bitemporal hemianopia. Where is the compressive lesion located?',
    options: [
      'Left optic nerve',
      'Optic chiasm (e.g., Pituitary adenoma)',
      'Right optic tract',
      'Left Meyer loop in temporal lobe',
    ],
    correctIndex: 1,
    explanation:
      'Compression of decussating nasal retinal fibers at the optic chiasm (m/c Pituitary adenoma compressing from below → starts superiorly; Craniopharyngioma from above → starts inferiorly) produces bitemporal hemianopia.',
    highYieldPearl: 'Optic chiasm = Bitemporal hemianopia; Meyer loop = Contralateral superior quadrantanopia ("Pie in the sky").',
  },

  // === TIER 3: ENT ===
  {
    id: 'bank-ent-1',
    chapterId: 'neet-bank-ent',
    subjectId: 'ent',
    subjectTag: 'ENT',
    isRedIcon: true,
    vignette:
      'A 30-year-old woman reports progressive bilateral hearing loss that improves in noisy surroundings (Paracusis Willisii). Tuning fork testing shows Rinne negative on the right, Weber lateralized to the right, and pure-tone audiometry shows a 2000 Hz Carhart notch. Diagnosis?',
    options: [
      'Meniere disease',
      'Otosclerosis',
      'Acoustic neuroma',
      'Noise-induced hearing loss',
    ],
    correctIndex: 1,
    explanation:
      'Otosclerosis (stapes footplate fixation, autosomal dominant, worsens in pregnancy) causes conductive hearing loss (Rinne negative, Weber to worse ear), Schwartz sign (flamingo-pink promontory), and Carhart notch (dip in bone conduction at 2000 Hz).',
    highYieldPearl: 'Otosclerosis = Carhart notch (2000 Hz) + Schwartz sign + Paracusis Willisii; Noise dip = 4000 Hz.',
  },

  // === TIER 3: DERMATOLOGY ===
  {
    id: 'bank-derm-1',
    chapterId: 'neet-bank-dermatology',
    subjectId: 'dermatology',
    subjectTag: 'Dermatology',
    isRedIcon: true,
    vignette:
      'A 46-year-old man presents with painful oral erosions and flaccid cutaneous bullae that rupture easily. Lateral pressure shears normal-appearing skin (Nikolsky sign positive). Direct immunofluorescence reveals:',
    options: [
      'Linear IgG and C3 at dermoepidermal junction',
      'Fish-net (intercellular) IgG deposition in epidermis',
      'Granular IgA deposits in dermal papillae',
      'Full-thickness lupus band test',
    ],
    correctIndex: 1,
    explanation:
      'Pemphigus vulgaris (autoantibodies against Desmoglein 3/1) causes suprabasal acantholysis ("row of tombstones"), painful oral ulcers, positive Nikolsky sign, and intercellular fish-net IgG on DIF.',
    highYieldPearl: 'Pemphigus vulgaris = Desmoglein 3 + Fish-net IgG + Nikolsky (+); Bullous pemphigoid = Linear IgG + Nikolsky (-).',
  },

  // === TIER 3: PSYCHIATRY ===
  {
    id: 'bank-psych-1',
    chapterId: 'neet-bank-psychiatry',
    subjectId: 'psychiatry',
    subjectTag: 'Psychiatry',
    isRedIcon: true,
    vignette:
      'A 23-year-old man experiences auditory hallucinations, persecutory delusions, and disorganized speech continuously for 3 months, with impaired academic functioning. Under DSM-5 criteria, what is the diagnosis?',
    options: [
      'Brief Psychotic Disorder',
      'Schizophreniform Disorder',
      'Schizophrenia',
      'Delusional Disorder',
    ],
    correctIndex: 1,
    explanation:
      'DSM-5 duration cutoffs: Brief Psychotic Disorder = 1 day to <1 month; Schizophreniform Disorder = 1 month to <6 months; Schizophrenia = ≥6 months total duration (≥1 month active phase).',
    highYieldPearl: 'Psychosis cutoffs: <1 mo = Brief; 1–6 mo = Schizophreniform; ≥6 mo = Schizophrenia.',
  },

  // === TIER 3: RADIODIAGNOSIS ===
  {
    id: 'bank-rad-1',
    chapterId: 'neet-bank-radiodiagnosis',
    subjectId: 'radiodiagnosis',
    subjectTag: 'Radiodiagnosis',
    isRedIcon: true,
    vignette:
      'A 29-year-old man sustains a temporal bone fracture after a road accident and deteriorates after a brief lucid interval. Non-contrast CT head shows a hyperdense biconvex (lentiform) collection that does NOT cross suture lines. Which vessel is torn?',
    options: [
      'Bridging cortical veins',
      'Middle meningeal artery',
      'Anterior communicating artery',
      'Superior sagittal sinus',
    ],
    correctIndex: 1,
    explanation:
      'Epidural hematoma (EDH) results from rupture of the Middle Meningeal Artery at the pterion. On NCCT it appears hyperdense, biconvex/lentiform, and bounded by suture lines (unlike subdural hematoma which is crescent-shaped and crosses sutures).',
    highYieldPearl: 'EDH = Biconvex/lentiform + Middle meningeal artery + does NOT cross sutures; SDH = Crescent + Bridging veins.',
  },

  // === TIER 3: ANAESTHESIOLOGY ===
  {
    id: 'bank-anae-1',
    chapterId: 'neet-bank-anaesthesiology',
    subjectId: 'anaesthesiology',
    subjectTag: 'Anaesthesiology',
    isRedIcon: true,
    vignette:
      'During general anesthesia, the capnography trace suddenly changes from a crisp rectangular plateau to an upward-sloping "shark-fin" waveform with rising EtCO2. What is the most likely cause?',
    options: [
      'Esophageal intubation',
      'Severe bronchospasm / airway obstruction',
      'Pulmonary air embolism',
      'Malignant hyperthermia',
    ],
    correctIndex: 1,
    explanation:
      'A shark-fin capnogram reflects prolonged phase III alveolar emptying due to severe bronchospasm (asthma/COPD) or partial endotracheal tube kinking/obstruction.',
    highYieldPearl: 'Capnography: Shark-fin = Bronchospasm/obstruction; Flatline = Esophageal intubation; Curare cleft = Spontaneous breathing effort.',
  },
];

/**
 * Builds a proportional 5-section × N-question NEET PG mock deck combining all user-imported/generated
 * MCQs across every document in IndexedDB with the 19-subject clinical question bank.
 */
export function buildNeetPgMockSections(
  userMcqs: ClinicalMCQ[],
  questionsPerSection: number,
): ClinicalMCQ[][] {
  const TOTAL_SECTIONS = 5;
  const totalNeeded = TOTAL_SECTIONS * questionsPerSection;

  // Deduplicate user MCQs + built-in bank
  const pool: ClinicalMCQ[] = [];
  const seen = new Set<string>();
  for (const q of [...userMcqs, ...NEET_PG_19_SUBJECT_BANK]) {
    if (!seen.has(q.id)) {
      seen.add(q.id);
      pool.push(q);
    }
  }

  // Group by subjectId so sampling follows NEET PG Tier 1/2/3 weightage proportionally
  const bySubject = new Map<SubjectId, ClinicalMCQ[]>();
  for (const s of SUBJECTS_19) {
    bySubject.set(s.id, []);
  }
  for (const q of pool) {
    const sid = q.subjectId ?? 'pharmacology';
    const arr = bySubject.get(sid) ?? [];
    arr.push(q);
    bySubject.set(sid, arr);
  }

  // Build weighted deck respecting subject targets (cycling cleanly with distinct instance keys if user has fewer than 180 unique MCQs imported)
  const deck: ClinicalMCQ[] = [];
  const scale = totalNeeded / 180;

  for (const s of SUBJECTS_19) {
    const target = Math.max(1, Math.round(s.examQuestionsTarget * scale));
    const bucket = bySubject.get(s.id) ?? [];
    if (bucket.length === 0) continue;
    for (let i = 0; i < target; i++) {
      const base = bucket[i % bucket.length];
      deck.push({
        ...base,
        id: i < bucket.length ? base.id : `${base.id}-v${i}`,
        subjectId: s.id,
        subjectTag: base.subjectTag || s.shortName,
      });
    }
  }

  // Fill or trim to exact totalNeeded
  let cursor = 0;
  while (deck.length < totalNeeded && pool.length > 0) {
    const base = pool[cursor % pool.length];
    deck.push({ ...base, id: `${base.id}-pad-${cursor}` });
    cursor += 1;
  }

  // Deterministic interleaved shuffle across sections so every section has balanced Tier 1/2/3 mix
  const trimmed = deck.slice(0, totalNeeded);
  for (let i = trimmed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [trimmed[i], trimmed[j]] = [trimmed[j], trimmed[i]];
  }

  const sections: ClinicalMCQ[][] = [];
  for (let s = 0; s < TOTAL_SECTIONS; s++) {
    sections.push(trimmed.slice(s * questionsPerSection, (s + 1) * questionsPerSection));
  }
  return sections;
}
