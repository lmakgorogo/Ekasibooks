import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bankersRoundToInt,
  zarToCents,
  centsToZar,
  sumLineItems,
  calculateSouthAfricanVat,
  evaluateHitlGate,
  buildDeterministicTransaction,
  calculateFinancialSummary,
  detectExpenseAnomalies,
  calculateFundingReadiness,
} from './engine';

test('Banker rounding (round half to even) handles tie cases deterministically', () => {
  // 2.5 -> 2 (even), 3.5 -> 4 (even), 4.5 -> 4 (even)
  assert.equal(bankersRoundToInt(2.5), 2);
  assert.equal(bankersRoundToInt(3.5), 4);
  assert.equal(bankersRoundToInt(4.5), 4);
  assert.equal(bankersRoundToInt(-2.5), -2);
  assert.equal(bankersRoundToInt(-3.5), -4);
  assert.equal(zarToCents(19.99), 1999);
  assert.equal(centsToZar(1999), 19.99);
});

test('Line-item summation computes accurate ZAR cent subtotals and handles zero/negative edge cases', () => {
  const result = sumLineItems([
    { description: '10kg Ace Maize Meal', quantity: 4, unitPriceZar: 112.5 },
    { description: 'Sunfoil Cooking Oil 5L', quantity: 2, unitPriceZar: 164.99 },
    { description: 'Zero edge case', quantity: 0, unitPriceZar: 99.0 },
    { description: 'Negative guard', quantity: -3, unitPriceZar: -50.0 },
  ]);

  // 4 * 11250 = 45000 cents (R450.00)
  // 2 * 16499 = 32998 cents (R329.98)
  // Total = 77998 cents (R779.98)
  assert.equal(result.totalCents, 77998);
  assert.equal(result.totalZar, 779.98);
  assert.equal(result.computedItems[2].subtotalCents, 0);
  assert.equal(result.computedItems[3].subtotalCents, 0);
});

test('South African 15% VAT reconciliation conserves exact cents for inclusive, exclusive, and exempt items', () => {
  // Inclusive: R 1,150.00 (115000 cents) -> Excl = R 1,000.00 (100000 cents), VAT = R 150.00 (15000 cents)
  const incl = calculateSouthAfricanVat(115000, true, true);
  assert.equal(incl.totalInclVatCents, 115000);
  assert.equal(incl.totalExclVatCents, 100000);
  assert.equal(incl.vatAmountCents, 15000);
  assert.equal(incl.totalExclVatCents + incl.vatAmountCents, incl.totalInclVatCents);

  // Exclusive: R 1,000.00 (100000 cents) -> VAT = 15000 cents, Incl = 115000 cents
  const excl = calculateSouthAfricanVat(100000, true, false);
  assert.equal(excl.totalExclVatCents, 100000);
  assert.equal(excl.vatAmountCents, 15000);
  assert.equal(excl.totalInclVatCents, 115000);

  // Exempt / Zero-rated basic foodstuff: R 500.00 -> VAT = 0
  const exempt = calculateSouthAfricanVat(50000, false, true);
  assert.equal(exempt.vatAmountCents, 0);
  assert.equal(exempt.totalExclVatCents, 50000);
  assert.equal(exempt.totalInclVatCents, 50000);

  // Zero / negative edge case
  const zero = calculateSouthAfricanVat(-500, true, true);
  assert.equal(zero.totalInclVatCents, 0);
  assert.equal(zero.vatAmountCents, 0);
});

test('HITL gate routes confidenceScore < 0.85 or missing fields to Needs Your Quick Check', () => {
  const highConf = evaluateHitlGate({
    date: '2026-11-28',
    counterparty: 'Makro Crown Mines',
    direction: 'money_out',
    category: 'Stock & Inventory',
    vatApplicable: true,
    vatInclusive: true,
    lineItems: [{ description: 'Stock pack', quantity: 1, unitPriceZar: 1150 }],
    detectedLanguage: 'en-ZA',
    confidenceScore: 0.92,
  });
  assert.equal(highConf.requiresHitl, false);
  assert.equal(highConf.reasons.length, 0);

  const lowConf = evaluateHitlGate({
    date: '2026-11-28',
    counterparty: 'Boxer Superstores',
    direction: 'money_out',
    category: 'Stock & Inventory',
    vatApplicable: true,
    vatInclusive: true,
    lineItems: [{ description: 'Blurry slip total', quantity: 1, unitPriceZar: 430 }],
    detectedLanguage: 'zu-ZA',
    confidenceScore: 0.78,
  });
  assert.equal(lowConf.requiresHitl, true);
  assert.ok(lowConf.reasons.some((r) => r.includes('85%')));
});

test('Financial summary isolates posted ledger totals from pending HITL items and computes margins & VAT schedule', () => {
  const saleTx = buildDeterministicTransaction({
    id: 'tx-1',
    tenantId: 'tenant-soweto-01',
    source: 'voice_note',
    createdByUid: 'uid-owner',
    createdAtIso: '2026-11-28T08:00:00Z',
    extraction: {
      date: '2026-11-28',
      counterparty: 'Daily Walk-in Customers',
      direction: 'money_in',
      category: 'Daily Sales',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [{ description: 'Kota & Vetkoek Combos', quantity: 20, unitPriceZar: 115 }], // R 2,300 incl VAT (R 2,000 excl, R 300 output VAT)
      detectedLanguage: 'zu-ZA',
      confidenceScore: 0.96,
    },
  });

  const stockTx = buildDeterministicTransaction({
    id: 'tx-2',
    tenantId: 'tenant-soweto-01',
    source: 'till_slip',
    createdByUid: 'uid-owner',
    createdAtIso: '2026-11-28T09:00:00Z',
    extraction: {
      date: '2026-11-28',
      counterparty: 'Makro Soweto',
      direction: 'money_out',
      category: 'Stock & Inventory',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [{ description: 'Bulk Russian Sausages & Chips', quantity: 1, unitPriceZar: 1150 }], // R 1,150 incl VAT (R 1,000 excl, R 150 input VAT)
      detectedLanguage: 'en-ZA',
      confidenceScore: 0.94,
    },
  });

  const unverifiedTx = buildDeterministicTransaction({
    id: 'tx-3',
    tenantId: 'tenant-soweto-01',
    source: 'till_slip',
    createdByUid: 'uid-owner',
    createdAtIso: '2026-11-28T10:00:00Z',
    extraction: {
      date: '2026-11-28',
      counterparty: 'Faded Receipt',
      direction: 'money_out',
      category: 'Transport & Fuel',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [{ description: 'Fuel', quantity: 1, unitPriceZar: 500 }],
      detectedLanguage: 'en-ZA',
      confidenceScore: 0.65, // Below 0.85 -> routed to HITL queue
    },
  });

  const summary = calculateFinancialSummary([saleTx, stockTx, unverifiedTx]);

  assert.equal(summary.postedCount, 2);
  assert.equal(summary.pendingHitlCount, 1);
  assert.equal(summary.pendingHitlCents, 50000);
  assert.equal(summary.moneyInInclVatZar, 2300.0);
  assert.equal(summary.moneyOutInclVatZar, 1150.0);
  assert.equal(summary.whatYouKeepZar, 1150.0);
  assert.equal(summary.grossProfitZar, 1000.0); // 2000 excl - 1000 excl
  assert.equal(summary.grossMarginPct, 50.0);
  assert.equal(summary.outputVatZar, 300.0);
  assert.equal(summary.inputVatZar, 150.0);
  assert.equal(summary.netVatPayableZar, 150.0);
});

test('Pro Tier anomaly detection and funding readiness score work deterministically', () => {
  const baseExtraction = {
    date: '2026-11-27',
    counterparty: 'Cashbuild Dobsonville',
    direction: 'money_out' as const,
    category: 'Uncategorized' as const,
    vatApplicable: true,
    vatInclusive: true,
    lineItems: [{ description: 'Hardware supplies', quantity: 1, unitPriceZar: 650 }],
    detectedLanguage: 'en-ZA' as const,
    confidenceScore: 0.91,
  };

  const txA = buildDeterministicTransaction({
    id: 'dup-1',
    tenantId: 'tenant-1',
    source: 'till_slip',
    createdByUid: 'u1',
    createdAtIso: '2026-11-27T10:00:00Z',
    extraction: baseExtraction,
    forcePosted: true,
  });
  const txB = buildDeterministicTransaction({
    id: 'dup-2',
    tenantId: 'tenant-1',
    source: 'till_slip',
    createdByUid: 'u1',
    createdAtIso: '2026-11-27T10:05:00Z',
    extraction: baseExtraction,
    forcePosted: true,
  });

  const anomalies = detectExpenseAnomalies([txA, txB]);
  assert.ok(anomalies.some((a) => a.type === 'duplicate_receipt'));
  assert.ok(anomalies.some((a) => a.type === 'uncategorized_outflow'));

  const readiness = calculateFundingReadiness([txA]);
  assert.ok(readiness.overallScore >= 0 && readiness.overallScore <= 100);
});

test('Deterministic PDF 1.4 generator produces valid PDF binary with SARS VAT201 & ledger sections', async () => {
  const { generateManagementAccountsPdfBytes } = await import('./pdfGenerator');
  const { DEFAULT_TENANT_PROFILE, INITIAL_SEED_TRANSACTIONS } = await import('../seed/smmeSeedData');
  const summary = calculateFinancialSummary(INITIAL_SEED_TRANSACTIONS);
  const readiness = calculateFundingReadiness(INITIAL_SEED_TRANSACTIONS);

  const bytes = generateManagementAccountsPdfBytes({
    tenant: DEFAULT_TENANT_PROFILE,
    summary,
    readiness,
    transactions: INITIAL_SEED_TRANSACTIONS,
    generatedAtIso: '2026-11-28T18:00:00Z',
  });

  const pdfString = new TextDecoder().decode(bytes);
  assert.ok(pdfString.startsWith('%PDF-1.4\n'));
  assert.ok(pdfString.includes('KASIBOOKS'));
  assert.ok(pdfString.includes('SARS 15% VAT201 RECONCILIATION SCHEDULE'));
  assert.ok(pdfString.includes('Page 1 of 1'));
  assert.ok(pdfString.includes('xref'));
  assert.ok(pdfString.trimEnd().endsWith('%%EOF'));

  // Verify automatic multi-page pagination with 35 posted transactions
  const manyTransactions = Array.from({ length: 35 }, (_, idx) => ({
    ...INITIAL_SEED_TRANSACTIONS[0],
    id: `tx-multi-${idx}`,
    status: 'posted' as const,
  }));
  const multiBytes = generateManagementAccountsPdfBytes({
    tenant: DEFAULT_TENANT_PROFILE,
    summary: calculateFinancialSummary(manyTransactions),
    readiness: calculateFundingReadiness(manyTransactions),
    transactions: manyTransactions,
    generatedAtIso: '2026-11-28T18:00:00Z',
  });
  const multiPdf = new TextDecoder().decode(multiBytes);
  assert.ok(multiPdf.includes('/Count 2'));
  assert.ok(multiPdf.includes('Page 2 of 2'));
});

