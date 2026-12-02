/**
 * KasiBooks Deterministic Multi-Page PDF 1.4 Generator
 * ----------------------------------------------------------------------------
 * Generates an institutional, standards-compliant A4 PDF document (.pdf) in
 * pure TypeScript with exact right-aligned Courier ZAR columns, vector rules,
 * automatic multi-page pagination, and byte-accurate xref offsets.
 */

import type {
  FinancialSummary,
  FundingReadinessScore,
  LedgerTransaction,
} from './engine.ts';
import type { TenantProfile } from '../seed/smmeSeedData.ts';
import { formatZarFromCents } from './engine.ts';

const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;
const MARGIN_X = 36;
const RIGHT_X = PAGE_WIDTH - MARGIN_X; // 559
const CONTENT_WIDTH = RIGHT_X - MARGIN_X; // 523
const BOTTOM_MARGIN = 54;

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncateText(input: string, maxChars: number): string {
  const clean = input.replace(/[^\x20-\x7E]/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 3))}...`;
}

function courierWidth(text: string, fontSize: number): number {
  return text.length * fontSize * 0.6;
}

class PdfPageBuilder {
  private commands: string[] = [];

  drawRectFill(x: number, y: number, w: number, h: number, r: number, g: number, b: number) {
    this.commands.push(
      `q ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f Q`
    );
  }

  drawRule(x1: number, y: number, x2: number, lineWidth = 0.6, r = 0.8, g = 0.84, b = 0.88) {
    this.commands.push(
      `q ${lineWidth.toFixed(2)} w ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${x1.toFixed(1)} ${y.toFixed(1)} m ${x2.toFixed(1)} ${y.toFixed(1)} l S Q`
    );
  }

  drawText(
    text: string,
    x: number,
    y: number,
    font: 'F1' | 'F2' | 'F3' | 'F4',
    size: number,
    color: [number, number, number] = [0.06, 0.09, 0.16]
  ) {
    const safe = escapePdfText(text);
    this.commands.push(
      `BT ${color[0].toFixed(3)} ${color[1].toFixed(3)} ${color[2].toFixed(3)} rg /${font} ${size} Tf 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${safe}) Tj ET`
    );
  }

  drawMonoRight(
    text: string,
    rightEdgeX: number,
    y: number,
    font: 'F3' | 'F4',
    size: number,
    color: [number, number, number] = [0.06, 0.09, 0.16]
  ) {
    const safe = escapePdfText(text);
    const width = courierWidth(safe, size);
    const x = Math.max(MARGIN_X, rightEdgeX - width);
    this.drawText(safe, x, y, font, size, color);
  }

  buildStream(): string {
    return this.commands.join('\n');
  }
}

export function generateManagementAccountsPdfBytes(params: {
  tenant: TenantProfile;
  summary: FinancialSummary;
  readiness: FundingReadinessScore;
  transactions: LedgerTransaction[];
  generatedAtIso?: string;
}): Uint8Array {
  const { tenant, summary, readiness, transactions } = params;
  const generatedAt = (params.generatedAtIso || new Date().toISOString())
    .replace('T', ' ')
    .slice(0, 19);

  const pages: PdfPageBuilder[] = [];
  let page = new PdfPageBuilder();
  pages.push(page);

  const DARK: [number, number, number] = [0.06, 0.09, 0.16];
  const MUTED: [number, number, number] = [0.35, 0.41, 0.5];
  const EMERALD: [number, number, number] = [0.02, 0.42, 0.29];
  const RED: [number, number, number] = [0.72, 0.11, 0.11];
  const WHITE: [number, number, number] = [1, 1, 1];

  // Header Banner
  page.drawRectFill(MARGIN_X, PAGE_HEIGHT - 90, CONTENT_WIDTH, 56, 0.06, 0.09, 0.16);
  page.drawText(
    'KASIBOOKS - OFFICIAL MANAGEMENT ACCOUNTS & SARS VAT201 SCHEDULE',
    MARGIN_X + 12,
    PAGE_HEIGHT - 54,
    'F2',
    11.5,
    WHITE
  );
  page.drawText(
    truncateText(
      `${tenant.businessName} | CIPC: ${tenant.registrationNumber} | VAT: ${tenant.vatNumber}`,
      94
    ),
    MARGIN_X + 12,
    PAGE_HEIGHT - 69,
    'F1',
    8.5,
    [0.85, 0.9, 0.94]
  );
  page.drawText(
    truncateText(
      `${tenant.location} | Tenant: ${tenant.tenantId} | Generated: ${generatedAt} UTC`,
      98
    ),
    MARGIN_X + 12,
    PAGE_HEIGHT - 82,
    'F1',
    7.5,
    [0.65, 0.75, 0.82]
  );

  let y = PAGE_HEIGHT - 112;

  const drawSectionHeading = (title: string) => {
    page.drawRectFill(MARGIN_X, y - 4, CONTENT_WIDTH, 16, 0.95, 0.97, 0.98);
    page.drawText(title, MARGIN_X + 6, y, 'F2', 9.5, DARK);
    page.drawRule(MARGIN_X, y - 5, RIGHT_X, 0.8, 0.06, 0.09, 0.16);
    y -= 18;
  };

  const drawKeyValueRow = (
    label: string,
    value: string,
    opts?: { bold?: boolean; valueColor?: [number, number, number]; ruleAbove?: boolean }
  ) => {
    if (opts?.ruleAbove) {
      page.drawRule(MARGIN_X, y + 10, RIGHT_X, 0.5, 0.82, 0.85, 0.88);
    }
    page.drawText(label, MARGIN_X + 6, y, opts?.bold ? 'F2' : 'F1', opts?.bold ? 9 : 8.5, DARK);
    page.drawMonoRight(
      value,
      RIGHT_X - 6,
      y,
      opts?.bold ? 'F4' : 'F3',
      opts?.bold ? 9 : 8.5,
      opts?.valueColor || DARK
    );
    y -= 14;
  };

  // Section 1: Income Statement
  drawSectionHeading('1. INCOME STATEMENT (PROFIT & LOSS - ZAR EXCL. 15% VAT)');
  drawKeyValueRow(
    'Gross Revenue (Money In Excl. 15% VAT)',
    formatZarFromCents(summary.moneyInExclVatCents)
  );
  drawKeyValueRow(
    'Less: Cost of Sales (Stock & Inventory Excl. VAT)',
    `-${formatZarFromCents(summary.cogsExclVatCents)}`,
    { valueColor: RED }
  );
  drawKeyValueRow(
    `Gross Profit (${summary.grossMarginPct}% Gross Margin)`,
    formatZarFromCents(summary.grossProfitCents),
    { bold: true, ruleAbove: true }
  );
  drawKeyValueRow(
    'Less: Operating Expenses (Overheads Excl. VAT)',
    `-${formatZarFromCents(summary.operatingExpensesExclVatCents)}`,
    { valueColor: RED }
  );
  drawKeyValueRow(
    `Net Operating Profit (${summary.operatingMarginPct}% Operating Margin)`,
    formatZarFromCents(summary.operatingProfitCents),
    { bold: true, valueColor: EMERALD, ruleAbove: true }
  );

  y -= 8;

  // Section 2: Cash Flow Summary
  drawSectionHeading('2. PLAIN-LANGUAGE CASH FLOW SUMMARY (ZAR INCL. VAT)');
  drawKeyValueRow(
    'Total Money In (Cash & EFT Received)',
    formatZarFromCents(summary.moneyInInclVatCents),
    { valueColor: EMERALD }
  );
  drawKeyValueRow(
    'Total Money Out (Suppliers & Overheads Paid)',
    `-${formatZarFromCents(summary.moneyOutInclVatCents)}`,
    { valueColor: RED }
  );
  drawKeyValueRow(
    `What You Keep (Verified Net Cash Flow; ${summary.pendingHitlCount} Pending Quick Check Excluded)`,
    formatZarFromCents(summary.whatYouKeepCents),
    { bold: true, ruleAbove: true }
  );

  y -= 8;

  // Section 3: SARS 15% VAT201 Reconciliation
  drawSectionHeading('3. SARS 15% VAT201 RECONCILIATION SCHEDULE');
  drawKeyValueRow(
    'Output Tax Collected on Standard-Rated Sales (15%)',
    formatZarFromCents(summary.outputVatCents)
  );
  drawKeyValueRow(
    'Input Tax Claimable on Valid Tax Invoices (15%)',
    `-${formatZarFromCents(summary.inputVatCents)}`,
    { valueColor: EMERALD }
  );
  drawKeyValueRow(
    `Net VAT ${summary.netVatPayableCents >= 0 ? 'Payable to SARS' : 'Refundable by SARS'}`,
    formatZarFromCents(summary.netVatPayableCents),
    { bold: true, ruleAbove: true }
  );

  y -= 8;

  // Section 4: Funding Readiness
  drawSectionHeading('4. INSTITUTIONAL CREDIT & FUNDING READINESS CERTIFICATE');
  drawKeyValueRow(
    `Overall Readiness Band: ${readiness.ratingBand}`,
    `${readiness.overallScore}/100`,
    { bold: true, valueColor: EMERALD }
  );
  page.drawText(
    `Bookkeeping Consistency: ${readiness.bookkeepingConsistencyScore}%   |   Cash-Flow Stability: ${readiness.cashFlowStabilityScore}%   |   SARS Evidence: ${readiness.documentationCompletenessScore}%`,
    MARGIN_X + 6,
    y,
    'F1',
    8.5,
    MUTED
  );
  y -= 18;

  // Section 5: Verified General Ledger Table (Multi-Page Aware)
  const drawLedgerHeader = (isContinuation: boolean) => {
    drawSectionHeading(
      isContinuation
        ? '5. VERIFIED GENERAL LEDGER ENTRIES (CONTINUED)'
        : `5. VERIFIED GENERAL LEDGER ENTRIES (${summary.postedCount} POSTED)`
    );
    page.drawText('Date', MARGIN_X + 4, y, 'F2', 8, MUTED);
    page.drawText('Counterparty', MARGIN_X + 64, y, 'F2', 8, MUTED);
    page.drawText('Category', MARGIN_X + 228, y, 'F2', 8, MUTED);
    page.drawMonoRight('Excl VAT', 418, y, 'F4', 7.5, MUTED);
    page.drawMonoRight('15% VAT', 482, y, 'F4', 7.5, MUTED);
    page.drawMonoRight('Total ZAR', RIGHT_X - 4, y, 'F4', 7.5, MUTED);
    page.drawRule(MARGIN_X, y - 4, RIGHT_X, 0.6, 0.75, 0.8, 0.85);
    y -= 14;
  };

  drawLedgerHeader(false);

  const postedTxs = transactions.filter((t) => t.status === 'posted');
  for (const tx of postedTxs) {
    if (y < BOTTOM_MARGIN + 18) {
      page = new PdfPageBuilder();
      pages.push(page);
      y = PAGE_HEIGHT - 48;
      drawLedgerHeader(true);
    }

    page.drawText(tx.date, MARGIN_X + 4, y, 'F3', 7.5, DARK);
    page.drawText(truncateText(tx.counterparty, 28), MARGIN_X + 64, y, 'F1', 8, DARK);
    page.drawText(truncateText(tx.category, 20), MARGIN_X + 228, y, 'F1', 7.5, MUTED);
    page.drawMonoRight(formatZarFromCents(tx.totalExclVatCents), 418, y, 'F3', 7.5, DARK);
    page.drawMonoRight(formatZarFromCents(tx.vatAmountCents), 482, y, 'F3', 7.5, MUTED);
    const totalLabel = `${tx.direction === 'money_in' ? '+' : '-'}${formatZarFromCents(tx.totalInclVatCents)}`;
    page.drawMonoRight(
      totalLabel,
      RIGHT_X - 4,
      y,
      'F4',
      7.5,
      tx.direction === 'money_in' ? EMERALD : DARK
    );
    page.drawRule(MARGIN_X, y - 3.5, RIGHT_X, 0.3, 0.9, 0.92, 0.94);
    y -= 13;
  }

  // Footers on every page
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    p.drawRule(MARGIN_X, 38, RIGHT_X, 0.6, 0.8, 0.84, 0.88);
    p.drawText(
      'Certified by KasiBooks Deterministic Financial Engine (Zero LLM Arithmetic | POPIA Act 4 of 2013 Compliant)',
      MARGIN_X,
      26,
      'F2',
      7.5,
      MUTED
    );
    p.drawMonoRight(`Page ${idx + 1} of ${totalPages}`, RIGHT_X, 26, 'F3', 7.5, MUTED);
  });

  // Assemble PDF 1.4 object graph
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold, 5: F3 Courier, 6: F4 Courier-Bold
  // For each page i: obj (7 + 2*i) = Page, obj (8 + 2*i) = Contents stream
  const pageObjIds = pages.map((_, i) => 7 + i * 2);
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`,
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n',
  ];

  pages.forEach((p, i) => {
    const pageObjId = 7 + i * 2;
    const contentObjId = 8 + i * 2;
    const stream = p.buildStream();
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  });

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new TextEncoder().encode(pdf);
}
