import type { CartItem, Medicine, RefillReminder } from '../types/pharmacy';

export type InteractionSeverity = 'major' | 'moderate' | 'caution';

export interface CheckedMedicineItem {
  id: string;
  label: string;
  searchText: string;
  source: 'cart' | 'refill';
}

export interface InteractionWarning {
  id: string;
  severity: InteractionSeverity;
  title: string;
  itemA: string;
  itemB: string;
  sourceLabel: string;
  summary: string;
  guidance: string;
  isDuplicate?: boolean;
}

interface InteractionRule {
  id: string;
  severity: InteractionSeverity;
  title: string;
  groupA: string[];
  groupB: string[];
  summary: string;
  guidance: string;
}

const INTERACTION_RULES: InteractionRule[] = [
  {
    id: 'nsaid-anticoagulant',
    severity: 'major',
    title: 'Increased Bleeding Risk',
    groupA: ['ibuprofen', 'diclofenac', 'naproxen', 'aceclofenac', 'aspirin', 'ecosprin', 'mefenamic'],
    groupB: ['warfarin', 'apixaban', 'rivaroxaban', 'clopidogrel', 'heparin', 'dabigatran'],
    summary: 'Combining NSAIDs or aspirin with blood thinners can significantly increase stomach and internal bleeding risk.',
    guidance: 'Do not combine without explicit approval from your doctor. Ask our licensed pharmacist for safer pain-relief alternatives.',
  },
  {
    id: 'dextro-antihistamine',
    severity: 'moderate',
    title: 'Additive Drowsiness & Dizziness',
    groupA: ['cetirizine', 'levocetirizine', 'chlorpheniramine', 'diphenhydramine', 'hydroxyzine', 'fexofenadine'],
    groupB: ['dextromethorphan', 'cough syrup', 'honey & ivy', 'codeine'],
    summary: 'Taking an antihistamine alongside cough suppressants can increase sleepiness, slow reaction time, and cause mild dizziness.',
    guidance: 'Avoid driving or operating machinery after combining these medicines. Prefer spacing doses or consulting a pharmacist.',
  },
  {
    id: 'antacid-antibiotic',
    severity: 'moderate',
    title: 'Reduced Absorption Timing',
    groupA: ['antacid', 'aluminium hydroxide', 'magnesium hydroxide', 'calcium carbonate', 'sucralfate'],
    groupB: ['amoxicillin', 'azithromycin', 'ciprofloxacin', 'levofloxacin', 'doxycycline', 'cefuroxime', 'thyroxine', 'levothyroxine'],
    summary: 'Mineral antacids can bind to or reduce absorption of certain oral antibiotics and thyroid medicines if taken together.',
    guidance: 'Leave at least a 2-hour gap between the antacid and your antibiotic or thyroid dose.',
  },
  {
    id: 'antacid-metformin',
    severity: 'caution',
    title: 'Timing & Stomach Comfort Note',
    groupA: ['antacid', 'aluminium hydroxide', 'magnesium hydroxide', 'simethicone'],
    groupB: ['metformin'],
    summary: 'Taking antacids close to sustained-release Metformin may alter stomach comfort or absorption slightly.',
    guidance: 'Space the antacid at least 2 hours apart from your Metformin meal dose and check glucose as advised.',
  },
  {
    id: 'nsaid-arb',
    severity: 'moderate',
    title: 'Blood Pressure & Kidney Strain',
    groupA: ['ibuprofen', 'diclofenac', 'naproxen', 'aceclofenac', 'etoricoxib'],
    groupB: ['telmisartan', 'losartan', 'olmesartan', 'valsartan', 'ramipril', 'enalapril'],
    summary: 'NSAID pain relievers can reduce the blood-pressure-lowering effect of ARBs/ACE inhibitors and add strain on kidneys.',
    guidance: 'Avoid regular NSAID use without physician advice. Monitor blood pressure and consider asking a pharmacist about paracetamol instead.',
  },
  {
    id: 'nsaid-metformin',
    severity: 'moderate',
    title: 'Monitor Kidney Health & Hydration',
    groupA: ['ibuprofen', 'diclofenac', 'naproxen', 'aceclofenac'],
    groupB: ['metformin'],
    summary: 'Frequent NSAID use alongside Metformin can stress kidney function, especially if dehydrated.',
    guidance: 'Stay well hydrated, use the lowest effective dose for short durations only, and verify with your doctor if taking regularly.',
  },
  {
    id: 'diabetes-hypoglycemia',
    severity: 'moderate',
    title: 'Low Blood Sugar Monitoring',
    groupA: ['metformin', 'sitagliptin', 'vildagliptin', 'dapagliflozin', 'empagliflozin'],
    groupB: ['glimepiride', 'gliclazide', 'glibenclamide', 'insulin'],
    summary: 'Combining glucose-lowering medicines increases the risk of low blood sugar (hypoglycemia), especially if meals are delayed.',
    guidance: 'Never skip meals after dosing and monitor your blood sugar in the Daily Health Log regularly.',
  },
  {
    id: 'amox-metformin',
    severity: 'caution',
    title: 'Monitor Blood Sugar During Infection',
    groupA: ['amoxicillin', 'azithromycin', 'antibiotic'],
    groupB: ['metformin'],
    summary: 'Bacterial infections and antibiotics can temporarily shift blood sugar levels or cause mild stomach upset when combined with Metformin.',
    guidance: 'Keep checking blood sugar more often while unwell and ask our pharmacist if nausea or diarrhea persists.',
  },
  {
    id: 'salbutamol-cough-syrup',
    severity: 'caution',
    title: 'Review Cough With Wheezing',
    groupA: ['salbutamol', 'albuterol', 'levosalbutamol'],
    groupB: ['dextromethorphan', 'cough syrup', 'honey & ivy'],
    summary: 'Suppressing a cough while needing a rescue inhaler may mask worsening chest congestion or asthma flare-ups.',
    guidance: 'If you are coughing with wheezing or shortness of breath, consult your doctor or pharmacist before using cough suppressants.',
  },
  {
    id: 'paracetamol-cough',
    severity: 'caution',
    title: 'Check Cold Syrups for Hidden Paracetamol',
    groupA: ['paracetamol', 'acetaminophen', 'dolo', 'crocin'],
    groupB: ['dextromethorphan', 'cough syrup', 'honey & ivy', 'cold & flu'],
    summary: 'Many multi-symptom cough and cold syrups also contain paracetamol, which can cause accidental double dosing.',
    guidance: 'Always confirm the label salt list with a pharmacist and do not exceed 4 tablets (2,600 mg) of Paracetamol 650mg in 24 hours without medical advice.',
  },
  {
    id: 'vitd-calcium-check',
    severity: 'caution',
    title: 'Weekly High-Dose Vitamin D Reminder',
    groupA: ['vitamin d3', 'cholecalciferol', '60k'],
    groupB: ['calcium', 'multivitamin', 'vitamin d'],
    summary: 'Combining high-strength weekly Vitamin D3 (60,000 IU) with daily supplements can lead to excess Vitamin D over time.',
    guidance: 'Share your current supplements with our licensed pharmacist so total weekly intake stays within safe levels.',
  },
];

const DUPLICATE_SALTS = [
  { key: 'paracetamol', aliases: ['paracetamol', 'acetaminophen', 'dolo'], label: 'Paracetamol' },
  { key: 'cetirizine', aliases: ['cetirizine', 'levocetirizine'], label: 'Cetirizine / Antihistamine' },
  { key: 'metformin', aliases: ['metformin'], label: 'Metformin' },
  { key: 'amoxicillin', aliases: ['amoxicillin'], label: 'Amoxicillin' },
  { key: 'cholecalciferol', aliases: ['cholecalciferol', 'vitamin d3', '60k'], label: 'Vitamin D3' },
  { key: 'ibuprofen', aliases: ['ibuprofen'], label: 'Ibuprofen' },
  { key: 'salbutamol', aliases: ['salbutamol', 'albuterol'], label: 'Salbutamol' },
];

const SEVERITY_ORDER: Record<InteractionSeverity, number> = {
  major: 0,
  moderate: 1,
  caution: 2,
};

function matchesAny(text: string, terms: string[]): boolean {
  return terms.some((term) => text.includes(term));
}

function pairSourceLabel(a: CheckedMedicineItem, b: CheckedMedicineItem): string {
  if (a.source === 'cart' && b.source === 'refill') return 'Cart + Active Refill';
  if (a.source === 'refill' && b.source === 'cart') return 'Cart + Active Refill';
  if (a.source === 'cart' && b.source === 'cart') return 'In Your Cart';
  return 'In Refill Schedule';
}

export function buildCheckedItemsFromCartAndRefills(
  cart: CartItem[],
  medicines: Medicine[],
  refills: RefillReminder[],
  mode: 'cart_with_refills' | 'refills_only'
): CheckedMedicineItem[] {
  const items: CheckedMedicineItem[] = [];

  if (mode === 'cart_with_refills') {
    cart.forEach((ci) => {
      const med = medicines.find((m) => m.id === ci.medicineId);
      if (!med) return;
      items.push({
        id: `cart-${med.id}`,
        label: med.name,
        searchText: `${med.name} ${med.genericName} ${med.summary}`.toLowerCase(),
        source: 'cart',
      });
    });

    refills.forEach((ref) => {
      const catalogMed = ref.medicineId
        ? medicines.find((m) => m.id === ref.medicineId)
        : medicines.find((m) => m.name.toLowerCase() === ref.medicineName.toLowerCase());
      items.push({
        id: `refill-${ref.id}`,
        label: ref.medicineName,
        searchText: `${ref.medicineName} ${catalogMed?.genericName || ''}`.toLowerCase(),
        source: 'refill',
      });
    });
    return items;
  }

  refills.forEach((ref) => {
    const catalogMed = ref.medicineId
      ? medicines.find((m) => m.id === ref.medicineId)
      : medicines.find((m) => m.name.toLowerCase() === ref.medicineName.toLowerCase());
    items.push({
      id: `refill-${ref.id}`,
      label: ref.medicineName,
      searchText: `${ref.medicineName} ${catalogMed?.genericName || ''}`.toLowerCase(),
      source: 'refill',
    });
  });

  return items;
}

export function checkDrugInteractions(
  items: CheckedMedicineItem[],
  options?: { requireAtLeastOneCartItem?: boolean }
): InteractionWarning[] {
  if (items.length < 2) return [];

  const warnings: InteractionWarning[] = [];
  const seenKeys = new Set<string>();

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];

      // When checking inside CartDrawer, only report warnings involving at least 1 cart item
      if (options?.requireAtLeastOneCartItem && a.source !== 'cart' && b.source !== 'cart') {
        continue;
      }

      // Skip flagging the exact same medicine in cart + active refill as an interaction warning
      // (a user reordering their own refill is normal!)
      const sameName = a.label.trim().toLowerCase() === b.label.trim().toLowerCase();
      if (sameName && a.source !== b.source) {
        continue;
      }

      // 1) Duplicate active ingredient check
      for (const salt of DUPLICATE_SALTS) {
        if (matchesAny(a.searchText, salt.aliases) && matchesAny(b.searchText, salt.aliases)) {
          const key = `dup-${salt.key}-${[a.label, b.label].sort().join('|')}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            warnings.push({
              id: key,
              severity: 'moderate',
              title: `Duplicate ${salt.label} Ingredient`,
              itemA: a.label,
              itemB: b.label,
              sourceLabel: pairSourceLabel(a, b),
              summary: `Both items appear to contain ${salt.label}. Taking two products with the same active ingredient risks exceeding the safe daily dose.`,
              guidance: 'Confirm with our licensed pharmacist before combining or remove the extra product.',
              isDuplicate: true,
            });
          }
        }
      }

      // 2) Cross-drug interaction rules
      for (const rule of INTERACTION_RULES) {
        const hitAB = matchesAny(a.searchText, rule.groupA) && matchesAny(b.searchText, rule.groupB);
        const hitBA = matchesAny(a.searchText, rule.groupB) && matchesAny(b.searchText, rule.groupA);
        if (!hitAB && !hitBA) continue;

        const key = `${rule.id}-${[a.label, b.label].sort().join('|')}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        warnings.push({
          id: key,
          severity: rule.severity,
          title: rule.title,
          itemA: a.label,
          itemB: b.label,
          sourceLabel: pairSourceLabel(a, b),
          summary: rule.summary,
          guidance: rule.guidance,
        });
      }
    }
  }

  return warnings.sort((x, y) => SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity]);
}
