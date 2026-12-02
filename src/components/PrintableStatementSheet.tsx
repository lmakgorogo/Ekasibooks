import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  FinancialSummary,
  formatZarFromCents,
  FundingReadinessScore,
  LedgerTransaction,
} from '../lib/finance/engine';
import { TenantProfile } from '../lib/seed/smmeSeedData';

interface PrintableStatementSheetProps {
  tenant: TenantProfile;
  summary: FinancialSummary;
  readiness: FundingReadinessScore;
  transactions: LedgerTransaction[];
  generatedAtIso?: string;
}

export const PrintableStatementDocument: React.FC<PrintableStatementSheetProps> = ({
  tenant,
  summary,
  readiness,
  transactions,
  generatedAtIso,
}) => {
  const postedTransactions = transactions.filter((t) => t.status === 'posted');
  const formattedTimestamp = (generatedAtIso || new Date().toISOString())
    .replace('T', ' ')
    .slice(0, 19);

  return (
    <article className="bg-white text-slate-900 space-y-6">
      {/* Official Institutional Document Header */}
      <div className="print-avoid-break flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-5 border-b-2 border-slate-900">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
            KASIBOOKS INSTITUTIONAL MANAGEMENT ACCOUNTS • ZERO LLM ARITHMETIC
          </p>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">{tenant.businessName}</h3>
          <p className="text-xs text-slate-600 mt-1">
            {tenant.location} · Sector: {tenant.sector}
          </p>
          <p className="text-xs font-mono text-slate-700 mt-1">
            CIPC Reg: {tenant.registrationNumber} · SARS VAT No: {tenant.vatNumber} · Tenant ID:{' '}
            {tenant.tenantId}
          </p>
          <p className="text-[11px] font-mono text-slate-500 mt-1">
            Statement Date: {formattedTimestamp} UTC
          </p>
        </div>

        <div className="sm:text-right bg-slate-50 border border-slate-200 rounded-xl p-3.5 shrink-0">
          <p className="text-xs text-slate-500">Institutional Credit &amp; Funding Score</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-800">
            {readiness.overallScore}/100 ({readiness.ratingBand})
          </p>
          <p className="text-xs text-slate-600 mt-0.5">
            Verified Entries: {summary.postedCount} · Pending Quick Check: {summary.pendingHitlCount}
          </p>
        </div>
      </div>

      {/* Section 1 & 2 Grid: Income Statement & SARS VAT201 Schedule */}
      <div className="print-avoid-break grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="border border-slate-200 rounded-xl p-4">
          <h4 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
            1. Income Statement (Excl. 15% VAT)
          </h4>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Gross Revenue (Money In Excl. VAT)</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                {formatZarFromCents(summary.moneyInExclVatCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Less: Cost of Sales (Stock Excl. VAT)</dt>
              <dd className="font-mono tabular-nums text-red-700 whitespace-nowrap">
                -{formatZarFromCents(summary.cogsExclVatCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 pt-1.5 border-t border-slate-200 font-bold text-slate-900">
              <dt>Gross Profit ({summary.grossMarginPct}% Margin)</dt>
              <dd className="font-mono tabular-nums whitespace-nowrap">
                {formatZarFromCents(summary.grossProfitCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Less: Operating Overheads (Excl. VAT)</dt>
              <dd className="font-mono tabular-nums text-red-700 whitespace-nowrap">
                -{formatZarFromCents(summary.operatingExpensesExclVatCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 pt-2 border-t border-slate-200 font-bold text-sm text-emerald-900">
              <dt>Net Operating Profit ({summary.operatingMarginPct}%)</dt>
              <dd className="font-mono tabular-nums whitespace-nowrap">
                {formatZarFromCents(summary.operatingProfitCents)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="border border-slate-200 rounded-xl p-4">
          <h4 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-200">
            2. SARS 15% VAT201 &amp; Cash Flow Summary
          </h4>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Output VAT Collected on Sales (15%)</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                {formatZarFromCents(summary.outputVatCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Input VAT Claimable on Purchases (15%)</dt>
              <dd className="font-mono tabular-nums text-emerald-800 whitespace-nowrap">
                -{formatZarFromCents(summary.inputVatCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 pt-1.5 border-t border-slate-200 font-bold text-slate-900">
              <dt>
                Net VAT {summary.netVatPayableCents >= 0 ? 'Payable to SARS' : 'Refundable'}
              </dt>
              <dd className="font-mono tabular-nums whitespace-nowrap">
                {formatZarFromCents(summary.netVatPayableCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 pt-2 border-t border-slate-200">
              <dt className="text-slate-600">Total Money In (Incl. VAT)</dt>
              <dd className="font-mono tabular-nums text-emerald-800 font-semibold whitespace-nowrap">
                {formatZarFromCents(summary.moneyInInclVatCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Total Money Out (Incl. VAT)</dt>
              <dd className="font-mono tabular-nums text-red-700 font-semibold whitespace-nowrap">
                -{formatZarFromCents(summary.moneyOutInclVatCents)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 font-bold text-sm text-slate-900">
              <dt>What You Keep (Net Cash Flow)</dt>
              <dd className="font-mono tabular-nums whitespace-nowrap">
                {formatZarFromCents(summary.whatYouKeepCents)}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Section 3: Verified General Ledger Schedule */}
      <div>
        <h4 className="text-sm font-bold text-slate-900 mb-2">
          3. Verified General Ledger Schedule ({postedTransactions.length} Posted Entries)
        </h4>
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-3 text-left font-semibold">Date</th>
                <th className="py-2.5 px-3 text-left font-semibold">Counterparty</th>
                <th className="py-2.5 px-3 text-left font-semibold">Category</th>
                <th className="py-2.5 px-3 text-right font-semibold">Excl. VAT</th>
                <th className="py-2.5 px-3 text-right font-semibold">15% VAT</th>
                <th className="py-2.5 px-3 text-right font-semibold">Total (ZAR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {postedTransactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-2 px-3 font-mono whitespace-nowrap">{tx.date}</td>
                  <td className="py-2 px-3 font-medium text-slate-900">{tx.counterparty}</td>
                  <td className="py-2 px-3 text-slate-600">{tx.category}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatZarFromCents(tx.totalExclVatCents)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatZarFromCents(tx.vatAmountCents)}
                  </td>
                  <td
                    className={`py-2 px-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                      tx.direction === 'money_in' ? 'text-emerald-800' : 'text-slate-900'
                    }`}
                  >
                    {tx.direction === 'money_in' ? '+' : '-'}
                    {formatZarFromCents(tx.totalInclVatCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Institutional Certification Footer */}
      <div className="print-avoid-break pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[11px] text-slate-500">
        <span>
          Certified by KasiBooks Deterministic Financial Engine (Banker&apos;s Rounding in ZAR Cents · Zero LLM Arithmetic)
        </span>
        <span className="font-mono">POPIA Act 4 of 2013 &amp; SARS 15% VAT Compliant</span>
      </div>
    </article>
  );
};

/**
 * Mounts a dedicated static-flow A4 printable sheet directly into document.body
 * via React Portal so @media print cleanly hides #root and prints multi-page A4
 * output with zero fixed-modal clipping, scrollbars, or dark backdrop overlays.
 */
export const PrintableStatementPortal: React.FC<
  PrintableStatementSheetProps & { active: boolean }
> = ({ active, tenant, summary, readiness, transactions, generatedAtIso }) => {
  useEffect(() => {
    if (!active) {
      document.body.classList.remove('has-print-portal');
      return;
    }
    document.body.classList.add('has-print-portal');
    return () => {
      document.body.classList.remove('has-print-portal');
    };
  }, [active]);

  if (!active || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div id="kasibooks-print-portal" aria-hidden="true">
      <PrintableStatementDocument
        tenant={tenant}
        summary={summary}
        readiness={readiness}
        transactions={transactions}
        generatedAtIso={generatedAtIso}
      />
    </div>,
    document.body
  );
};
