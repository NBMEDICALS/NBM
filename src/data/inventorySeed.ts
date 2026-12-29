import type { InventoryDosageForm } from '../types/inventory';

function dateFromToday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export interface SeedBatchInput {
  id: string;
  medicineName: string;
  genericName: string;
  dosageForm: InventoryDosageForm;
  packSize: string;
  barcode: string;
  batchCode: string;
  rackLocation: string;
  supplier: string;
  quantity: number;
  reorderThreshold: number;
  maxStock: number;
  unitPrice: number;
  expiryDate: string;
  prescriptionRequired: boolean;
  reorderStatus: 'none' | 'flagged' | 'ordered';
  batchStatus: 'active' | 'quarantined' | 'return_pending';
}

export function buildSampleInventoryBatches(): SeedBatchInput[] {
  return [
    {
      id: 'batch-amox-2501',
      medicineName: 'Amoxicillin 500mg',
      genericName: 'Amoxicillin Trihydrate 500 mg',
      dosageForm: 'Capsules',
      packSize: 'Strip of 10 capsules',
      barcode: '8901234560012',
      batchCode: 'NBM-2502P',
      rackLocation: 'A2-04',
      supplier: 'PrimeMed Distributors',
      quantity: 14,
      reorderThreshold: 20,
      maxStock: 80,
      unitPrice: 128,
      expiryDate: dateFromToday(18), // <= 30 days critical
      prescriptionRequired: true,
      reorderStatus: 'flagged',
      batchStatus: 'active',
    },
    {
      id: 'batch-salb-2410',
      medicineName: 'Salbutamol Inhaler 100mcg',
      genericName: 'Salbutamol Sulfate MDI',
      dosageForm: 'Inhaler',
      packSize: 'Canister of 200 doses',
      barcode: '8901234560029',
      batchCode: 'NBM-2410R',
      rackLocation: 'R1-02',
      supplier: 'AirWell Respiratory',
      quantity: 3,
      reorderThreshold: 10,
      maxStock: 40,
      unitPrice: 175,
      expiryDate: dateFromToday(26), // <= 30 days critical
      prescriptionRequired: true,
      reorderStatus: 'ordered',
      batchStatus: 'active',
    },
    {
      id: 'batch-syrup-2408',
      medicineName: 'Honey & Ivy Cough Syrup',
      genericName: 'Dextromethorphan Herbal Base',
      dosageForm: 'Syrup',
      packSize: 'Bottle of 100 ml',
      barcode: '8901234560036',
      batchCode: 'NBM-2408S',
      rackLocation: 'B1-06',
      supplier: 'Barakkath Wholesale',
      quantity: 4,
      reorderThreshold: 12,
      maxStock: 50,
      unitPrice: 118,
      expiryDate: dateFromToday(44), // 31-60 days
      prescriptionRequired: false,
      reorderStatus: 'flagged',
      batchStatus: 'active',
    },
    {
      id: 'batch-eye-2501',
      medicineName: 'Lubricating Eye Drops',
      genericName: 'Carboxymethylcellulose 0.5%',
      dosageForm: 'Eye Drops',
      packSize: 'Dropper bottle of 10 ml',
      barcode: '8901234560043',
      batchCode: 'NBM-2501E',
      rackLocation: 'C3-01',
      supplier: 'ClearView Ophthalmics',
      quantity: 16,
      reorderThreshold: 10,
      maxStock: 45,
      unitPrice: 156,
      expiryDate: dateFromToday(53), // 31-60 days
      prescriptionRequired: false,
      reorderStatus: 'none',
      batchStatus: 'active',
    },
    {
      id: 'batch-cream-2407',
      medicineName: 'Antiseptic Healing Cream',
      genericName: 'Chlorhexidine & Cetrimide',
      dosageForm: 'Cream',
      packSize: 'Tube of 30 g',
      barcode: '8901234560050',
      batchCode: 'NBM-2407T',
      rackLocation: 'D1-03',
      supplier: 'FirstShield Topical',
      quantity: 22,
      reorderThreshold: 15,
      maxStock: 60,
      unitPrice: 78,
      expiryDate: dateFromToday(74), // 61-90 days
      prescriptionRequired: false,
      reorderStatus: 'none',
      batchStatus: 'active',
    },
    {
      id: 'batch-ors-2412',
      medicineName: 'WHO ORS Hydration Sachet',
      genericName: 'Oral Rehydration Salts 21.8 g',
      dosageForm: 'Sachet',
      packSize: 'Box of 5 sachets',
      barcode: '8901234560067',
      batchCode: 'NBM-2412H',
      rackLocation: 'B4-02',
      supplier: 'MedCare Life Sciences',
      quantity: 11,
      reorderThreshold: 18,
      maxStock: 90,
      unitPrice: 95,
      expiryDate: dateFromToday(82), // 61-90 days
      prescriptionRequired: false,
      reorderStatus: 'none',
      batchStatus: 'active',
    },
    {
      id: 'batch-dolo-2409',
      medicineName: 'Paracetamol 650mg',
      genericName: 'Acetaminophen 650 mg',
      dosageForm: 'Tablets',
      packSize: 'Strip of 15 tablets',
      barcode: '8901234560074',
      batchCode: 'NBM-2409A',
      rackLocation: 'A1-01',
      supplier: 'Apex Formulations Ltd.',
      quantity: 42,
      reorderThreshold: 25,
      maxStock: 120,
      unitPrice: 34,
      expiryDate: dateFromToday(220),
      prescriptionRequired: false,
      reorderStatus: 'none',
      batchStatus: 'active',
    },
    {
      id: 'batch-metf-2411',
      medicineName: 'Metformin SR 500mg',
      genericName: 'Metformin HCl Sustained Release',
      dosageForm: 'Tablets',
      packSize: 'Strip of 20 tablets',
      barcode: '8901234560081',
      batchCode: 'NBM-2411D',
      rackLocation: 'A3-05',
      supplier: 'VitalCore Pharma',
      quantity: 31,
      reorderThreshold: 20,
      maxStock: 100,
      unitPrice: 84,
      expiryDate: dateFromToday(285),
      prescriptionRequired: true,
      reorderStatus: 'none',
      batchStatus: 'active',
    },
    {
      id: 'batch-cet-2501',
      medicineName: 'Cetirizine 10mg',
      genericName: 'Cetirizine Hydrochloride 10 mg',
      dosageForm: 'Tablets',
      packSize: 'Strip of 10 tablets',
      barcode: '8901234560098',
      batchCode: 'NBM-2501C',
      rackLocation: 'B2-03',
      supplier: 'Greenleaf Remedies',
      quantity: 28,
      reorderThreshold: 15,
      maxStock: 90,
      unitPrice: 42,
      expiryDate: dateFromToday(340),
      prescriptionRequired: false,
      reorderStatus: 'none',
      batchStatus: 'active',
    },
    {
      id: 'batch-nasal-2406',
      medicineName: 'Isotonic Saline Nasal Spray',
      genericName: 'Sodium Chloride 0.65% Mist',
      dosageForm: 'Spray',
      packSize: 'Spray bottle of 30 ml',
      barcode: '8901234560104',
      batchCode: 'NBM-2406N',
      rackLocation: 'R2-01',
      supplier: 'AirWell Respiratory',
      quantity: 0,
      reorderThreshold: 10,
      maxStock: 40,
      unitPrice: 110,
      expiryDate: dateFromToday(-5), // Expired — needs quarantine/return
      prescriptionRequired: false,
      reorderStatus: 'flagged',
      batchStatus: 'quarantined',
    },
  ];
}
