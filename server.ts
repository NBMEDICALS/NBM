import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const VALID_DOSAGE_FORMS = [
  'Tablets',
  'Capsules',
  'Syrup',
  'Cream',
  'Inhaler',
  'Eye Drops',
  'Sachet',
  'Spray',
  'Injection',
] as const;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

function futureDateString(daysFromNow: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function sanitizeBatch(raw: Record<string, unknown>, idx: number) {
  const dosageRaw = String(raw.dosageForm || 'Tablets');
  const dosageForm = VALID_DOSAGE_FORMS.includes(
    dosageRaw as (typeof VALID_DOSAGE_FORMS)[number]
  )
    ? dosageRaw
    : 'Tablets';

  const maxStock = Math.max(1, Math.min(100000, Math.round(Number(raw.maxStock) || 60)));
  const reorderThreshold = Math.max(
    0,
    Math.min(maxStock, Math.round(Number(raw.reorderThreshold) || 15))
  );
  const quantity = Math.max(0, Math.min(100000, Math.round(Number(raw.quantity) || 0)));
  const unitPrice = Math.max(0, Math.min(100000, Number(raw.unitPrice) || 50));

  const expiryRaw = String(raw.expiryDate || '').trim();
  const expiryDate = /^\d{4}-\d{2}-\d{2}$/.test(expiryRaw)
    ? expiryRaw
    : futureDateString(90 + idx * 30);

  const cleanBarcode = String(raw.barcode || '')
    .replace(/[^0-9A-Za-z-]/g, '')
    .slice(0, 24);
  const barcode =
    cleanBarcode.length >= 6
      ? cleanBarcode
      : `890900${String(100000 + idx).slice(-6)}`;

  const cleanBatch = String(raw.batchCode || '')
    .toUpperCase()
    .replace(/[^0-9A-Za-z-]/g, '')
    .slice(0, 32);
  const batchCode = cleanBatch.length >= 3 ? cleanBatch : `NBM-GEN${idx + 1}`;

  return {
    medicineName: String(raw.medicineName || `Medicine Item ${idx + 1}`).slice(0, 120),
    genericName: String(raw.genericName || raw.medicineName || 'Active compound').slice(0, 140),
    dosageForm,
    packSize: String(raw.packSize || 'Pack of 10 units').slice(0, 60),
    barcode,
    batchCode,
    rackLocation: String(raw.rackLocation || `A${(idx % 4) + 1}-0${(idx % 9) + 1}`).slice(0, 32),
    supplier: String(raw.supplier || 'Primary Medical Distributor').slice(0, 80),
    quantity,
    reorderThreshold,
    maxStock,
    unitPrice,
    expiryDate,
    prescriptionRequired: Boolean(raw.prescriptionRequired),
    notes: String(raw.notes || '').slice(0, 160),
  };
}

function sanitizeRule(raw: Record<string, unknown>, idx: number) {
  const sev = String(raw.severity || 'warning');
  const severity = sev === 'critical' || sev === 'warning' || sev === 'watch' ? sev : 'warning';
  const roleRaw = String(raw.ownerRole || 'pharmacist');
  const ownerRole =
    roleRaw === 'admin' || roleRaw === 'pharmacist' || roleRaw === 'staff'
      ? roleRaw
      : 'pharmacist';
  return {
    id: `rule-${idx + 1}`,
    name: String(raw.name || `Policy Rule ${idx + 1}`).slice(0, 80),
    category: ['expiry', 'reorder', 'cold_chain', 'compliance'].includes(String(raw.category))
      ? String(raw.category)
      : 'expiry',
    triggerDays:
      typeof raw.triggerDays === 'number' && Number.isFinite(raw.triggerDays)
        ? Math.max(-365, Math.min(730, Math.round(raw.triggerDays)))
        : null,
    condition: String(raw.condition || 'When batch matches rule criteria').slice(0, 180),
    action: String(raw.action || 'Flag for licensed pharmacist review').slice(0, 200),
    severity,
    ownerRole,
    enabled: true,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/inventory/parse-spec', async (req: Request, res: Response) => {
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    if (!description) {
      res.status(400).json({ error: 'Please provide a plain-English description to convert.' });
      return;
    }
    if (description.length > 6000) {
      res.status(400).json({ error: 'Description is too long (maximum 6,000 characters).' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error:
          'Server AI key is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: `You convert plain-English descriptions of pharmacy medicines, stock batches, storage constraints, reorder levels, and expiry policies into a clean, working back-office JSON data layer for New Barakkath Medicals (today is ${todayIso}).
Rules:
- Interpret relative expiry dates like "in 20 days", "next month", or "expires in 6 weeks" relative to ${todayIso} and output ISO YYYY-MM-DD dates.
- Infer realistic missing operational fields (genericName, packSize, barcode, batchCode, rackLocation, supplier, maxStock, unitPrice in INR) when omitted, keeping reorderThreshold <= maxStock.
- dosageForm MUST be one of: ${VALID_DOSAGE_FORMS.join(', ')}.
- Create concrete, actionable expiry, reorder, cold-chain, or compliance rules matching the user's description.
- Keep notes concise and include a clear summary explaining what was modeled. Do not invent regulatory approvals or claim compliance certification.`,
        input: description,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              batches: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    medicineName: { type: 'string' },
                    genericName: { type: 'string' },
                    dosageForm: { type: 'string', enum: [...VALID_DOSAGE_FORMS] },
                    packSize: { type: 'string' },
                    barcode: { type: 'string' },
                    batchCode: { type: 'string' },
                    rackLocation: { type: 'string' },
                    supplier: { type: 'string' },
                    quantity: { type: 'integer' },
                    reorderThreshold: { type: 'integer' },
                    maxStock: { type: 'integer' },
                    unitPrice: { type: 'number' },
                    expiryDate: { type: 'string' },
                    prescriptionRequired: { type: 'boolean' },
                    notes: { type: 'string' },
                  },
                  required: [
                    'medicineName',
                    'genericName',
                    'dosageForm',
                    'packSize',
                    'barcode',
                    'batchCode',
                    'rackLocation',
                    'supplier',
                    'quantity',
                    'reorderThreshold',
                    'maxStock',
                    'unitPrice',
                    'expiryDate',
                    'prescriptionRequired',
                  ],
                },
              },
              rules: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    category: {
                      type: 'string',
                      enum: ['expiry', 'reorder', 'cold_chain', 'compliance'],
                    },
                    triggerDays: { type: ['integer', 'null'] },
                    condition: { type: 'string' },
                    action: { type: 'string' },
                    severity: { type: 'string', enum: ['critical', 'warning', 'watch'] },
                    ownerRole: { type: 'string', enum: ['admin', 'pharmacist', 'staff'] },
                  },
                  required: ['name', 'category', 'condition', 'action', 'severity', 'ownerRole'],
                },
              },
              customFields: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    fieldName: { type: 'string' },
                    type: { type: 'string' },
                    purpose: { type: 'string' },
                  },
                  required: ['fieldName', 'type', 'purpose'],
                },
              },
            },
            required: ['summary', 'batches', 'rules', 'customFields'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty structured response from model.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        summary?: string;
        batches?: Record<string, unknown>[];
        rules?: Record<string, unknown>[];
        customFields?: { fieldName?: string; type?: string; purpose?: string }[];
      };

      const batches = Array.isArray(parsed.batches)
        ? parsed.batches.slice(0, 20).map((b, i) => sanitizeBatch(b, i))
        : [];
      const rules = Array.isArray(parsed.rules)
        ? parsed.rules.slice(0, 16).map((r, i) => sanitizeRule(r, i))
        : [];
      const customFields = Array.isArray(parsed.customFields)
        ? parsed.customFields.slice(0, 12).map((f) => ({
            fieldName: String(f.fieldName || 'customField').slice(0, 48),
            type: String(f.type || 'string').slice(0, 32),
            purpose: String(f.purpose || '').slice(0, 140),
          }))
        : [];

      res.json({
        summary: String(parsed.summary || 'Structured pharmacy data layer generated.').slice(
          0,
          400
        ),
        batches,
        rules,
        customFields,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to parse description.';
      console.error('parse-spec error:', msg);
      res.status(502).json({
        error: msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')
          ? 'Please verify your GEMINI_API_KEY in Settings > Secrets.'
          : msg.includes('RESOURCE_EXHAUSTED')
            ? 'Quota limit reached. Please retry shortly or check your API billing tier.'
            : `Conversion failed: ${msg}`,
      });
    }
  });

  const ALLOWED_OCR_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/pdf',
  ]);

  app.post(
    '/api/prescriptions/read-ocr',
    express.json({ limit: '10mb' }),
    async (req: Request, res: Response) => {
      const rawMime = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : '';
      const rawBase64Input =
        typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';

      if (!ALLOWED_OCR_MIMES.has(rawMime)) {
        res.status(400).json({
          error: 'Unsupported prescription file type. Upload a JPG, PNG, WebP image, or PDF.',
        });
        return;
      }

      const cleanedBase64 = rawBase64Input.replace(/^data:[^;]+;base64,/, '');
      if (!cleanedBase64 || cleanedBase64.length < 32) {
        res.status(400).json({ error: 'Missing or invalid prescription image data.' });
        return;
      }
      if (cleanedBase64.length > 9_000_000) {
        res.status(413).json({
          error: 'Prescription image is too large for OCR. Please upload a file under 6 MB.',
        });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            'Server AI key is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const rawCatalog = Array.isArray(req.body?.catalog) ? req.body.catalog : [];
      const catalogList = rawCatalog.slice(0, 40).map((item: Record<string, unknown>) => ({
        id: String(item.id || '').slice(0, 64),
        name: String(item.name || '').slice(0, 100),
        genericName: String(item.genericName || '').slice(0, 120),
        strength: String(item.strength || '').slice(0, 40),
      }));

      const catalogIds = new Set(catalogList.map((c: { id: string }) => c.id).filter(Boolean));
      const catalogPrompt =
        catalogList.length > 0
          ? `Store catalog items (match matchedCatalogId ONLY if the prescription medicine clearly matches the exact generic/brand salt & strength, otherwise return null):\n${catalogList
              .map(
                (c: { id: string; name: string; genericName: string; strength: string }) =>
                  `- id="${c.id}" | name="${c.name}" | generic="${c.genericName}" | strength="${c.strength}"`
              )
              .join('\n')}`
          : 'No catalog list provided; set matchedCatalogId to null.';

      try {
        const mediaBlock =
          rawMime === 'application/pdf'
            ? {
                type: 'document' as const,
                mime_type: 'application/pdf',
                data: cleanedBase64,
              }
            : {
                type: 'image' as const,
                mime_type: rawMime,
                data: cleanedBase64,
              };

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          generation_config: { thinking_level: 'low' },
          system_instruction: `You are a careful pharmacy prescription OCR assistant for New Barakkath Medicals in India.
Extract medicine names, strengths, dosage instructions (e.g., 1-0-1 after food, OD, BD, once weekly), and patient metadata from the uploaded prescription image or PDF.
Strict safety rules:
- NEVER guess or fabricate a medicine that is not visibly written on the prescription.
- If handwriting is unclear or ambiguous, lower confidence to "low" and add a brief note requesting pharmacist verification.
- Note whether the doctor's stamp/signature and prescription date appear visible.
- Match matchedCatalogId strictly from the supplied catalog list when confident on active ingredient and strength; otherwise return null.
- Keep rawText concise and faithfully transcribed (skip irrelevant blank margins). Do NOT give medical diagnosis or treatment advice.`,
          input: [
            mediaBlock,
            {
              type: 'text',
              text: `Read this prescription and extract every visible medicine name, strength, dosage, and verification cues as JSON.\n\n${catalogPrompt}`,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                rawText: { type: 'string' },
                patientNameDetected: { type: ['string', 'null'] },
                doctorStampVisible: { type: 'boolean' },
                dateVisible: { type: 'boolean' },
                legibilityNote: { type: 'string' },
                items: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      medicineName: { type: 'string' },
                      strength: { type: 'string' },
                      dosageInstruction: { type: 'string' },
                      frequency: { type: 'string' },
                      suggestedQty: { type: 'integer' },
                      matchedCatalogId: { type: ['string', 'null'] },
                      confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                      note: { type: 'string' },
                    },
                    required: [
                      'medicineName',
                      'strength',
                      'dosageInstruction',
                      'frequency',
                      'suggestedQty',
                      'matchedCatalogId',
                      'confidence',
                    ],
                  },
                },
              },
              required: [
                'rawText',
                'patientNameDetected',
                'doctorStampVisible',
                'dateVisible',
                'legibilityNote',
                'items',
              ],
            },
          },
        });

        const rawOutput = interaction.output_text?.trim();
        if (!rawOutput) {
          res.status(502).json({ error: 'OCR returned an empty response. Please try a clearer image.' });
          return;
        }

        const parsed = JSON.parse(rawOutput) as {
          rawText?: string;
          patientNameDetected?: string | null;
          doctorStampVisible?: boolean;
          dateVisible?: boolean;
          legibilityNote?: string;
          items?: Record<string, unknown>[];
        };

        const items = Array.isArray(parsed.items)
          ? parsed.items.slice(0, 25).map((item) => {
              const rawId =
                typeof item.matchedCatalogId === 'string' ? item.matchedCatalogId.trim() : '';
              const matchedCatalogId = rawId && catalogIds.has(rawId) ? rawId : null;
              const confRaw = String(item.confidence || 'medium');
              const confidence =
                confRaw === 'high' || confRaw === 'medium' || confRaw === 'low'
                  ? confRaw
                  : 'medium';
              const qtyRaw = Number(item.suggestedQty);
              const suggestedQty =
                Number.isFinite(qtyRaw) && qtyRaw >= 1 ? Math.min(10, Math.round(qtyRaw)) : 1;

              return {
                medicineName: String(item.medicineName || 'Unlabeled item').slice(0, 120),
                strength: String(item.strength || '').slice(0, 48),
                dosageInstruction: String(item.dosageInstruction || 'As prescribed').slice(0, 160),
                frequency: String(item.frequency || '').slice(0, 60),
                suggestedQty,
                matchedCatalogId,
                confidence,
                note: String(item.note || '').slice(0, 160),
              };
            })
          : [];

        res.json({
          rawText: String(parsed.rawText || '').slice(0, 4000),
          patientNameDetected:
            typeof parsed.patientNameDetected === 'string' && parsed.patientNameDetected.trim()
              ? parsed.patientNameDetected.trim().slice(0, 80)
              : null,
          doctorStampVisible: Boolean(parsed.doctorStampVisible),
          dateVisible: Boolean(parsed.dateVisible),
          legibilityNote: String(
            parsed.legibilityNote || 'Review extracted items carefully before ordering.'
          ).slice(0, 200),
          items,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'OCR extraction failed.';
        console.error('prescription-ocr error:', msg);
        res.status(502).json({
          error:
            msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')
              ? 'Please verify your GEMINI_API_KEY in Settings > Secrets.'
              : msg.includes('RESOURCE_EXHAUSTED')
                ? 'Quota limit reached. Please retry shortly or check your API billing tier.'
                : `Could not read prescription: ${msg}`,
        });
      }
    }
  );

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

void startServer();
