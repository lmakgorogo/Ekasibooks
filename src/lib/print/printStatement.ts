import type {
  FinancialSummary,
  FundingReadinessScore,
  LedgerTransaction,
} from '../finance/engine';
import type { TenantProfile } from '../seed/smmeSeedData';
import { generateManagementAccountsPdfBytes } from '../finance/pdfGenerator';

export function downloadManagementAccountsPdf(params: {
  tenant: TenantProfile;
  summary: FinancialSummary;
  readiness: FundingReadinessScore;
  transactions: LedgerTransaction[];
}): string {
  const pdfBytes = generateManagementAccountsPdfBytes(params);
  const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const fileName = `KasiBooks_SARS_Management_Accounts_${params.tenant.tenantId}.pdf`;

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Delay revoking object URL slightly for mobile browsers (iOS Safari / Android Chrome)
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);

  return fileName;
}

export interface PrintOutcome {
  mode: 'native_print' | 'pdf_fallback';
  message: string;
}

/**
 * Triggers native browser printing for #kasibooks-print-portal.
 * - On desktop, Android Chrome, iOS Safari, and deployed URLs: opens the OS print dialog
 *   printing the clean body-level A4 portal with zero modal clipping.
 * - Inside a sandboxed iframe that suppresses window.print() (no `beforeprint` fired):
 *   automatically falls back to downloading the deterministic A4 PDF (.pdf).
 */
export function triggerReliablePrint(
  pdfParams: {
    tenant: TenantProfile;
    summary: FinancialSummary;
    readiness: FundingReadinessScore;
    transactions: LedgerTransaction[];
  },
  onComplete?: (outcome: PrintOutcome) => void
): void {
  const isInIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  let printTriggered = false;
  const onBeforePrint = () => {
    printTriggered = true;
  };

  window.addEventListener('beforeprint', onBeforePrint, { once: true });

  const mediaQuery =
    typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMediaChange = (e: MediaQueryListEvent) => {
    if (e.matches) {
      printTriggered = true;
    }
  };
  if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', onMediaChange);
  }

  // Wait two animation frames so React has committed #kasibooks-print-portal to document.body
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      let threwError = false;
      try {
        window.focus();
        window.print();
      } catch {
        threwError = true;
      }

      window.setTimeout(() => {
        window.removeEventListener('beforeprint', onBeforePrint);
        if (mediaQuery && typeof mediaQuery.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', onMediaChange);
        }

        if (threwError || (isInIframe && !printTriggered)) {
          const fileName = downloadManagementAccountsPdf(pdfParams);
          onComplete?.({
            mode: 'pdf_fallback',
            message: `Embedded preview blocked the browser print dialog, so your print-ready A4 PDF (${fileName}) was downloaded automatically.`,
          });
        } else {
          onComplete?.({
            mode: 'native_print',
            message:
              'Print dialog opened for your A4 SARS Management Accounts pack. Choose your printer or "Save as PDF".',
          });
        }
      }, 400);
    });
  });
}
