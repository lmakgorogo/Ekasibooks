/**
 * KasiBooks Deterministic Financial Engine
 * ----------------------------------------------------------------------------
 * STRICT ARCHITECTURAL INVARIANT:
 * Zero LLM Arithmetic. Gemini only extracts raw input fields (date, counterparty,
 * raw unit prices, quantities, VAT flags, category, language, confidenceScore).
 * All totals, banker's rounding (round half to even in ZAR cents), 15% South African
 * VAT splits, gross/operating margins, anomaly checks, and funding readiness scores
 * are computed deterministically in this pure TypeScript module.
 */

export type SupportedLanguage = 'en-ZA' | 'zu-ZA' | 'xh-ZA' | 'st-ZA' | 'tn-ZA' | 'af-ZA';

export type TransactionDirection = 'money_in' | 'money_out';

export type TransactionCategory =
  | 'Stock & Inventory'
  | 'Daily Sales'
  | 'Catering & Bulk Orders'
  | 'Electricity & Water'
  | 'Transport & Fuel'
  | 'Airtime & Data'
  | 'Rent & Stall Fees'
  | 'Packaging & Cleaning'
  | 'Staff Wages'
  | 'Uncategorized';

export type TransactionSource = 'voice_note' | 'till_slip' | 'whatsapp_webhook' | 'manual_entry';

export type TransactionStatus = 'posted' | 'needs_review' | 'rejected';

export interface RawExtractedLineItem {
  description: string;
  quantity: number;
  unitPriceZar: number;
  vatApplicable?: boolean;
}

export interface ComputedLineItem {
  description: string;
  quantity: number;
  unitPriceCents: number;
  unitPriceZar: number;
  subtotalCents: number;
  subtotalZar: number;
  vatApplicable: boolean;
}

export interface RawMultimodalExtraction {
  date: string; // ISO YYYY-MM-DD
  counterparty: string;
  direction: TransactionDirection;
  category: TransactionCategory;
  vatApplicable: boolean;
  vatInclusive: boolean;
  lineItems: RawExtractedLineItem[];
  detectedLanguage: SupportedLanguage;
  confidenceScore: number; // 0.0 to 1.0
  rawTranscriptOrOcr?: string;
}

export interface VatReconciliationSplit {
  totalInclVatCents: number;
  totalExclVatCents: number;
  vatAmountCents: number;
  totalInclVatZar: number;
  totalExclVatZar: number;
  vatAmountZar: number;
  effectiveRatePct: number;
}

export interface LedgerTransaction {
  id: string;
  tenantId: string;
  date: string; // YYYY-MM-DD
  counterparty: string;
  direction: TransactionDirection;
  category: TransactionCategory;
  source: TransactionSource;
  status: TransactionStatus;
  detectedLanguage: SupportedLanguage;
  confidenceScore: number;
  hitlReasons: string[];
  vatApplicable: boolean;
  vatInclusive: boolean;
  lineItems: ComputedLineItem[];
  totalInclVatCents: number;
  totalExclVatCents: number;
  vatAmountCents: number;
  totalInclVatZar: number;
  totalExclVatZar: number;
  vatAmountZar: number;
  rawTranscriptOrOcr?: string;
  createdByUid: string;
  verifiedByUid?: string;
  createdAtIso: string;
  verifiedAtIso?: string;
}

export interface FinancialSummary {
  moneyInInclVatCents: number;
  moneyInExclVatCents: number;
  moneyOutInclVatCents: number;
  moneyOutExclVatCents: number;
  whatYouKeepCents: number; // Net Cash Flow (Money In - Money Out)
  cogsExclVatCents: number;
  operatingExpensesExclVatCents: number;
  grossProfitCents: number;
  operatingProfitCents: number;
  outputVatCents: number;
  inputVatCents: number;
  netVatPayableCents: number;
  grossMarginPct: number;
  operatingMarginPct: number;
  postedCount: number;
  pendingHitlCount: number;
  pendingHitlCents: number;
  moneyInInclVatZar: number;
  moneyOutInclVatZar: number;
  whatYouKeepZar: number;
  grossProfitZar: number;
  operatingProfitZar: number;
  outputVatZar: number;
  inputVatZar: number;
  netVatPayableZar: number;
}

export interface ExpenseAnomaly {
  id: string;
  transactionId: string;
  type: 'duplicate_receipt' | 'spend_spike' | 'uncategorized_outflow';
  severity: 'high' | 'medium';
  title: string;
  description: string;
  amountZar: number;
  counterparty: string;
  date: string;
}

export interface FundingReadinessScore {
  overallScore: number; // 0 to 100
  ratingBand: 'Institutional Ready' | 'Growth Ready' | 'Building Track Record' | 'Needs Attention';
  bookkeepingConsistencyScore: number; // 0 to 100 (weight 35%)
  cashFlowStabilityScore: number; // 0 to 100 (weight 35%)
  documentationCompletenessScore: number; // 0 to 100 (weight 30%)
  qualifiesForMicroGrant: boolean;
  qualifiesForWorkingCapitalLoan: boolean;
  recommendations: string[];
}

export const SA_STANDARD_VAT_RATE = 0.15;
export const HITL_CONFIDENCE_THRESHOLD = 0.85;

/**
 * Banker's Rounding (Round Half to Even) to the nearest integer.
 * Eliminates upward bias across high-volume ZAR cent calculations.
 */
export function bankersRoundToInt(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error('Cannot apply banker rounding to non-finite number');
  }
  const sign = value < 0 ? -1 : 1;
  const absVal = Math.abs(value);
  const floorVal = Math.floor(absVal);
  const diff = absVal - floorVal;
  const EPSILON = 1e-9;

  if (Math.abs(diff - 0.5) <= EPSILON) {
    // Exactly halfway: round to nearest even integer
    return sign * (floorVal % 2 === 0 ? floorVal : floorVal + 1);
  }
  return sign * Math.round(absVal);
}

/**
 * Convert a ZAR decimal amount into integer ZAR cents using banker's rounding.
 */
export function zarToCents(zar: number): number {
  if (!Number.isFinite(zar)) {
    throw new Error('Invalid ZAR amount');
  }
  return bankersRoundToInt(zar * 100);
}

/**
 * Convert integer ZAR cents back into a 2-decimal ZAR number.
 */
export function centsToZar(cents: number): number {
  if (!Number.isFinite(cents)) {
    throw new Error('Invalid cents amount');
  }
  const roundedCents = bankersRoundToInt(cents);
  return Number((roundedCents / 100).toFixed(2));
}

/**
 * Format ZAR cents as an institutional South African Rand display string (e.g., "R 1,450.00").
 */
export function formatZarFromCents(cents: number): string {
  const isNeg = cents < 0;
  const absZar = Math.abs(centsToZar(cents));
  const formatted = absZar.toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return isNeg ? `-R ${formatted}` : `R ${formatted}`;
}

/**
 * Deterministic line-item summation in integer ZAR cents.
 */
export function sumLineItems(rawItems: RawExtractedLineItem[], defaultVatApplicable = true): {
  computedItems: ComputedLineItem[];
  totalCents: number;
  totalZar: number;
} {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { computedItems: [], totalCents: 0, totalZar: 0 };
  }

  let totalCents = 0;
  const computedItems: ComputedLineItem[] = rawItems.map((item) => {
    const qty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 0;
    const rawUnitZar = Number.isFinite(item.unitPriceZar) && item.unitPriceZar >= 0 ? item.unitPriceZar : 0;
    const unitPriceCents = zarToCents(rawUnitZar);
    const subtotalCents = bankersRoundToInt(qty * unitPriceCents);
    totalCents += subtotalCents;

    return {
      description: (item.description || 'Unspecified Item').trim(),
      quantity: qty,
      unitPriceCents,
      unitPriceZar: centsToZar(unitPriceCents),
      subtotalCents,
      subtotalZar: centsToZar(subtotalCents),
      vatApplicable: item.vatApplicable ?? defaultVatApplicable,
    };
  });

  return {
    computedItems,
    totalCents,
    totalZar: centsToZar(totalCents),
  };
}

/**
 * Deterministic South African 15% VAT reconciliation.
 * Guarantees exact cent conservation: totalExclVatCents + vatAmountCents === totalInclVatCents.
 */
export function calculateSouthAfricanVat(
  amountCents: number,
  vatApplicable: boolean,
  vatInclusive: boolean
): VatReconciliationSplit {
  if (!Number.isFinite(amountCents) || amountCents <= 0) {
    return {
      totalInclVatCents: 0,
      totalExclVatCents: 0,
      vatAmountCents: 0,
      totalInclVatZar: 0,
      totalExclVatZar: 0,
      vatAmountZar: 0,
      effectiveRatePct: 0,
    };
  }

  const cleanCents = bankersRoundToInt(amountCents);

  if (!vatApplicable) {
    return {
      totalInclVatCents: cleanCents,
      totalExclVatCents: cleanCents,
      vatAmountCents: 0,
      totalInclVatZar: centsToZar(cleanCents),
      totalExclVatZar: centsToZar(cleanCents),
      vatAmountZar: 0,
      effectiveRatePct: 0,
    };
  }

  if (vatInclusive) {
    // SA 15% VAT fraction from inclusive total = 15 / 115
    const vatAmountCents = bankersRoundToInt((cleanCents * 15) / 115);
    const totalExclVatCents = cleanCents - vatAmountCents;
    return {
      totalInclVatCents: cleanCents,
      totalExclVatCents,
      vatAmountCents,
      totalInclVatZar: centsToZar(cleanCents),
      totalExclVatZar: centsToZar(totalExclVatCents),
      vatAmountZar: centsToZar(vatAmountCents),
      effectiveRatePct: 15,
    };
  } else {
    // Amount provided is exclusive of 15% VAT
    const vatAmountCents = bankersRoundToInt(cleanCents * SA_STANDARD_VAT_RATE);
    const totalInclVatCents = cleanCents + vatAmountCents;
    return {
      totalInclVatCents,
      totalExclVatCents: cleanCents,
      vatAmountCents,
      totalInclVatZar: centsToZar(totalInclVatCents),
      totalExclVatZar: centsToZar(cleanCents),
      vatAmountZar: centsToZar(vatAmountCents),
      effectiveRatePct: 15,
    };
  }
}

/**
 * Evaluates the Human-in-the-Loop (HITL) verification gate.
 * Any transaction with confidenceScore < 0.85 or missing critical fields is routed
 * to the "Needs Your Quick Check" queue before posting to the general ledger.
 */
export function evaluateHitlGate(extraction: RawMultimodalExtraction): {
  requiresHitl: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];

  if (
    !Number.isFinite(extraction.confidenceScore) ||
    extraction.confidenceScore < HITL_CONFIDENCE_THRESHOLD
  ) {
    const pct = Number.isFinite(extraction.confidenceScore)
      ? Math.round(extraction.confidenceScore * 100)
      : 0;
    reasons.push(`AI confidence (${pct}%) is below the 85% auto-post safety threshold`);
  }

  if (!extraction.counterparty || extraction.counterparty.trim().length < 2) {
    reasons.push('Missing shop, supplier, or customer name');
  }

  if (!extraction.date || !/^\d{4}-\d{2}-\d{2}$/.test(extraction.date)) {
    reasons.push('Missing or unclear transaction date');
  }

  const { totalCents } = sumLineItems(extraction.lineItems, extraction.vatApplicable);
  if (extraction.lineItems.length === 0 || totalCents <= 0) {
    reasons.push('Zero or missing rand amount on line items');
  }

  if (extraction.category === 'Uncategorized') {
    reasons.push('Category needs owner confirmation');
  }

  return {
    requiresHitl: reasons.length > 0,
    reasons,
  };
}

/**
 * Builds a complete, deterministically calculated LedgerTransaction from raw extracted fields.
 */
export function buildDeterministicTransaction(params: {
  id: string;
  tenantId: string;
  source: TransactionSource;
  createdByUid: string;
  createdAtIso: string;
  extraction: RawMultimodalExtraction;
  forcePosted?: boolean;
}): LedgerTransaction {
  const { id, tenantId, source, createdByUid, createdAtIso, extraction, forcePosted } = params;
  const { computedItems } = sumLineItems(extraction.lineItems, extraction.vatApplicable);

  // Sum VAT per line item so mixed zero-rated + standard-rated till slips reconcile accurately
  let totalInclVatCents = 0;
  let totalExclVatCents = 0;
  let vatAmountCents = 0;

  for (const item of computedItems) {
    const itemSplit = calculateSouthAfricanVat(
      item.subtotalCents,
      extraction.vatApplicable && item.vatApplicable,
      extraction.vatInclusive
    );
    totalInclVatCents += itemSplit.totalInclVatCents;
    totalExclVatCents += itemSplit.totalExclVatCents;
    vatAmountCents += itemSplit.vatAmountCents;
  }

  const hitl = evaluateHitlGate(extraction);
  const status: TransactionStatus = forcePosted
    ? 'posted'
    : hitl.requiresHitl
      ? 'needs_review'
      : 'posted';

  return {
    id,
    tenantId,
    date: extraction.date && /^\d{4}-\d{2}-\d{2}$/.test(extraction.date)
      ? extraction.date
      : createdAtIso.slice(0, 10),
    counterparty: (extraction.counterparty || 'Unknown Counterparty').trim(),
    direction: extraction.direction,
    category: extraction.category,
    source,
    status,
    detectedLanguage: extraction.detectedLanguage || 'en-ZA',
    confidenceScore: Number.isFinite(extraction.confidenceScore)
      ? Math.max(0, Math.min(1, extraction.confidenceScore))
      : 0,
    hitlReasons: hitl.reasons,
    vatApplicable: extraction.vatApplicable,
    vatInclusive: extraction.vatInclusive,
    lineItems: computedItems,
    totalInclVatCents,
    totalExclVatCents,
    vatAmountCents,
    totalInclVatZar: centsToZar(totalInclVatCents),
    totalExclVatZar: centsToZar(totalExclVatCents),
    vatAmountZar: centsToZar(vatAmountCents),
    rawTranscriptOrOcr: extraction.rawTranscriptOrOcr,
    createdByUid,
    verifiedByUid: status === 'posted' ? createdByUid : undefined,
    createdAtIso,
    verifiedAtIso: status === 'posted' ? createdAtIso : undefined,
  };
}

/**
 * Calculates full financial health metrics, VAT schedule, and profit margins
 * strictly from verified (`status === 'posted'`) ledger transactions.
 */
export function calculateFinancialSummary(transactions: LedgerTransaction[]): FinancialSummary {
  let moneyInInclVatCents = 0;
  let moneyInExclVatCents = 0;
  let moneyOutInclVatCents = 0;
  let moneyOutExclVatCents = 0;
  let cogsExclVatCents = 0;
  let operatingExpensesExclVatCents = 0;
  let outputVatCents = 0;
  let inputVatCents = 0;
  let postedCount = 0;
  let pendingHitlCount = 0;
  let pendingHitlCents = 0;

  for (const tx of transactions) {
    if (tx.status === 'needs_review') {
      pendingHitlCount += 1;
      pendingHitlCents += tx.totalInclVatCents;
      continue;
    }
    if (tx.status !== 'posted') {
      continue;
    }

    postedCount += 1;

    if (tx.direction === 'money_in') {
      moneyInInclVatCents += tx.totalInclVatCents;
      moneyInExclVatCents += tx.totalExclVatCents;
      outputVatCents += tx.vatAmountCents;
    } else {
      moneyOutInclVatCents += tx.totalInclVatCents;
      moneyOutExclVatCents += tx.totalExclVatCents;
      inputVatCents += tx.vatAmountCents;

      if (tx.category === 'Stock & Inventory') {
        cogsExclVatCents += tx.totalExclVatCents;
      } else {
        operatingExpensesExclVatCents += tx.totalExclVatCents;
      }
    }
  }

  const whatYouKeepCents = moneyInInclVatCents - moneyOutInclVatCents;
  const grossProfitCents = moneyInExclVatCents - cogsExclVatCents;
  const operatingProfitCents = grossProfitCents - operatingExpensesExclVatCents;
  const netVatPayableCents = outputVatCents - inputVatCents;

  const grossMarginPct =
    moneyInExclVatCents > 0
      ? bankersRoundToInt((grossProfitCents / moneyInExclVatCents) * 10000) / 100
      : 0;

  const operatingMarginPct =
    moneyInExclVatCents > 0
      ? bankersRoundToInt((operatingProfitCents / moneyInExclVatCents) * 10000) / 100
      : 0;

  return {
    moneyInInclVatCents,
    moneyInExclVatCents,
    moneyOutInclVatCents,
    moneyOutExclVatCents,
    whatYouKeepCents,
    cogsExclVatCents,
    operatingExpensesExclVatCents,
    grossProfitCents,
    operatingProfitCents,
    outputVatCents,
    inputVatCents,
    netVatPayableCents,
    grossMarginPct,
    operatingMarginPct,
    postedCount,
    pendingHitlCount,
    pendingHitlCents,
    moneyInInclVatZar: centsToZar(moneyInInclVatCents),
    moneyOutInclVatZar: centsToZar(moneyOutInclVatCents),
    whatYouKeepZar: centsToZar(whatYouKeepCents),
    grossProfitZar: centsToZar(grossProfitCents),
    operatingProfitZar: centsToZar(operatingProfitCents),
    outputVatZar: centsToZar(outputVatCents),
    inputVatZar: centsToZar(inputVatCents),
    netVatPayableZar: centsToZar(netVatPayableCents),
  };
}

/**
 * Pro Tier: Automated Expense Anomaly Detection
 * Uses deterministic checks to flag duplicate receipts, unusual spend spikes,
 * and uncategorized outflows.
 */
export function detectExpenseAnomalies(transactions: LedgerTransaction[]): ExpenseAnomaly[] {
  const anomalies: ExpenseAnomaly[] = [];
  const outflows = transactions.filter(
    (t) => t.direction === 'money_out' && t.status !== 'rejected'
  );

  // 1. Duplicate receipt detection (same counterparty + same amount + same date)
  const seenKeys = new Map<string, LedgerTransaction>();
  for (const tx of outflows) {
    const key = `${tx.counterparty.toLowerCase()}|${tx.totalInclVatCents}|${tx.date}`;
    const existing = seenKeys.get(key);
    if (existing) {
      anomalies.push({
        id: `anom-dup-${tx.id}`,
        transactionId: tx.id,
        type: 'duplicate_receipt',
        severity: 'high',
        title: 'Possible Duplicate Till Slip',
        description: `Two identical payments of ${formatZarFromCents(tx.totalInclVatCents)} to ${tx.counterparty} on ${tx.date}.`,
        amountZar: tx.totalInclVatZar,
        counterparty: tx.counterparty,
        date: tx.date,
      });
    } else {
      seenKeys.set(key, tx);
    }
  }

  // 2. Category average calculation for spend spike detection
  const categoryStats = new Map<TransactionCategory, { sumCents: number; count: number }>();
  for (const tx of outflows) {
    const cur = categoryStats.get(tx.category) ?? { sumCents: 0, count: 0 };
    cur.sumCents += tx.totalInclVatCents;
    cur.count += 1;
    categoryStats.set(tx.category, cur);
  }

  for (const tx of outflows) {
    // 3. Uncategorized outflow check
    if (tx.category === 'Uncategorized') {
      anomalies.push({
        id: `anom-uncat-${tx.id}`,
        transactionId: tx.id,
        type: 'uncategorized_outflow',
        severity: tx.totalInclVatCents >= 50000 ? 'high' : 'medium',
        title: 'Uncategorized Cash Outflow',
        description: `${formatZarFromCents(tx.totalInclVatCents)} paid to ${tx.counterparty} needs a SARS expense category for VAT deduction.`,
        amountZar: tx.totalInclVatZar,
        counterparty: tx.counterparty,
        date: tx.date,
      });
    }

    // 4. Unusual spend spike (> 1.85x category average when category has >= 2 entries and amount >= R 1,500)
    const stats = categoryStats.get(tx.category);
    if (stats && stats.count >= 2 && tx.totalInclVatCents >= 150000) {
      const avgCents = stats.sumCents / stats.count;
      if (tx.totalInclVatCents > avgCents * 1.85) {
        anomalies.push({
          id: `anom-spike-${tx.id}`,
          transactionId: tx.id,
          type: 'spend_spike',
          severity: 'medium',
          title: `Unusual ${tx.category} Spend Spike`,
          description: `${formatZarFromCents(tx.totalInclVatCents)} at ${tx.counterparty} is ${Math.round((tx.totalInclVatCents / avgCents) * 100 - 100)}% higher than your normal ${tx.category} average (${formatZarFromCents(avgCents)}).`,
          amountZar: tx.totalInclVatZar,
          counterparty: tx.counterparty,
          date: tx.date,
        });
      }
    }
  }

  return anomalies;
}

/**
 * Pro Tier: Institutional Credit & Funding Readiness Score
 * Evaluates SMME readiness for SEFA / commercial bank / township grant due diligence.
 */
export function calculateFundingReadiness(
  transactions: LedgerTransaction[]
): FundingReadinessScore {
  const active = transactions.filter((t) => t.status !== 'rejected');
  if (active.length === 0) {
    return {
      overallScore: 0,
      ratingBand: 'Needs Attention',
      bookkeepingConsistencyScore: 0,
      cashFlowStabilityScore: 0,
      documentationCompletenessScore: 0,
      qualifiesForMicroGrant: false,
      qualifiesForWorkingCapitalLoan: false,
      recommendations: ['Record your first Money In and Money Out transactions to generate your score.'],
    };
  }

  const summary = calculateFinancialSummary(active);

  // 1. Bookkeeping Consistency (35%): ratio of posted vs pending HITL + distinct dates logged
  const distinctDays = new Set(active.map((t) => t.date)).size;
  const verifiedRatio = summary.postedCount / active.length;
  const dayScore = Math.min(100, distinctDays * 14);
  const bookkeepingConsistencyScore = bankersRoundToInt(verifiedRatio * 65 + dayScore * 0.35);

  // 2. Cash-Flow Stability (35%): positive net cash flow + operating margin health
  let cashFlowStabilityScore = 40;
  if (summary.whatYouKeepCents > 0) {
    cashFlowStabilityScore += 30;
  }
  if (summary.operatingMarginPct >= 20) {
    cashFlowStabilityScore += 30;
  } else if (summary.operatingMarginPct > 0) {
    cashFlowStabilityScore += bankersRoundToInt(summary.operatingMarginPct * 1.5);
  }
  cashFlowStabilityScore = Math.max(0, Math.min(100, cashFlowStabilityScore));

  // 3. Documentation Completeness (30%): digital evidence (voice/slip/whatsapp) + categorized ratio
  const categorizedCount = active.filter((t) => t.category !== 'Uncategorized').length;
  const evidencedCount = active.filter(
    (t) =>
      t.source === 'till_slip' ||
      t.source === 'voice_note' ||
      t.source === 'whatsapp_webhook' ||
      Boolean(t.rawTranscriptOrOcr)
  ).length;

  const documentationCompletenessScore = bankersRoundToInt(
    (categorizedCount / active.length) * 55 + (evidencedCount / active.length) * 45
  );

  const overallScore = bankersRoundToInt(
    bookkeepingConsistencyScore * 0.35 +
      cashFlowStabilityScore * 0.35 +
      documentationCompletenessScore * 0.3
  );

  let ratingBand: FundingReadinessScore['ratingBand'] = 'Needs Attention';
  if (overallScore >= 80) {
    ratingBand = 'Institutional Ready';
  } else if (overallScore >= 65) {
    ratingBand = 'Growth Ready';
  } else if (overallScore >= 45) {
    ratingBand = 'Building Track Record';
  }

  const recommendations: string[] = [];
  if (summary.pendingHitlCount > 0) {
    recommendations.push(
      `Confirm ${summary.pendingHitlCount} item(s) in "Needs Your Quick Check" to reach 100% verified ledger status.`
    );
  }
  if (categorizedCount < active.length) {
    recommendations.push(
      'Assign SARS expense categories to all uncategorized outflows to maximize legitimate Input VAT claims.'
    );
  }
  if (overallScore >= 75) {
    recommendations.push(
      'Your management accounts meet SEFA / NYDA micro-enterprise grant and working-capital due diligence thresholds.'
    );
  }

  return {
    overallScore,
    ratingBand,
    bookkeepingConsistencyScore,
    cashFlowStabilityScore,
    documentationCompletenessScore,
    qualifiesForMicroGrant: overallScore >= 65,
    qualifiesForWorkingCapitalLoan: overallScore >= 78 && summary.whatYouKeepCents > 0,
    recommendations,
  };
}
