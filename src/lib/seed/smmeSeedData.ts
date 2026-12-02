import {
  buildDeterministicTransaction,
  LedgerTransaction,
  RawMultimodalExtraction,
} from '../finance/engine';

export interface AuditLogEntry {
  id: string;
  tenantId: string;
  actorUid: string;
  actorRole: 'owner' | 'staff';
  actionType:
    | 'POPIA_CONSENT_GRANTED'
    | 'TRANSACTION_INGESTED'
    | 'HITL_TRANSACTION_APPROVED'
    | 'HITL_TRANSACTION_REJECTED'
    | 'TIER_CLAIMS_UPDATED'
    | 'NIGHTLY_BACKUP_VERIFIED'
    | 'MANAGEMENT_ACCOUNTS_EXPORTED';
  summary: string;
  metadata: Record<string, string | number | boolean>;
  createdAtIso: string;
  immutableHash: string;
}

export interface TenantProfile {
  tenantId: string;
  businessName: string;
  registrationNumber: string;
  vatNumber: string;
  location: string;
  sector: string;
  ownerName: string;
  tier: 'basic' | 'pro';
  role: 'owner' | 'staff';
  popiaConsentTimestamp: string;
}

export const DEFAULT_TENANT_PROFILE: TenantProfile = {
  tenantId: 'tenant-soweto-spaza-01',
  businessName: "Mama Nandi's Spaza & Kota Kitchen",
  registrationNumber: '2023/849201/07',
  vatNumber: '4590283716',
  location: 'Vilakazi Precinct, Orlando West, Soweto, Gauteng',
  sector: 'Township Retail, Fast Food & Catering SMME',
  ownerName: 'Nandi Dlamini',
  tier: 'pro',
  role: 'owner',
  popiaConsentTimestamp: '2026-11-01T07:30:00Z',
};

const SEED_EXTRACTIONS: Array<{
  id: string;
  source: 'voice_note' | 'till_slip' | 'whatsapp_webhook' | 'manual_entry';
  createdAtIso: string;
  extraction: RawMultimodalExtraction;
}> = [
  {
    id: 'tx-seed-01',
    source: 'voice_note',
    createdAtIso: '2026-11-28T16:40:00Z',
    extraction: {
      date: '2026-11-28',
      counterparty: 'Orlando West Walk-in Customers',
      direction: 'money_in',
      category: 'Daily Sales',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Full House Kota Combos (Russian, Cheese, Polony, Chips)', quantity: 64, unitPriceZar: 65.0 },
        { description: '2L Kingsley & Cooldrink Assorted', quantity: 28, unitPriceZar: 24.0 },
      ],
      detectedLanguage: 'zu-ZA',
      confidenceScore: 0.96,
      rawTranscriptOrOcr:
        'Voice Note (isiZulu): "Namhlanje sithengise ama-Full House Kota angu-64 ngo-R65 eyodwa, kanye neziphuzo ezingu-28 ngo-R24."',
    },
  },
  {
    id: 'tx-seed-02',
    source: 'whatsapp_webhook',
    createdAtIso: '2026-11-27T14:20:00Z',
    extraction: {
      date: '2026-11-27',
      counterparty: 'Grace Bible Church Youth Choir Catering',
      direction: 'money_in',
      category: 'Catering & Bulk Orders',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Weekend Choir Platter & Chakalaka Trays', quantity: 12, unitPriceZar: 480.0 },
      ],
      detectedLanguage: 'tn-ZA',
      confidenceScore: 0.94,
      rawTranscriptOrOcr:
        'WhatsApp EFT Proof + Voice: "Re amogetse R 5,760 ya catering ya kopano ya kereke."',
    },
  },
  {
    id: 'tx-seed-03',
    source: 'till_slip',
    createdAtIso: '2026-11-26T09:15:00Z',
    extraction: {
      date: '2026-11-26',
      counterparty: 'Makro Crown Mines Wholesale',
      direction: 'money_out',
      category: 'Stock & Inventory',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Sunfoil Pure Sunflower Oil 20L Bucket', quantity: 2, unitPriceZar: 685.0, vatApplicable: true },
        { description: 'Eskort Russian Sausages 5kg Bulk Catering Pack', quantity: 4, unitPriceZar: 445.0, vatApplicable: true },
        { description: 'McCain Frozen Straight Cut Chips 10kg', quantity: 3, unitPriceZar: 310.0, vatApplicable: true },
      ],
      detectedLanguage: 'en-ZA',
      confidenceScore: 0.95,
      rawTranscriptOrOcr:
        'MAKRO CROWN MINES TAX INVOICE #MK-88412 | VAT NO 4120105589 | 2x SUNFOIL 20L @ 685.00 | 4x ESKORT 5KG @ 445.00 | 3x MCCAIN 10KG @ 310.00',
    },
  },
  {
    id: 'tx-seed-04',
    source: 'till_slip',
    createdAtIso: '2026-11-25T11:05:00Z',
    extraction: {
      date: '2026-11-25',
      counterparty: 'Boxer Superstores Dobsonville',
      direction: 'money_out',
      category: 'Stock & Inventory',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        // Basic foodstuffs zero-rated in SA (Brown bread & Maize meal)
        { description: 'Albany Superior Brown Bread Loaves (Zero-Rated VAT)', quantity: 45, unitPriceZar: 16.5, vatApplicable: false },
        { description: 'Ace Super Maize Meal 12.5kg (Zero-Rated VAT)', quantity: 6, unitPriceZar: 135.0, vatApplicable: false },
        { description: 'Parmalat Cheddar Cheese Slices 1.8kg (15% Standard VAT)', quantity: 3, unitPriceZar: 245.0, vatApplicable: true },
      ],
      detectedLanguage: 'st-ZA',
      confidenceScore: 0.92,
      rawTranscriptOrOcr:
        'BOXER SUPERSTORES DOBSONVILLE | ZERO-RATED ITEMS: 45x ALBANY BROWN, 6x ACE MAIZE 12.5KG | STD VAT 15%: 3x PARMALAT 1.8KG',
    },
  },
  {
    id: 'tx-seed-05',
    source: 'voice_note',
    createdAtIso: '2026-11-24T17:50:00Z',
    extraction: {
      date: '2026-11-24',
      counterparty: 'Soweto High School Staff Lunch Order',
      direction: 'money_in',
      category: 'Daily Sales',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Magwinya, Mince & Cheese Lunch Packs', quantity: 85, unitPriceZar: 45.0 },
      ],
      detectedLanguage: 'xh-ZA',
      confidenceScore: 0.93,
      rawTranscriptOrOcr:
        'Voice Note (isiXhosa): "Abatitshala baseSoweto High bathenge iipakethi zamagwinya ezili-85 ngo-R45."',
    },
  },
  {
    id: 'tx-seed-06',
    source: 'till_slip',
    createdAtIso: '2026-11-23T08:30:00Z',
    extraction: {
      date: '2026-11-23',
      counterparty: 'City Power / Eskom Prepaid Vending',
      direction: 'money_out',
      category: 'Electricity & Water',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Commercial Prepaid Electricity Token (Deep Fryers & Fridges)', quantity: 1, unitPriceZar: 950.0 },
      ],
      detectedLanguage: 'af-ZA',
      confidenceScore: 0.97,
      rawTranscriptOrOcr:
        'PREPAID ELECTRICITY VOUCHER | METER 04198273651 | KWH 312.5 | INCL 15% VAT R 950.00',
    },
  },
  {
    id: 'tx-seed-07',
    source: 'till_slip',
    createdAtIso: '2026-11-22T15:10:00Z',
    extraction: {
      date: '2026-11-22',
      counterparty: 'West Pack Lifestyle Nasrec',
      direction: 'money_out',
      category: 'Packaging & Cleaning',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Biodegradable Clamshell Kota Boxes (Pack of 500)', quantity: 2, unitPriceZar: 380.0 },
        { description: 'SABS Food-Grade Sanitizer & Degreaser 5L', quantity: 2, unitPriceZar: 145.0 },
      ],
      detectedLanguage: 'en-ZA',
      confidenceScore: 0.91,
      rawTranscriptOrOcr:
        'WEST PACK LIFESTYLE | 2x FOAM/CLAMSHELL 500PK @ 380.00 | 2x FOOD SANITIZER 5L @ 145.00',
    },
  },
  // Intentional Duplicate Outflow + Uncategorized Outflow so Pro Anomaly Detection demonstrates real value on load
  {
    id: 'tx-seed-08',
    source: 'till_slip',
    createdAtIso: '2026-11-23T08:34:00Z',
    extraction: {
      date: '2026-11-23',
      counterparty: 'City Power / Eskom Prepaid Vending',
      direction: 'money_out',
      category: 'Electricity & Water',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Commercial Prepaid Electricity Token (Duplicate scan via WhatsApp)', quantity: 1, unitPriceZar: 950.0 },
      ],
      detectedLanguage: 'en-ZA',
      confidenceScore: 0.89,
      rawTranscriptOrOcr:
        'PREPAID ELECTRICITY VOUCHER | METER 04198273651 | INCL 15% VAT R 950.00 (Forwarded twice on WhatsApp)',
    },
  },
  {
    id: 'tx-seed-09',
    source: 'till_slip',
    createdAtIso: '2026-11-21T13:15:00Z',
    extraction: {
      date: '2026-11-21',
      counterparty: 'Builders Trade Depot Klipspruit',
      direction: 'money_out',
      category: 'Uncategorized',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Heavy Duty Gas Burner Regulator & Hose Replacement', quantity: 1, unitPriceZar: 780.0 },
      ],
      detectedLanguage: 'en-ZA',
      confidenceScore: 0.88,
      rawTranscriptOrOcr:
        'BUILDERS TRADE DEPOT | LPG REGULATOR & COMMERCIAL HOSE KIT R 780.00',
    },
  },
  // HITL Queue Items (confidenceScore < 0.85 -> routed automatically to "Needs Your Quick Check")
  {
    id: 'tx-hitl-01',
    source: 'till_slip',
    createdAtIso: '2026-11-28T17:10:00Z',
    extraction: {
      date: '2026-11-28',
      counterparty: 'Jabulani Cash & Carry Wholesalers',
      direction: 'money_out',
      category: 'Stock & Inventory',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: '6x 2kg Spekko Parboiled Rice & Atchar Bucket (Crumpled thermal slip)', quantity: 1, unitPriceZar: 840.0 },
      ],
      detectedLanguage: 'zu-ZA',
      confidenceScore: 0.76, // < 0.85 threshold -> Needs Your Quick Check
      rawTranscriptOrOcr:
        'Thermal Till Slip OCR (76% clarity — oil smudge on bottom corner): JABULANI CASH & CARRY ... SPEKKO 6X2KG + ATCHAR 5KG ... TOTAL R 840.00',
    },
  },
  {
    id: 'tx-hitl-02',
    source: 'whatsapp_webhook',
    createdAtIso: '2026-11-28T18:02:00Z',
    extraction: {
      date: '2026-11-28',
      counterparty: 'Bara Taxi Rank Delivery Runner',
      direction: 'money_out',
      category: 'Transport & Fuel',
      vatApplicable: false,
      vatInclusive: true,
      lineItems: [
        { description: 'Local Bakkie & Taxi Stock Delivery Trip from Crown Mines', quantity: 1, unitPriceZar: 320.0, vatApplicable: false },
      ],
      detectedLanguage: 'st-ZA',
      confidenceScore: 0.79, // < 0.85 threshold -> Needs Your Quick Check
      rawTranscriptOrOcr:
        'WhatsApp Voice Note (Sesotho, background taxi noise 79% confidence): "Ke lefile R320 ya koloi e tlisitseng setoko ho tswa Crown Mines."',
    },
  },
];

export const INITIAL_SEED_TRANSACTIONS: LedgerTransaction[] = SEED_EXTRACTIONS.map((item) =>
  buildDeterministicTransaction({
    id: item.id,
    tenantId: DEFAULT_TENANT_PROFILE.tenantId,
    source: item.source,
    createdByUid: 'uid-mama-nandi',
    createdAtIso: item.createdAtIso,
    extraction: item.extraction,
    // Keep tx-seed-09 posted so anomaly detection highlights uncategorized posted outflow, while tx-hitl-01 & 02 stay in HITL queue
    forcePosted: item.id === 'tx-seed-09',
  })
);

export const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'aud-001',
    tenantId: DEFAULT_TENANT_PROFILE.tenantId,
    actorUid: 'uid-mama-nandi',
    actorRole: 'owner',
    actionType: 'POPIA_CONSENT_GRANTED',
    summary: 'Explicit POPIA Section 11 financial data processing & WhatsApp ingestion consent recorded.',
    metadata: {
      popiaVersion: '2026.2-ZA',
      dataResidency: 'africa-south1 (Johannesburg)',
      retentionYears: 5,
    },
    createdAtIso: '2026-11-01T07:30:00Z',
    immutableHash: 'sha256:9f84b2e1c7d04e55a118c39b0e4471a2',
  },
  {
    id: 'aud-002',
    tenantId: DEFAULT_TENANT_PROFILE.tenantId,
    actorUid: 'system-cron-backup',
    actorRole: 'owner',
    actionType: 'NIGHTLY_BACKUP_VERIFIED',
    summary: 'Automated nightly encrypted Firestore export completed to geo-redundant Cloud Storage.',
    metadata: {
      bucket: 'gs://ispani-bizhub-kasibooks-nightly-backups/2026-11-28',
      encryption: 'AES-256-GCM / CMEK',
      recordsExported: 11,
    },
    createdAtIso: '2026-11-28T02:00:00Z',
    immutableHash: 'sha256:4a12e8b0d399c712f604e881a5590c3f',
  },
  {
    id: 'aud-003',
    tenantId: DEFAULT_TENANT_PROFILE.tenantId,
    actorUid: 'uid-mama-nandi',
    actorRole: 'owner',
    actionType: 'TRANSACTION_INGESTED',
    summary: 'Ingested isiZulu voice note (R 4,832.00 Daily Sales) via Gemini schema pipeline (confidence 96%).',
    metadata: {
      transactionId: 'tx-seed-01',
      confidenceScore: 0.96,
      hitlBypassed: true,
    },
    createdAtIso: '2026-11-28T16:40:05Z',
    immutableHash: 'sha256:7c31d9a4e502b814c992f103d4487e1b',
  },
];
