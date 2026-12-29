export type AppTab = 'home' | 'catalog' | 'refills' | 'orders' | 'account' | 'inventory';

export type FontScale = 'standard' | 'large' | 'xlarge';

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export type PaymentMethod = 'upi' | 'card' | 'cod';

export type DosageForm =
  | 'Tablets'
  | 'Capsules'
  | 'Syrup'
  | 'Cream'
  | 'Inhaler'
  | 'Eye Drops'
  | 'Sachet'
  | 'Spray';

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  landmark: string;
  city: string;
  pincode: string;
}

export interface ConsentSettings {
  storePrescriptions: boolean;
  refillReminders: boolean;
  pharmacistCallbacks: boolean;
  diagnosticsOptIn: boolean;
}

export interface MedicineCategory {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  bgHex: string;
  iconName:
    | 'thermometer'
    | 'wind'
    | 'heart-pulse'
    | 'shield-plus'
    | 'sparkles'
    | 'droplets'
    | 'pill'
    | 'activity';
}

export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  manufacturer: string;
  categoryId: string;
  dosageForm: DosageForm;
  strength: string;
  packSize: string;
  unitsPerPack: number;
  price: number;
  mrp: number;
  stockStatus: StockStatus;
  stockCount: number;
  prescriptionRequired: boolean;
  warnings: string[];
  summary: string;
  uses: string[];
  dosageGuidance: string;
  storage: string;
  sideEffects: string[];
  batchCode: string;
  expiryDate: string;
  packColor: string;
  packAccent: string;
}

export interface CartItem {
  medicineId: string;
  quantity: number;
}

export interface PrescriptionRecord {
  id: string;
  fileName: string;
  fileType: string;
  previewUrl?: string;
  patientName: string;
  notes: string;
  deliveryMode: 'delivery' | 'pickup';
  status: 'under_review' | 'verified' | 'needs_clarification';
  submittedAt: string;
  pharmacistNote?: string;
}

export type OrderStage =
  | 'placed'
  | 'pharmacist_review'
  | 'packed'
  | 'out_for_delivery'
  | 'delivered';

export interface OrderItem {
  medicineId?: string;
  name: string;
  packSize: string;
  quantity: number;
  price: number;
  prescriptionRequired: boolean;
}

export interface OrderRecord {
  id: string;
  date: string;
  eta: string;
  deliveryMode: 'delivery' | 'pickup';
  addressOrStore: string;
  paymentMethod?: PaymentMethod;
  stage: OrderStage;
  hasRxItem: boolean;
  prescriptionId?: string;
  total: number;
  deliveryFee: number;
  items: OrderItem[];
  pharmacistNote?: string;
  riderName?: string;
  liveFirestoreId?: string;
  liveStage?: OrderStage | 'cancelled';
  livePaymentStatus?: 'pending' | 'cod_due' | 'paid';
  liveRxStatus?: 'none' | 'under_review' | 'verified' | 'needs_clarification';
}

export interface RefillReminder {
  id: string;
  medicineId?: string;
  medicineName: string;
  dosage: string;
  frequency: 'Once daily' | 'Twice daily' | 'Three times daily' | 'As needed';
  unitsRemaining: number;
  totalUnits: number;
  unitsPerDose: number;
  reminderTime: string;
  enabled: boolean;
  lastTakenLabel: string;
  prescriptionRequired: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'pharmacist' | 'system';
  authorName: string;
  text: string;
  timestamp: string;
  attachedMedicineName?: string;
}

export interface CallbackRequest {
  id: string;
  patientName: string;
  phone: string;
  timeWindow: string;
  topic: string;
  notes: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt: string;
}

export type VitalType = 'blood_pressure' | 'blood_sugar' | 'heart_rate' | 'weight';

export type SugarContext = 'fasting' | 'post_meal' | 'random';

export type VitalStatus = 'normal' | 'elevated' | 'high_alert' | 'low';

export interface HealthLogEntry {
  id: string;
  type: VitalType;
  /** ISO date-time string, e.g. '2026-12-29T07:30' */
  recordedAt: string;
  /** Blood pressure systolic (mmHg) */
  systolic?: number;
  /** Blood pressure diastolic (mmHg) */
  diastolic?: number;
  /** Blood sugar (mg/dL), heart rate (bpm), or weight (kg) */
  value?: number;
  sugarContext?: SugarContext;
  linkedReminderId?: string;
  linkedMedicineName?: string;
  notes?: string;
}

