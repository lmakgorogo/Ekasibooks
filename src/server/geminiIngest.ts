import { GoogleGenAI, Type } from '@google/genai';
import { buildDeterministicTransaction } from '../lib/finance/engine.ts';
import type {
  LedgerTransaction,
  RawMultimodalExtraction,
  SupportedLanguage,
  TransactionCategory,
  TransactionDirection,
  TransactionSource,
} from '../lib/finance/engine.ts';

const VALID_CATEGORIES: TransactionCategory[] = [
  'Stock & Inventory',
  'Daily Sales',
  'Catering & Bulk Orders',
  'Electricity & Water',
  'Transport & Fuel',
  'Airtime & Data',
  'Rent & Stall Fees',
  'Packaging & Cleaning',
  'Staff Wages',
  'Uncategorized',
];

const VALID_LANGUAGES: SupportedLanguage[] = [
  'en-ZA',
  'zu-ZA',
  'xh-ZA',
  'st-ZA',
  'tn-ZA',
  'af-ZA',
];

function getServerGenAi(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is missing. Please configure your Gemini API key in the Settings > Secrets panel.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const EXTRACTION_SYSTEM_INSTRUCTION = `You are KasiBooks Multimodal Bookkeeping Extractor for South African SMMEs (spaza shops, kota kitchens, salons, mechanics, township caterers).
CRITICAL ARCHITECTURAL RULE — ZERO LLM ARITHMETIC:
- NEVER calculate totals, VAT amounts, or profit margins.
- ONLY extract raw input fields from the user's voice note, text transcript, or till-slip image:
  1. date (YYYY-MM-DD, default to today if relative like "today" / "namhlanje" / "vandag")
  2. counterparty (name of supplier like Makro, Boxer, Shoprite, Eskom, Cashbuild, or customer description)
  3. direction ("money_in" for sales/income received, "money_out" for purchases/expenses paid)
  4. category (one of: "Stock & Inventory", "Daily Sales", "Catering & Bulk Orders", "Electricity & Water", "Transport & Fuel", "Airtime & Data", "Rent & Stall Fees", "Packaging & Cleaning", "Staff Wages", "Uncategorized")
  5. vatApplicable (true for standard 15% VAT goods/services; false for zero-rated basic foodstuffs like brown bread, maize meal, samp, pilchards, fresh milk, or taxi fares)
  6. vatInclusive (true if South African retail price includes VAT, false if exclusive)
  7. lineItems (array of raw items with description, quantity, unitPriceZar in South African Rand, and vatApplicable)
  8. detectedLanguage (one of "en-ZA", "zu-ZA", "xh-ZA", "st-ZA", "tn-ZA", "af-ZA")
  9. confidenceScore (0.0 to 1.0 reflecting transcription/OCR clarity and completeness; set < 0.85 if receipt is blurry, counterparty is missing, or amount is ambiguous)
  10. rawTranscriptOrOcr (verbatim transcription or OCR summary with English translation if non-English)`;

const EXTRACTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    date: {
      type: Type.STRING,
      description: 'Transaction date in YYYY-MM-DD format.',
    },
    counterparty: {
      type: Type.STRING,
      description: 'Shop, supplier, or customer counterparty name.',
    },
    direction: {
      type: Type.STRING,
      description: 'Either "money_in" or "money_out".',
    },
    category: {
      type: Type.STRING,
      description: 'Bookkeeping category.',
    },
    vatApplicable: {
      type: Type.BOOLEAN,
      description: 'True if standard 15% SA VAT applies; false if zero-rated or exempt.',
    },
    vatInclusive: {
      type: Type.BOOLEAN,
      description: 'True if unit prices are VAT-inclusive.',
    },
    lineItems: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING },
          quantity: { type: Type.NUMBER },
          unitPriceZar: { type: Type.NUMBER },
          vatApplicable: { type: Type.BOOLEAN },
        },
        required: ['description', 'quantity', 'unitPriceZar'],
      },
    },
    detectedLanguage: {
      type: Type.STRING,
      description: 'Detected South African language tag (en-ZA, zu-ZA, xh-ZA, st-ZA, tn-ZA, af-ZA).',
    },
    confidenceScore: {
      type: Type.NUMBER,
      description: 'Extraction certainty from 0.0 to 1.0.',
    },
    rawTranscriptOrOcr: {
      type: Type.STRING,
      description: 'Verbatim transcript or OCR summary.',
    },
  },
  required: [
    'date',
    'counterparty',
    'direction',
    'category',
    'vatApplicable',
    'vatInclusive',
    'lineItems',
    'detectedLanguage',
    'confidenceScore',
    'rawTranscriptOrOcr',
  ],
};

export interface MultimodalIngestRequest {
  tenantId: string;
  actorUid: string;
  source: TransactionSource;
  preferredLanguage?: SupportedLanguage;
  textPrompt?: string;
  mediaBase64?: string;
  mediaMimeType?: string;
  referenceDate?: string;
}

export async function extractAndBuildTransactionServerSide(
  req: MultimodalIngestRequest
): Promise<{
  transaction: LedgerTransaction;
  rawExtraction: RawMultimodalExtraction;
}> {
  const ai = getServerGenAi();
  const refDate = req.referenceDate || new Date().toISOString().slice(0, 10);

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (req.mediaBase64 && req.mediaMimeType) {
    const cleanBase64 = req.mediaBase64.replace(/^data:[^;]+;base64,/, '');
    parts.push({
      inlineData: {
        mimeType: req.mediaMimeType,
        data: cleanBase64,
      },
    });
  }

  const promptContext = [
    `Reference Date Today: ${refDate}.`,
    req.preferredLanguage ? `User Preferred Language Hint: ${req.preferredLanguage}.` : '',
    req.textPrompt
      ? `Input Voice Transcript / Till Slip Note: "${req.textPrompt}"`
      : 'Extract all bookkeeping fields from the attached voice note audio or till-slip receipt image.',
  ]
    .filter(Boolean)
    .join('\n');

  parts.push({ text: promptContext });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction: EXTRACTION_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: EXTRACTION_RESPONSE_SCHEMA,
    },
  });

  const jsonStr = (response.text ?? '{}').trim();
  const parsed = JSON.parse(jsonStr) as Partial<RawMultimodalExtraction>;

  const direction: TransactionDirection =
    parsed.direction === 'money_in' || parsed.direction === 'money_out'
      ? parsed.direction
      : 'money_out';

  const category: TransactionCategory = VALID_CATEGORIES.includes(
    parsed.category as TransactionCategory
  )
    ? (parsed.category as TransactionCategory)
    : 'Uncategorized';

  const detectedLanguage: SupportedLanguage = VALID_LANGUAGES.includes(
    parsed.detectedLanguage as SupportedLanguage
  )
    ? (parsed.detectedLanguage as SupportedLanguage)
    : req.preferredLanguage || 'en-ZA';

  const rawExtraction: RawMultimodalExtraction = {
    date:
      parsed.date && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
        ? parsed.date
        : refDate,
    counterparty: (parsed.counterparty || 'Unidentified Counterparty').trim(),
    direction,
    category,
    vatApplicable: typeof parsed.vatApplicable === 'boolean' ? parsed.vatApplicable : true,
    vatInclusive: typeof parsed.vatInclusive === 'boolean' ? parsed.vatInclusive : true,
    lineItems: Array.isArray(parsed.lineItems)
      ? parsed.lineItems.map((li) => ({
          description: String(li.description || 'Item'),
          quantity: Number(li.quantity ?? 1),
          unitPriceZar: Number(li.unitPriceZar ?? 0),
          vatApplicable:
            typeof li.vatApplicable === 'boolean'
              ? li.vatApplicable
              : typeof parsed.vatApplicable === 'boolean'
                ? parsed.vatApplicable
                : true,
        }))
      : [],
    detectedLanguage,
    confidenceScore:
      typeof parsed.confidenceScore === 'number'
        ? Math.max(0, Math.min(1, parsed.confidenceScore))
        : 0.75,
    rawTranscriptOrOcr: parsed.rawTranscriptOrOcr || req.textPrompt || 'Multimodal extraction',
  };

  // Strict LLM Math Isolation: Deterministic financial engine computes all totals, cents, VAT, and HITL gate
  const transaction = buildDeterministicTransaction({
    id: `tx-gem-${Date.now()}`,
    tenantId: req.tenantId || 'tenant-soweto-spaza-01',
    source: req.source,
    createdByUid: req.actorUid || 'uid-mama-nandi',
    createdAtIso: new Date().toISOString(),
    extraction: rawExtraction,
  });

  return {
    transaction,
    rawExtraction,
  };
}
