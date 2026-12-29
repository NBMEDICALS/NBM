import type {
  CallbackRequest,
  ChatMessage,
  ConsentSettings,
  HealthLogEntry,
  Medicine,
  MedicineCategory,
  OrderRecord,
  PrescriptionRecord,
  RefillReminder,
  SavedAddress,
  SugarContext,
  VitalStatus,
} from '../types/pharmacy';

export const BRAND_LOGO_PATH = '/assets/aistudio/NEW_LOGO_561505aa.jpeg';

export const PHARMACIST_DISCLAIMER =
  'Placeholder notice: All prescription medicines are verified by a licensed pharmacist before dispensing. Online details are informational only and do not replace advice from your doctor or pharmacist.';

export const EMERGENCY_NOTICE =
  'For medical emergencies, severe allergic reactions, chest pain, or trouble breathing, seek urgent emergency care immediately instead of waiting for a chat or callback.';

export const CATEGORIES: MedicineCategory[] = [
  {
    id: 'pain-fever',
    label: 'Pain & Fever',
    shortLabel: 'Pain & Fever',
    description: 'Analgesics, fever reducers & muscle relief',
    accentHex: '#0E5A31',
    bgHex: '#ECF6F0',
    iconName: 'thermometer',
  },
  {
    id: 'cold-allergy',
    label: 'Cold & Allergy',
    shortLabel: 'Cold & Allergy',
    description: 'Antihistamines, cough syrups & nasal sprays',
    accentHex: '#126173',
    bgHex: '#EBF5F7',
    iconName: 'wind',
  },
  {
    id: 'digestive',
    label: 'Digestive Care',
    shortLabel: 'Digestive',
    description: 'Antacids, ORS hydration & stomach comfort',
    accentHex: '#7A5412',
    bgHex: '#FAF3E6',
    iconName: 'droplets',
  },
  {
    id: 'first-aid',
    label: 'First Aid & Skin',
    shortLabel: 'First Aid',
    description: 'Antiseptics, topical creams & wound care',
    accentHex: '#8C342B',
    bgHex: '#F9ECEB',
    iconName: 'shield-plus',
  },
  {
    id: 'vitamins',
    label: 'Vitamins & Immunity',
    shortLabel: 'Vitamins',
    description: 'Daily multivitamins, vitamin D3 & zinc',
    accentHex: '#25603F',
    bgHex: '#EEF6F1',
    iconName: 'sparkles',
  },
  {
    id: 'heart-diabetes',
    label: 'Diabetes & Heart',
    shortLabel: 'Diabetes & BP',
    description: 'Rx maintenance therapies & daily care',
    accentHex: '#2C4A6B',
    bgHex: '#EEF2F7',
    iconName: 'heart-pulse',
  },
  {
    id: 'respiratory',
    label: 'Respiratory',
    shortLabel: 'Respiratory',
    description: 'Inhalers, nebulizer care & breathing relief',
    accentHex: '#0F5E59',
    bgHex: '#EAF4F3',
    iconName: 'activity',
  },
  {
    id: 'eye-care',
    label: 'Eye & Ear Care',
    shortLabel: 'Eye Care',
    description: 'Lubricating drops & dry eye relief',
    accentHex: '#424F68',
    bgHex: '#F0F2F6',
    iconName: 'pill',
  },
];

export const MEDICINES: Medicine[] = [
  {
    id: 'med-dolo-650',
    name: 'Paracetamol 650mg',
    genericName: 'Acetaminophen 650 mg',
    manufacturer: 'Apex Formulations Ltd.',
    categoryId: 'pain-fever',
    dosageForm: 'Tablets',
    strength: '650 mg',
    packSize: 'Strip of 15 tablets',
    unitsPerPack: 15,
    price: 34,
    mrp: 38,
    stockStatus: 'in_stock',
    stockCount: 42,
    prescriptionRequired: false,
    warnings: [
      'Do not exceed 4 tablets (2600 mg) in 24 hours without medical advice.',
      'Avoid combining with other cold/flu products containing paracetamol.',
    ],
    summary: 'Gentle fever reducer and relief for headaches, body aches, and post-vaccination discomfort.',
    uses: ['Mild to moderate fever', 'Tension headaches & toothache', 'Seasonal body ache relief'],
    dosageGuidance: 'Adults: 1 tablet every 6 hours as needed after food. Space doses evenly and avoid alcohol.',
    storage: 'Store below 30°C in a dry place away from direct sunlight and children.',
    sideEffects: ['Rare skin rash', 'Mild nausea when taken on an empty stomach'],
    batchCode: 'NBM-2409A',
    expiryDate: '08/2027',
    packColor: '#157A42',
    packAccent: '#E7F4EC',
  },
  {
    id: 'med-cetirizine-10',
    name: 'Cetirizine 10mg',
    genericName: 'Cetirizine Hydrochloride 10 mg',
    manufacturer: 'Greenleaf Remedies',
    categoryId: 'cold-allergy',
    dosageForm: 'Tablets',
    strength: '10 mg',
    packSize: 'Strip of 10 tablets',
    unitsPerPack: 10,
    price: 42,
    mrp: 48,
    stockStatus: 'in_stock',
    stockCount: 28,
    prescriptionRequired: false,
    warnings: [
      'May cause mild drowsiness in some people — use caution before driving.',
      'Consult a pharmacist if you have kidney impairment.',
    ],
    summary: '24-hour antihistamine for sneezing, runny nose, itchy eyes, and allergic hives.',
    uses: ['Seasonal allergic rhinitis', 'Dust and pollen allergies', 'Itchy skin rash and hives'],
    dosageGuidance: 'Adults & children 12+: 1 tablet once daily, preferably in the evening with water.',
    storage: 'Keep tablets sealed in original blister pack below 25°C.',
    sideEffects: ['Mild sleepiness', 'Dry mouth', 'Fatigue'],
    batchCode: 'NBM-2501C',
    expiryDate: '11/2027',
    packColor: '#126173',
    packAccent: '#EBF5F7',
  },
  {
    id: 'med-ors-electrolyte',
    name: 'WHO ORS Hydration Sachet',
    genericName: 'Oral Rehydration Salts (Sodium, Potassium, Citrate, Dextrose)',
    manufacturer: 'MedCare Life Sciences',
    categoryId: 'digestive',
    dosageForm: 'Sachet',
    strength: '21.8 g',
    packSize: 'Box of 5 sachets',
    unitsPerPack: 5,
    price: 95,
    mrp: 110,
    stockStatus: 'in_stock',
    stockCount: 36,
    prescriptionRequired: false,
    warnings: [
      'Discard any unused prepared solution after 24 hours.',
      'Seek prompt care for persistent vomiting, high fever, or signs of severe dehydration.',
    ],
    summary: 'Balanced electrolyte formula to replenish fluids and minerals lost during heat or upset stomach.',
    uses: ['Heat exhaustion & fatigue', 'Fluid recovery after diarrhea or vomiting', 'Daily hydration support'],
    dosageGuidance: 'Dissolve 1 entire sachet in 1 litre of clean drinking water. Sip steadily over the day.',
    storage: 'Store sachets flat in a cool, dry cabinet below 30°C.',
    sideEffects: ['Generally well tolerated when diluted accurately'],
    batchCode: 'NBM-2412H',
    expiryDate: '06/2027',
    packColor: '#B45309',
    packAccent: '#FEF3C7',
  },
  {
    id: 'med-cough-syrup',
    name: 'Honey & Ivy Cough Syrup',
    genericName: 'Dextromethorphan & Herbal Soothing Base',
    manufacturer: 'Barakkath Care Line',
    categoryId: 'cold-allergy',
    dosageForm: 'Syrup',
    strength: '100 ml',
    packSize: 'Bottle of 100 ml',
    unitsPerPack: 1,
    price: 118,
    mrp: 135,
    stockStatus: 'low_stock',
    stockCount: 4,
    prescriptionRequired: false,
    warnings: [
      'Low stock — only 4 bottles left at main counter.',
      'Not recommended for children under 6 years without physician guidance.',
    ],
    summary: 'Non-sticky throat-soothing syrup formulated to calm dry, tickly coughs day or night.',
    uses: ['Dry hacking cough', 'Throat irritation at night', 'Mild seasonal congestion'],
    dosageGuidance: 'Shake well before use. Adults: 10 ml using the dosing cap every 6–8 hours (max 4 doses/day).',
    storage: 'Keep bottle tightly closed below 25°C. Do not refrigerate.',
    sideEffects: ['Mild dizziness', 'Stomach upset'],
    batchCode: 'NBM-2408S',
    expiryDate: '05/2027',
    packColor: '#0E5A31',
    packAccent: '#ECF6F0',
  },
  {
    id: 'med-amoxicillin-500',
    name: 'Amoxicillin 500mg',
    genericName: 'Amoxicillin Trihydrate 500 mg',
    manufacturer: 'PrimeMed Antibiotics',
    categoryId: 'first-aid',
    dosageForm: 'Capsules',
    strength: '500 mg',
    packSize: 'Strip of 10 capsules',
    unitsPerPack: 10,
    price: 128,
    mrp: 145,
    stockStatus: 'in_stock',
    stockCount: 19,
    prescriptionRequired: true,
    warnings: [
      'Prescription required — licensed pharmacist must verify a valid doctor prescription.',
      'Notify your pharmacist if you have a penicillin allergy.',
      'Complete the entire prescribed course even if you feel better.',
    ],
    summary: 'Broad-spectrum antibiotic capsule prescribed for bacterial ear, throat, dental, and skin infections.',
    uses: ['Bacterial respiratory tract infections', 'Dental & sinus infections', 'Prescribed skin infections'],
    dosageGuidance: 'Take strictly as prescribed by your doctor, usually every 8 hours with or without food.',
    storage: 'Store below 25°C in a dry place away from moisture.',
    sideEffects: ['Mild diarrhea', 'Nausea', 'Skin rash (stop and seek care if severe)'],
    batchCode: 'NBM-2502P',
    expiryDate: '12/2027',
    packColor: '#0A4726',
    packAccent: '#FEF3C7',
  },
  {
    id: 'med-metformin-500',
    name: 'Metformin SR 500mg',
    genericName: 'Metformin Hydrochloride Sustained Release 500 mg',
    manufacturer: 'VitalCore Pharma',
    categoryId: 'heart-diabetes',
    dosageForm: 'Tablets',
    strength: '500 mg',
    packSize: 'Strip of 20 tablets',
    unitsPerPack: 20,
    price: 84,
    mrp: 96,
    stockStatus: 'in_stock',
    stockCount: 31,
    prescriptionRequired: true,
    warnings: [
      'Prescription required — pharmacist verification needed before dispensing.',
      'Take with evening meal and swallow whole; do not crush or chew.',
    ],
    summary: 'Sustained-release blood glucose therapy designed for steady, once-daily glycemic control.',
    uses: ['Type 2 diabetes maintenance', 'Long-term blood sugar management'],
    dosageGuidance: 'Follow your physician’s exact dosage schedule. Check blood glucose regularly as directed.',
    storage: 'Keep in the original blister foil at room temperature (below 30°C).',
    sideEffects: ['Mild metallic taste', 'Temporary stomach discomfort during first weeks'],
    batchCode: 'NBM-2411D',
    expiryDate: '09/2027',
    packColor: '#2C4A6B',
    packAccent: '#EEF2F7',
  },
  {
    id: 'med-salbutamol-inhaler',
    name: 'Salbutamol Inhaler 100mcg',
    genericName: 'Salbutamol Sulfate Metered-Dose Inhaler',
    manufacturer: 'AirWell Respiratory',
    categoryId: 'respiratory',
    dosageForm: 'Inhaler',
    strength: '100 mcg / actuation',
    packSize: 'Canister of 200 doses',
    unitsPerPack: 200,
    price: 175,
    mrp: 198,
    stockStatus: 'low_stock',
    stockCount: 3,
    prescriptionRequired: true,
    warnings: [
      'Prescription required — valid prescription verified by a licensed pharmacist.',
      'Low stock — only 3 canisters remaining in store.',
      'If reliever inhaler is needed more than twice weekly, review your asthma plan with a doctor.',
    ],
    summary: 'Fast-acting rescue inhaler for temporary relief of wheezing, tightness, and shortness of breath.',
    uses: ['Acute bronchospasm relief', 'Exercise-induced wheezing prevention'],
    dosageGuidance: 'Shake well before each puff. Use strictly as instructed with or without a spacer device.',
    storage: 'Store below 30°C. Do not puncture, burn, or expose canister to direct heat.',
    sideEffects: ['Mild hand tremor', 'Slightly faster heartbeat'],
    batchCode: 'NBM-2410R',
    expiryDate: '07/2027',
    packColor: '#0F5E59',
    packAccent: '#EAF4F3',
  },
  {
    id: 'med-vitamin-d3',
    name: 'Vitamin D3 60K Chewable',
    genericName: 'Cholecalciferol 60,000 IU',
    manufacturer: 'SunPulse Nutrition',
    categoryId: 'vitamins',
    dosageForm: 'Tablets',
    strength: '60,000 IU',
    packSize: 'Strip of 4 chewable tablets',
    unitsPerPack: 4,
    price: 142,
    mrp: 165,
    stockStatus: 'in_stock',
    stockCount: 25,
    prescriptionRequired: false,
    warnings: [
      'Weekly high-strength supplement — do not take daily.',
      'Ask our pharmacist before combining with other Vitamin D or calcium prescriptions.',
    ],
    summary: 'Orange-flavored weekly chewable tablet supporting bone strength, muscle function, and immunity.',
    uses: ['Vitamin D insufficiency maintenance', 'Bone and joint support', 'Immune health'],
    dosageGuidance: 'Usually 1 tablet chewed once weekly with the main meal of the day, or as advised.',
    storage: 'Store in a cool, dry place below 25°C.',
    sideEffects: ['Well tolerated at recommended weekly dosage'],
    batchCode: 'NBM-2503V',
    expiryDate: '01/2028',
    packColor: '#1B9451',
    packAccent: '#E7F4EC',
  },
  {
    id: 'med-antiseptic-cream',
    name: 'Antiseptic Healing Cream',
    genericName: 'Chlorhexidine Gluconate & Cetrimide',
    manufacturer: 'FirstShield Topical',
    categoryId: 'first-aid',
    dosageForm: 'Cream',
    strength: '30 g',
    packSize: 'Tube of 30 g',
    unitsPerPack: 1,
    price: 78,
    mrp: 90,
    stockStatus: 'in_stock',
    stockCount: 22,
    prescriptionRequired: false,
    warnings: [
      'For external use only — avoid contact with eyes and deep puncture wounds.',
      'Discontinue and consult a doctor if redness or swelling worsens.',
    ],
    summary: 'Soothing antiseptic cream to cleanse and protect minor cuts, scrapes, abrasions, and small burns.',
    uses: ['Minor cuts & grazes', 'Superficial kitchen burns', 'Chafed or irritated skin'],
    dosageGuidance: 'Clean the affected area gently and apply a thin layer 2–3 times daily. Cover with sterile gauze if needed.',
    storage: 'Cap tube tightly after use and keep below 25°C.',
    sideEffects: ['Rare mild skin sensitivity'],
    batchCode: 'NBM-2407T',
    expiryDate: '04/2027',
    packColor: '#8C342B',
    packAccent: '#F9ECEB',
  },
  {
    id: 'med-eye-drops',
    name: 'Lubricating Eye Drops',
    genericName: 'Carboxymethylcellulose Sodium 0.5%',
    manufacturer: 'ClearView Ophthalmics',
    categoryId: 'eye-care',
    dosageForm: 'Eye Drops',
    strength: '0.5% w/v',
    packSize: 'Dropper bottle of 10 ml',
    unitsPerPack: 1,
    price: 156,
    mrp: 175,
    stockStatus: 'in_stock',
    stockCount: 16,
    prescriptionRequired: false,
    warnings: [
      'Use within 30 days after opening the sterile seal.',
      'Do not touch the dropper tip to the eye, lashes, or fingers.',
    ],
    summary: 'Gentle tear-film lubricant relieving dry, gritty, screen-tired, and wind-irritated eyes.',
    uses: ['Digital eye strain & dryness', 'Air-conditioning irritation', 'Contact-lens comfort'],
    dosageGuidance: 'Instill 1–2 drops in each affected eye as needed. Remove contact lenses before applying if instructed.',
    storage: 'Store upright below 25°C. Keep tightly capped.',
    sideEffects: ['Brief mild blurring immediately after application'],
    batchCode: 'NBM-2501E',
    expiryDate: '10/2027',
    packColor: '#424F68',
    packAccent: '#F0F2F6',
  },
  {
    id: 'med-antacid-gel',
    name: 'Mint Antacid Suspension',
    genericName: 'Aluminium Hydroxide, Magnesium Hydroxide & Simethicone',
    manufacturer: 'DigestEase Labs',
    categoryId: 'digestive',
    dosageForm: 'Syrup',
    strength: '200 ml',
    packSize: 'Bottle of 200 ml',
    unitsPerPack: 1,
    price: 132,
    mrp: 150,
    stockStatus: 'in_stock',
    stockCount: 27,
    prescriptionRequired: false,
    warnings: [
      'Leave a 2-hour gap between this antacid and other oral medicines so absorption is not affected.',
    ],
    summary: 'Fast-acting sugar-free mint liquid for heartburn, acid reflux, bloating, and trapped gas.',
    uses: ['Acidity & heartburn', 'Post-meal indigestion', 'Gas & bloating discomfort'],
    dosageGuidance: 'Shake well. Adults: 10–15 ml 30 minutes after meals and at bedtime as required.',
    storage: 'Store below 30°C. Do not freeze.',
    sideEffects: ['Mild chalky aftertaste', 'Rare loose stool with excess use'],
    batchCode: 'NBM-2412G',
    expiryDate: '09/2027',
    packColor: '#7A5412',
    packAccent: '#FAF3E6',
  },
  {
    id: 'med-nasal-spray',
    name: 'Isotonic Saline Nasal Spray',
    genericName: 'Sodium Chloride 0.65% Gentle Mist',
    manufacturer: 'AirWell Respiratory',
    categoryId: 'respiratory',
    dosageForm: 'Spray',
    strength: '0.65% w/v',
    packSize: 'Spray bottle of 30 ml',
    unitsPerPack: 1,
    price: 110,
    mrp: 125,
    stockStatus: 'out_of_stock',
    stockCount: 0,
    prescriptionRequired: false,
    warnings: [
      'Currently out of stock — restocking expected tomorrow by 11:00 AM.',
      'For single-person hygiene, do not share nasal nozzle.',
    ],
    summary: 'Drug-free isotonic saline mist that moisturizes dry nasal passages and loosens mild congestion.',
    uses: ['Dry nasal passages', 'Allergy nasal rinse', 'Gentle congestion care'],
    dosageGuidance: 'Apply 1–2 gentle sprays into each nostril up to 4 times daily as required.',
    storage: 'Keep nozzle clean and store below 25°C.',
    sideEffects: ['Mild temporary tingling if nasal lining is very dry'],
    batchCode: 'NBM-2406N',
    expiryDate: '03/2027',
    packColor: '#5B6E64',
    packAccent: '#F1F5F3',
  },
];

export const INITIAL_PRESCRIPTIONS: PrescriptionRecord[] = [
  {
    id: 'RX-2041',
    fileName: 'Dr_Rahman_FollowUp_Dec2026.pdf',
    fileType: 'application/pdf',
    patientName: 'Amina Farooq',
    notes: 'Monthly diabetes maintenance refill. Prefer evening delivery after 6 PM.',
    deliveryMode: 'delivery',
    status: 'verified',
    submittedAt: '27 Dec 2026 · 04:15 PM',
    pharmacistNote: 'Verified by licensed pharmacist (Reg. #TN-48219). Eligible for dispensing.',
  },
  {
    id: 'RX-2048',
    fileName: 'Clinic_Prescription_Photo.jpg',
    fileType: 'image/jpeg',
    patientName: 'Imran Khan',
    notes: 'Salbutamol rescue inhaler refill + check alternative if low stock.',
    deliveryMode: 'pickup',
    status: 'under_review',
    submittedAt: 'Today · 09:42 AM',
    pharmacistNote: 'Queued for pharmacist verification — typical review time is 15–20 minutes.',
  },
];

export const INITIAL_ORDERS: OrderRecord[] = [
  {
    id: 'NBM-8492',
    date: 'Today · 09:45 AM',
    eta: 'Today, 05:30 PM – 07:00 PM',
    deliveryMode: 'delivery',
    addressOrStore: '14 Green Park Cross Rd, Flat 3B',
    stage: 'pharmacist_review',
    hasRxItem: true,
    prescriptionId: 'RX-2048',
    total: 217,
    deliveryFee: 0,
    items: [
      {
        medicineId: 'med-salbutamol-inhaler',
        name: 'Salbutamol Inhaler 100mcg',
        packSize: 'Canister of 200 doses',
        quantity: 1,
        price: 175,
        prescriptionRequired: true,
      },
      {
        medicineId: 'med-cetirizine-10',
        name: 'Cetirizine 10mg',
        packSize: 'Strip of 10 tablets',
        quantity: 1,
        price: 42,
        prescriptionRequired: false,
      },
    ],
    pharmacistNote: 'Holding dispatch until attached prescription RX-2048 completes pharmacist verification.',
  },
  {
    id: 'NBM-8465',
    date: '26 Dec 2026',
    eta: 'Delivered 26 Dec · 06:18 PM',
    deliveryMode: 'delivery',
    addressOrStore: '14 Green Park Cross Rd, Flat 3B',
    stage: 'delivered',
    hasRxItem: false,
    total: 188,
    deliveryFee: 25,
    items: [
      {
        medicineId: 'med-dolo-650',
        name: 'Paracetamol 650mg',
        packSize: 'Strip of 15 tablets',
        quantity: 2,
        price: 34,
        prescriptionRequired: false,
      },
      {
        medicineId: 'med-ors-electrolyte',
        name: 'WHO ORS Hydration Sachet',
        packSize: 'Box of 5 sachets',
        quantity: 1,
        price: 95,
        prescriptionRequired: false,
      },
    ],
  },
];

export const INITIAL_REFILLS: RefillReminder[] = [
  {
    id: 'ref-1',
    medicineId: 'med-metformin-500',
    medicineName: 'Metformin SR 500mg',
    dosage: '1 tablet with dinner',
    frequency: 'Once daily',
    unitsRemaining: 6,
    totalUnits: 20,
    unitsPerDose: 1,
    reminderTime: '20:30',
    enabled: true,
    lastTakenLabel: 'Yesterday · 08:35 PM',
    prescriptionRequired: true,
  },
  {
    id: 'ref-2',
    medicineId: 'med-vitamin-d3',
    medicineName: 'Vitamin D3 60K Chewable',
    dosage: '1 chewable tablet weekly',
    frequency: 'As needed',
    unitsRemaining: 2,
    totalUnits: 4,
    unitsPerDose: 1,
    reminderTime: '09:00',
    enabled: true,
    lastTakenLabel: 'Sunday · 09:15 AM',
    prescriptionRequired: false,
  },
  {
    id: 'ref-3',
    medicineId: 'med-cetirizine-10',
    medicineName: 'Cetirizine 10mg',
    dosage: '1 tablet at bedtime',
    frequency: 'Once daily',
    unitsRemaining: 3,
    totalUnits: 10,
    unitsPerDose: 1,
    reminderTime: '21:30',
    enabled: false,
    lastTakenLabel: '2 days ago',
    prescriptionRequired: false,
  },
];

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    sender: 'pharmacist',
    authorName: 'Pharmacist Desk · New Barakkath Medicals',
    text: 'Welcome to New Barakkath Medicals. Share a medicine question, interaction concern, or prescription order ID below. A licensed pharmacist reviews every message before replying.',
    timestamp: '09:00 AM',
  },
  {
    id: 'msg-2',
    sender: 'system',
    authorName: 'Safety Reminder',
    text: 'Do not share sensitive card numbers in chat. Licensed pharmacists verify all Rx prescriptions before dispensing.',
    timestamp: '09:00 AM',
  },
];

export const INITIAL_CALLBACKS: CallbackRequest[] = [
  {
    id: 'CB-310',
    patientName: 'Amina Farooq',
    phone: '+91 98401 44210',
    timeWindow: 'Afternoon (12 PM – 5 PM)',
    topic: 'Prescription Verification',
    notes: 'Confirm Metformin SR pack availability before evening pickup.',
    status: 'scheduled',
    createdAt: 'Today · 08:50 AM',
  },
];

export const INITIAL_ADDRESSES: SavedAddress[] = [
  {
    id: 'addr-1',
    label: 'Home',
    recipientName: 'Amina Farooq',
    phone: '+91 98401 44210',
    line1: '14 Green Park Cross Rd, Flat 3B',
    landmark: 'Near Tower Park Gate 2',
    city: 'Chennai',
    pincode: '600040',
  },
  {
    id: 'addr-2',
    label: 'Parents',
    recipientName: 'Farooq Ahmed',
    phone: '+91 98401 88102',
    line1: '27 Habibullah Road, 1st Floor',
    landmark: 'Opp. Vidyodaya School',
    city: 'Chennai',
    pincode: '600017',
  },
];

export const INITIAL_CONSENT: ConsentSettings = {
  storePrescriptions: true,
  refillReminders: true,
  pharmacistCallbacks: true,
  diagnosticsOptIn: false,
};

export function formatINR(amount: number): string {
  return `₹${amount.toFixed(0)}`;
}

export function formatStockLabel(stockStatus: Medicine['stockStatus'], stockCount: number): string {
  if (stockStatus === 'in_stock') return `In Stock · ${stockCount} packs`;
  if (stockStatus === 'low_stock') return `Low Stock · ${stockCount} left`;
  return 'Out of Stock · Restocking';
}

function localDateTimeOffset(daysAgo: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const INITIAL_HEALTH_LOGS: HealthLogEntry[] = [
  {
    id: 'hl-1',
    type: 'blood_sugar',
    recordedAt: localDateTimeOffset(0, 7, 15),
    value: 112,
    sugarContext: 'fasting',
    linkedReminderId: 'ref-1',
    linkedMedicineName: 'Metformin SR 500mg',
    notes: 'Before breakfast after morning walk',
  },
  {
    id: 'hl-2',
    type: 'blood_pressure',
    recordedAt: localDateTimeOffset(0, 7, 30),
    systolic: 122,
    diastolic: 78,
    notes: 'Seated reading, left arm after 5 min rest',
  },
  {
    id: 'hl-3',
    type: 'blood_sugar',
    recordedAt: localDateTimeOffset(1, 21, 15),
    value: 148,
    sugarContext: 'post_meal',
    linkedReminderId: 'ref-1',
    linkedMedicineName: 'Metformin SR 500mg',
    notes: '2 hours after dinner',
  },
  {
    id: 'hl-4',
    type: 'blood_pressure',
    recordedAt: localDateTimeOffset(1, 8, 5),
    systolic: 132,
    diastolic: 84,
    notes: 'Slightly rushed morning before commute',
  },
  {
    id: 'hl-5',
    type: 'heart_rate',
    recordedAt: localDateTimeOffset(2, 7, 40),
    value: 72,
    notes: 'Resting pulse check',
  },
  {
    id: 'hl-6',
    type: 'blood_sugar',
    recordedAt: localDateTimeOffset(2, 7, 10),
    value: 118,
    sugarContext: 'fasting',
    linkedReminderId: 'ref-1',
    linkedMedicineName: 'Metformin SR 500mg',
  },
  {
    id: 'hl-7',
    type: 'blood_pressure',
    recordedAt: localDateTimeOffset(3, 7, 25),
    systolic: 126,
    diastolic: 80,
  },
  {
    id: 'hl-8',
    type: 'blood_sugar',
    recordedAt: localDateTimeOffset(4, 7, 20),
    value: 124,
    sugarContext: 'fasting',
    linkedReminderId: 'ref-1',
    linkedMedicineName: 'Metformin SR 500mg',
  },
  {
    id: 'hl-9',
    type: 'weight',
    recordedAt: localDateTimeOffset(5, 7, 0),
    value: 68.4,
    notes: 'Morning fasting weight',
  },
  {
    id: 'hl-10',
    type: 'blood_pressure',
    recordedAt: localDateTimeOffset(5, 7, 35),
    systolic: 119,
    diastolic: 76,
  },
];

export function evaluateVitalStatus(entry: HealthLogEntry): {
  status: VitalStatus;
  label: string;
} {
  if (entry.type === 'blood_pressure') {
    const sys = entry.systolic ?? 0;
    const dia = entry.diastolic ?? 0;
    if (sys >= 160 || dia >= 100) return { status: 'high_alert', label: 'Very High' };
    if (sys < 90 || dia < 60) return { status: 'low', label: 'Low' };
    if (sys >= 130 || dia >= 85) return { status: 'elevated', label: 'Elevated' };
    return { status: 'normal', label: 'In Range' };
  }
  if (entry.type === 'blood_sugar') {
    const val = entry.value ?? 0;
    const ctx: SugarContext = entry.sugarContext || 'random';
    if (val < 70) return { status: 'high_alert', label: 'Low Alert' };
    if (val >= 250) return { status: 'high_alert', label: 'Very High' };
    if (ctx === 'fasting') {
      if (val > 125) return { status: 'elevated', label: 'Elevated' };
      return { status: 'normal', label: 'In Range' };
    }
    if (ctx === 'post_meal') {
      if (val > 180) return { status: 'elevated', label: 'Elevated' };
      return { status: 'normal', label: 'In Range' };
    }
    if (val > 160) return { status: 'elevated', label: 'Elevated' };
    return { status: 'normal', label: 'In Range' };
  }
  if (entry.type === 'heart_rate') {
    const bpm = entry.value ?? 0;
    if (bpm < 55) return { status: 'low', label: 'Low' };
    if (bpm > 100) return { status: 'elevated', label: 'High' };
    return { status: 'normal', label: 'In Range' };
  }
  return { status: 'normal', label: 'Logged' };
}

export function formatSugarContext(ctx?: SugarContext): string {
  if (ctx === 'fasting') return 'Fasting';
  if (ctx === 'post_meal') return 'Post-Meal';
  return 'Random';
}

