import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  Printer,
  ShieldAlert,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  calculateFinancialSummary,
  calculateFundingReadiness,
  detectExpenseAnomalies,
  formatZarFromCents,
  LedgerTransaction,
  TransactionCategory,
} from '../lib/finance/engine';
import {
  downloadManagementAccountsPdf,
  triggerReliablePrint,
} from '../lib/print/printStatement';
import {
  PrintableStatementDocument,
  PrintableStatementPortal,
} from './PrintableStatementSheet';
import { TenantProfile } from '../lib/seed/smmeSeedData';

interface ProManagementAccountsProps {
  tenant: TenantProfile;
  transactions: LedgerTransaction[];
  onUpgradeToPro: () => void;
  onCategorizeAnomalyTransaction: (txId: string, newCategory: TransactionCategory) => void;
  onDiscardDuplicateTransaction: (txId: string) => void;
  onExportCsvLogged: (reportName: string) => void;
}

export const ProManagementAccounts: React.FC<ProManagementAccountsProps> = ({
  tenant,
  transactions,
  onUpgradeToPro,
  onCategorizeAnomalyTransaction,
  onDiscardDuplicateTransaction,
  onExportCsvLogged,
}) => {
  const [activeReportTab, setActiveReportTab] = useState<
    'income_statement' | 'cash_flow' | 'vat_schedule'
  >('income_statement');
  const [exportSuccessBanner, setExportSuccessBanner] = useState<string | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const summary = calculateFinancialSummary(transactions);
  const anomalies = detectExpenseAnomalies(transactions);
  const readiness = calculateFundingReadiness(transactions);
  const postedTransactions = transactions.filter((t) => t.status === 'posted');

  const handleDownloadCsv = () => {
    const rows: string[][] = [
      ['KasiBooks SARS & Accountant Management Accounts Export'],
      ['Business Name', tenant.businessName],
      ['CIPC Registration', tenant.registrationNumber],
      ['SARS VAT Number', tenant.vatNumber],
      ['Tenant ID', tenant.tenantId],
      ['Generated At', new Date().toISOString()],
      [],
      ['--- 1. INCOME STATEMENT (ZAR EXCL. 15% VAT) ---'],
      ['Revenue (Money In Excl. VAT)', (summary.moneyInExclVatCents / 100).toFixed(2)],
      ['Cost of Goods Sold (Stock & Inventory Excl. VAT)', (summary.cogsExclVatCents / 100).toFixed(2)],
      ['Gross Profit (ZAR)', summary.grossProfitZar.toFixed(2)],
      ['Gross Margin (%)', `${summary.grossMarginPct}%`],
      ['Operating Expenses (Excl. VAT)', (summary.operatingExpensesExclVatCents / 100).toFixed(2)],
      ['Net Operating Profit (ZAR)', summary.operatingProfitZar.toFixed(2)],
      ['Operating Margin (%)', `${summary.operatingMarginPct}%`],
      [],
      ['--- 2. SARS 15% VAT RECONCILIATION SCHEDULE ---'],
      ['Output VAT Collected on Sales (15%)', summary.outputVatZar.toFixed(2)],
      ['Input VAT Claimable on Valid Tax Invoices (15%)', summary.inputVatZar.toFixed(2)],
      ['Net VAT Payable / (Refundable) to SARS', summary.netVatPayableZar.toFixed(2)],
      [],
      ['--- 3. VERIFIED GENERAL LEDGER TRANSACTIONS ---'],
      [
        'ID',
        'Date',
        'Counterparty',
        'Direction',
        'Category',
        'Source',
        'Language',
        'Confidence',
        'Excl VAT (ZAR)',
        '15% VAT (ZAR)',
        'Total Incl VAT (ZAR)',
      ],
      ...postedTransactions.map((t) => [
        t.id,
        t.date,
        `"${t.counterparty.replace(/"/g, '""')}"`,
        t.direction,
        t.category,
        t.source,
        t.detectedLanguage,
        `${Math.round(t.confidenceScore * 100)}%`,
        t.totalExclVatZar.toFixed(2),
        t.vatAmountZar.toFixed(2),
        t.totalInclVatZar.toFixed(2),
      ]),
    ];

    const csvContent = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `KasiBooks_SARS_Management_Accounts_${tenant.tenantId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportSuccessBanner(
      `Exported SARS-ready CSV management pack (KasiBooks_SARS_Management_Accounts_${tenant.tenantId}.csv) and recorded POPIA audit log.`
    );
    onExportCsvLogged('SARS Management Accounts & VAT201 Schedule CSV');
  };

  const handleDownloadPdf = () => {
    const fileName = downloadManagementAccountsPdf({
      tenant,
      summary,
      readiness,
      transactions,
    });

    setExportSuccessBanner(
      `Generated and downloaded official A4 PDF report (${fileName}) and recorded POPIA audit log.`
    );
    onExportCsvLogged('Official A4 PDF Management Accounts & SARS VAT201 Pack');
  };

  const handleOpenPrintPreview = () => {
    setIsPrintModalOpen(true);
    onExportCsvLogged('Opened Printable PDF Management Accounts Statement View');
  };

  const handleTriggerBrowserPrint = () => {
    onExportCsvLogged('Triggered Official A4 Print for Management Accounts & SARS VAT201 Pack');
    triggerReliablePrint(
      { tenant, summary, readiness, transactions },
      (outcome) => {
        setExportSuccessBanner(outcome.message);
      }
    );
  };

  if (tenant.tier === 'basic') {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-3xl mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-800 flex items-center justify-center mx-auto mb-4">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">
          Pro Tier: SARS Tax Schedule, Anomaly Alerts &amp; Funding Readiness
        </h2>
        <p className="text-sm text-slate-600 mt-2 max-w-xl mx-auto leading-relaxed">
          You are currently viewing KasiBooks in <strong>Basic Tier</strong> (`tier: &apos;basic&apos;`).
          Switch the Prototype Tier Toggle to <strong>Pro</strong> to test Automated Expense Anomaly Detection,
          Exportable SARS Management Accounts, and your Institutional Credit &amp; Funding Readiness Score.
        </p>
        <div className="mt-6">
          <button
            type="button"
            onClick={onUpgradeToPro}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors"
          >
            <TrendingUp className="w-4 h-4" />
            Switch Prototype Claim to Pro Tier Now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Institutional Credit & Funding Readiness Score */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <Award className="w-4 h-4 text-emerald-700" />
              <span>Pro Institutional Due Diligence Engine (SEFA / NYDA / Commercial Bank Ready)</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900">
              Institutional Credit &amp; Funding Readiness Score
            </h2>
            <p className="text-sm text-slate-600">
              Calculated deterministically from your verified ledger consistency, positive net cash flow, and digital till-slip/voice evidence.
            </p>
          </div>

          <div className="flex items-center gap-5 p-5 rounded-2xl bg-slate-900 text-white shrink-0">
            <div>
              <p className="text-xs text-slate-300">Overall Readiness</p>
              <p
                data-testid="funding-readiness-score"
                className="text-4xl font-bold font-mono tabular-nums text-emerald-400 mt-0.5"
              >
                {readiness.overallScore}/100
              </p>
              <p className="text-xs font-semibold text-slate-200 mt-1">{readiness.ratingBand}</p>
            </div>
            <div className="border-l border-slate-700 pl-5 space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 ${
                    readiness.qualifiesForMicroGrant ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
                <span>
                  Township Micro-Grant:{' '}
                  <strong>{readiness.qualifiesForMicroGrant ? 'Eligible' : 'In Progress'}</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 ${
                    readiness.qualifiesForWorkingCapitalLoan ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                />
                <span>
                  Working Capital Facility:{' '}
                  <strong>
                    {readiness.qualifiesForWorkingCapitalLoan ? 'Pre-Qualified' : 'Building Track'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3 Pillar Bars */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>1. Bookkeeping Consistency (35%)</span>
              <span className="font-mono tabular-nums">{readiness.bookkeepingConsistencyScore}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-emerald-700 rounded-full"
                style={{ width: `${readiness.bookkeepingConsistencyScore}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>2. Cash-Flow Stability (35%)</span>
              <span className="font-mono tabular-nums">{readiness.cashFlowStabilityScore}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-emerald-700 rounded-full"
                style={{ width: `${readiness.cashFlowStabilityScore}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>3. SARS Evidence &amp; Slips (30%)</span>
              <span className="font-mono tabular-nums">
                {readiness.documentationCompletenessScore}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full mt-2 overflow-hidden">
              <div
                className="h-full bg-emerald-700 rounded-full"
                style={{ width: `${readiness.documentationCompletenessScore}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. Automated Expense Anomaly Detection */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 no-print">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-700" />
              Automated Expense Anomaly Detection ({anomalies.length} Active Flags)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Deterministic statistical checks scanning for duplicate receipts, unusual spend spikes, and uncategorized outflows.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">Zero LLM Hallucination • Pure Rule Checks</span>
        </div>

        {anomalies.length === 0 ? (
          <div className="py-8 text-center text-sm text-emerald-800 font-semibold">
            No duplicate till slips, spend spikes, or uncategorized outflows detected.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 mt-2">
            {anomalies.map((anom) => (
              <div
                key={anom.id}
                className="py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <AlertTriangle
                      className={`w-4 h-4 shrink-0 ${
                        anom.severity === 'high' ? 'text-red-600' : 'text-amber-600'
                      }`}
                    />
                    <span className="font-bold text-slate-900">{anom.title}</span>
                    <span aria-hidden="true">·</span>
                    <span>{anom.date}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      R {anom.amountZar.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{anom.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {anom.type === 'uncategorized_outflow' && (
                    <button
                      type="button"
                      onClick={() =>
                        onCategorizeAnomalyTransaction(anom.transactionId, 'Packaging & Cleaning')
                      }
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Assign Equipment/Maintenance Category
                    </button>
                  )}
                  {anom.type === 'duplicate_receipt' && (
                    <button
                      type="button"
                      onClick={() => onDiscardDuplicateTransaction(anom.transactionId)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-800 text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      Remove Duplicate Slip
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Exportable SARS & Accountant Management Accounts */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
              Exportable Management Accounts &amp; SARS VAT201 Schedule
            </h3>
            <p className="text-xs text-slate-600 mt-1">
              {tenant.businessName} · CIPC Reg {tenant.registrationNumber} · SARS VAT {tenant.vatNumber}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTriggerBrowserPrint}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Print Statement
            </button>
            <button
              type="button"
              onClick={handleOpenPrintPreview}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Eye className="w-4 h-4" />
              A4 Preview
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              CSV Pack
            </button>
          </div>
        </div>

        {exportSuccessBanner && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
            {exportSuccessBanner}
          </div>
        )}

        {/* Statement Selector Tabs */}
        <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl mt-5 w-fit">
          <button
            type="button"
            onClick={() => setActiveReportTab('income_statement')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeReportTab === 'income_statement'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Income Statement (P&amp;L)
          </button>
          <button
            type="button"
            onClick={() => setActiveReportTab('cash_flow')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeReportTab === 'cash_flow'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cash Flow Summary
          </button>
          <button
            type="button"
            onClick={() => setActiveReportTab('vat_schedule')}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeReportTab === 'vat_schedule'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            SARS 15% VAT Schedule
          </button>
        </div>

        {/* Tab 1: Income Statement */}
        {activeReportTab === 'income_statement' && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 text-left font-semibold">Line Item (SARS &amp; IFRS for SMEs Basis)</th>
                  <th className="py-3 text-left font-semibold">Notes</th>
                  <th className="py-3 text-right font-semibold">ZAR (Excl. VAT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-3.5 font-semibold text-slate-900">Gross Revenue (Money In Excl. 15% VAT)</td>
                  <td className="py-3.5 text-xs text-slate-500">Verified sales &amp; catering orders</td>
                  <td className="py-3.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatZarFromCents(summary.moneyInExclVatCents)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 text-slate-700">Less: Cost of Sales (Stock &amp; Inventory)</td>
                  <td className="py-3.5 text-xs text-slate-500">Wholesale stock purchases excl. Input VAT</td>
                  <td className="py-3.5 text-right font-mono tabular-nums text-red-700">
                    -{formatZarFromCents(summary.cogsExclVatCents)}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-bold">
                  <td className="py-3.5 text-slate-900">Gross Profit</td>
                  <td className="py-3.5 text-xs text-emerald-800">
                    Gross Margin: {summary.grossMarginPct}%
                  </td>
                  <td className="py-3.5 text-right font-mono tabular-nums text-slate-900">
                    {formatZarFromCents(summary.grossProfitCents)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 text-slate-700">Less: Operating Expenses (Electricity, Packaging, Transport)</td>
                  <td className="py-3.5 text-xs text-slate-500">Deductible business overheads excl. VAT</td>
                  <td className="py-3.5 text-right font-mono tabular-nums text-red-700">
                    -{formatZarFromCents(summary.operatingExpensesExclVatCents)}
                  </td>
                </tr>
                <tr className="bg-emerald-50/60 font-bold text-base">
                  <td className="py-4 text-slate-900">Net Operating Profit (Before Income Tax)</td>
                  <td className="py-4 text-xs text-emerald-900">
                    Operating Margin: {summary.operatingMarginPct}%
                  </td>
                  <td className="py-4 text-right font-mono tabular-nums text-emerald-900">
                    {formatZarFromCents(summary.operatingProfitCents)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Cash Flow Summary */}
        {activeReportTab === 'cash_flow' && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 text-left font-semibold">Cash Movement Category</th>
                  <th className="py-3 text-left font-semibold">Plain-Language Explanation</th>
                  <th className="py-3 text-right font-semibold">Cash Amount (Incl. VAT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-3.5 font-semibold text-slate-900">Total Money In (Cash &amp; EFT Received)</td>
                  <td className="py-3.5 text-xs text-slate-500">Total rands collected from customers</td>
                  <td className="py-3.5 text-right font-mono tabular-nums font-semibold text-emerald-800">
                    {formatZarFromCents(summary.moneyInInclVatCents)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 font-semibold text-slate-900">Total Money Out (Suppliers &amp; Overheads Paid)</td>
                  <td className="py-3.5 text-xs text-slate-500">Total rands paid out from till &amp; bank</td>
                  <td className="py-3.5 text-right font-mono tabular-nums font-semibold text-red-700">
                    -{formatZarFromCents(summary.moneyOutInclVatCents)}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-bold text-base">
                  <td className="py-4 text-slate-900">What You Keep (Net Cash Flow)</td>
                  <td className="py-4 text-xs text-slate-600">
                    Excludes {summary.pendingHitlCount} unverified item(s) waiting in Quick Check
                  </td>
                  <td className="py-4 text-right font-mono tabular-nums text-slate-900">
                    {formatZarFromCents(summary.whatYouKeepCents)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: SARS 15% VAT Schedule */}
        {activeReportTab === 'vat_schedule' && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-3 text-left font-semibold">SARS VAT201 Field</th>
                  <th className="py-3 text-left font-semibold">Reconciliation Rule (15% SA Rate)</th>
                  <th className="py-3 text-right font-semibold">VAT Amount (ZAR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-3.5 font-semibold text-slate-900">Output Tax (Box 4 — Standard Rated Sales)</td>
                  <td className="py-3.5 text-xs text-slate-500">15/115 extracted from VAT-inclusive sales</td>
                  <td className="py-3.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatZarFromCents(summary.outputVatCents)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3.5 font-semibold text-slate-900">Input Tax (Box 14/15 — Claimable Purchases)</td>
                  <td className="py-3.5 text-xs text-slate-500">
                    Excludes zero-rated basic foodstuffs (brown bread, maize meal) &amp; exempt transport
                  </td>
                  <td className="py-3.5 text-right font-mono tabular-nums font-semibold text-emerald-800">
                    -{formatZarFromCents(summary.inputVatCents)}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-bold text-base">
                  <td className="py-4 text-slate-900">
                    Net VAT {summary.netVatPayableCents >= 0 ? 'Payable to SARS' : 'Refundable by SARS'}
                  </td>
                  <td className="py-4 text-xs text-slate-600">Output VAT minus Claimable Input VAT</td>
                  <td className="py-4 text-right font-mono tabular-nums text-slate-900">
                    {formatZarFromCents(summary.netVatPayableCents)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dedicated Body-Level Print Portal (Always mounted on Pro Tab so Ctrl+P and Print button output crisp multi-page A4) */}
      <PrintableStatementPortal
        active={true}
        tenant={tenant}
        summary={summary}
        readiness={readiness}
        transactions={transactions}
      />

      {/* =====================================================================
          A4 PRINT / PDF PREVIEW SHEET MODAL
         ===================================================================== */}
      {isPrintModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="printable-statement-title"
          className="no-print fixed inset-0 z-50 bg-slate-900/75 overflow-y-auto p-4 sm:p-8 flex justify-center items-start"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full p-6 sm:p-10 shadow-2xl space-y-6">
            {/* Modal Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-slate-200">
              <div>
                <span className="text-xs font-semibold text-emerald-800">
                  A4 Print &amp; PDF Preview (Desktop, Mobile &amp; Embedded Safe)
                </span>
                <h2 id="printable-statement-title" className="text-lg font-bold text-slate-900">
                  Official SARS &amp; Funding Management Accounts Pack
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleTriggerBrowserPrint}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  Print Now
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Download PDF (.pdf)
                </button>
                <button
                  type="button"
                  aria-label="Close Print Preview"
                  onClick={() => setIsPrintModalOpen(false)}
                  className="min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <X className="w-4 h-4" />
                  Close
                </button>
              </div>
            </div>

            {exportSuccessBanner && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
                {exportSuccessBanner}
              </div>
            )}

            <PrintableStatementDocument
              tenant={tenant}
              summary={summary}
              readiness={readiness}
              transactions={transactions}
            />
          </div>
        </div>
      )}
    </div>
  );
};
