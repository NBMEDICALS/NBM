import type { Medicine } from '../types/pharmacy';

export interface OcrExtractedItem {
  medicineName: string;
  strength: string;
  dosageInstruction: string;
  frequency: string;
  suggestedQty: number;
  matchedCatalogId: string | null;
  confidence: 'high' | 'medium' | 'low';
  note?: string;
}

export interface OcrPrescriptionResult {
  rawText: string;
  patientNameDetected: string | null;
  doctorStampVisible: boolean;
  dateVisible: boolean;
  legibilityNote: string;
  items: OcrExtractedItem[];
}

export function matchExtractedToCatalog(
  item: OcrExtractedItem,
  medicines: Medicine[]
): Medicine | null {
  if (item.matchedCatalogId) {
    const exact = medicines.find((m) => m.id === item.matchedCatalogId);
    if (exact) return exact;
  }

  const combined = `${item.medicineName} ${item.strength}`.toLowerCase();
  const token = item.medicineName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .find((t) => t.length >= 4);

  if (!token) return null;

  return (
    medicines.find((m) => {
      const mName = m.name.toLowerCase();
      const mGen = m.genericName.toLowerCase();
      if (mName.includes(token) || mGen.includes(token)) {
        // Prefer matching strength if both mention mg/mcg/iu
        const strengthMatch = item.strength.match(/\d+/);
        if (strengthMatch) {
          return (
            mName.includes(strengthMatch[0]) ||
            mGen.includes(strengthMatch[0]) ||
            m.strength.toLowerCase().includes(strengthMatch[0])
          );
        }
        return true;
      }
      return combined.includes(mName.split(' ')[0].toLowerCase()) && mName.split(' ')[0].length >= 5;
    }) || null
  );
}

export async function readPrescriptionWithOcr(
  fileDataUrl: string,
  mimeType: string,
  medicines: Medicine[]
): Promise<OcrPrescriptionResult> {
  const response = await fetch('/api/prescriptions/read-ocr', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64: fileDataUrl,
      mimeType,
      catalog: medicines.map((m) => ({
        id: m.id,
        name: m.name,
        genericName: m.genericName,
        strength: m.strength,
      })),
    }),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<OcrPrescriptionResult> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `OCR request failed (${response.status}).`);
  }

  return {
    rawText: String(data.rawText || ''),
    patientNameDetected: data.patientNameDetected ?? null,
    doctorStampVisible: Boolean(data.doctorStampVisible),
    dateVisible: Boolean(data.dateVisible),
    legibilityNote: String(
      data.legibilityNote || 'Review extracted medicines carefully before adding to cart.'
    ),
    items: Array.isArray(data.items) ? data.items : [],
  };
}
