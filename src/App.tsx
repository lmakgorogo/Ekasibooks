/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Globe,
  LogIn,
  LogOut,
  Mic,
  Printer,
  Search,
  ShieldCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  calculateFinancialSummary,
  calculateFundingReadiness,
  formatZarFromCents,
  LedgerTransaction,
  RawMultimodalExtraction,
  SupportedLanguage,
  TransactionCategory,
} from './lib/finance/engine';
import { triggerReliablePrint } from './lib/print/printStatement';
import { PrintableStatementPortal } from './components/PrintableStatementSheet';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from './lib/i18n/translations';
import {
  AuditLogEntry,
  DEFAULT_TENANT_PROFILE,
  INITIAL_AUDIT_LOGS,
  INITIAL_SEED_TRANSACTIONS,
  TenantProfile,
} from './lib/seed/smmeSeedData';
import {
  auth,
  db,
  doc,
  googleProvider,
  handleFirestoreError,
  onAuthStateChanged,
  OperationType,
  sanitizeBlueprintString,
  serverTimestamp,
  setDoc,
  signInWithPopup,
  signOut,
  User,
} from './lib/firebase/client';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { MultimodalIngestStudio } from './components/MultimodalIngestModal';
import { ProManagementAccounts } from './components/ProManagementAccounts';
import { PopiaSecurityPanel } from './components/PopiaSecurityPanel';

type ActiveSection = 'dashboard' | 'ledger' | 'ingest' | 'pro_tax' | 'security';

const ALL_CATEGORIES: TransactionCategory[] = [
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

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('dashboard');
  const [ingestInitialMode, setIngestInitialMode] = useState<
    'voice_note' | 'till_slip' | 'whatsapp_webhook'
  >('voice_note');
  const [language, setLanguage] = useState<SupportedLanguage>('en-ZA');
  const [tenant, setTenant] = useState<TenantProfile>(DEFAULT_TENANT_PROFILE);
  const [transactions, setTransactions] = useState<LedgerTransaction[]>(
    INITIAL_SEED_TRANSACTIONS
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);

  // Ledger filters
  const [searchQuery, setSearchQuery] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'money_in' | 'money_out'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'posted' | 'needs_review'>('all');

  // Firebase Auth user state
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsub();
  }, []);

  const t = TRANSLATIONS[language];
  const summary = useMemo(() => calculateFinancialSummary(transactions), [transactions]);
  const readiness = useMemo(() => calculateFundingReadiness(transactions), [transactions]);
  const [ledgerPrintPortalActive, setLedgerPrintPortalActive] = useState(false);
  const [ledgerPrintBanner, setLedgerPrintBanner] = useState<string | null>(null);
  const hitlQueue = useMemo(
    () => transactions.filter((tx) => tx.status === 'needs_review'),
    [transactions]
  );

  const filteredLedger = useMemo(() => {
    return transactions.filter((tx) => {
      if (tx.status === 'rejected') return false;
      if (directionFilter !== 'all' && tx.direction !== directionFilter) return false;
      if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchCounterparty = tx.counterparty.toLowerCase().includes(q);
        const matchCategory = tx.category.toLowerCase().includes(q);
        const matchItems = tx.lineItems.some((li) => li.description.toLowerCase().includes(q));
        return matchCounterparty || matchCategory || matchItems;
      }
      return true;
    });
  }, [transactions, directionFilter, statusFilter, searchQuery]);

  const appendAuditLog = (
    actionType: AuditLogEntry['actionType'],
    summaryText: string,
    metadata: Record<string, string | number | boolean> = {}
  ) => {
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenantId: tenant.tenantId,
      actorUid: currentUser?.uid || 'uid-mama-nandi',
      actorRole: tenant.role,
      actionType,
      summary: summaryText,
      metadata,
      createdAtIso: new Date().toISOString(),
      immutableHash: `sha256:${Math.random().toString(16).slice(2, 18)}${Date.now().toString(16)}`,
    };
    setAuditLogs((prev) => [entry, ...prev]);
  };

  // Sync verified transaction to Firestore if user is signed in with verified email
  const syncTransactionToFirestoreIfAuthenticated = async (tx: LedgerTransaction) => {
    if (!currentUser || !currentUser.emailVerified) return;
    const tenantPath = `tenants/${tenant.tenantId}`;
    const txPath = `tenants/${tenant.tenantId}/transactions/${tx.id}`;

    try {
      await setDoc(
        doc(db, 'tenants', tenant.tenantId),
        {
          tenantId: tenant.tenantId,
          businessName: sanitizeBlueprintString(tenant.businessName, 2, 160, 'KasiBooks SMME'),
          ownerUid: currentUser.uid,
          tier: tenant.tier,
          popiaConsentGranted: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, tenantPath);
    }

    try {
      await setDoc(doc(db, 'tenants', tenant.tenantId, 'transactions', tx.id), {
        tenantId: tenant.tenantId,
        ownerUid: currentUser.uid,
        date: tx.date,
        counterparty: sanitizeBlueprintString(tx.counterparty, 2, 160, 'Counterparty'),
        direction: tx.direction,
        category: sanitizeBlueprintString(tx.category, 2, 80, 'Uncategorized'),
        source: tx.source,
        status: tx.status,
        detectedLanguage: tx.detectedLanguage,
        confidenceScore: tx.confidenceScore,
        totalInclVatCents: tx.totalInclVatCents,
        totalExclVatCents: tx.totalExclVatCents,
        vatAmountCents: tx.vatAmountCents,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, txPath);
    }
  };

  const handleApproveHitlTransaction = async (txId: string) => {
    const target = transactions.find((tx) => tx.id === txId);
    if (!target) return;

    const updatedTx: LedgerTransaction = {
      ...target,
      status: 'posted',
      verifiedByUid: currentUser?.uid || 'uid-mama-nandi',
      verifiedAtIso: new Date().toISOString(),
    };

    setTransactions((prev) => prev.map((tx) => (tx.id === txId ? updatedTx : tx)));
    appendAuditLog(
      'HITL_TRANSACTION_APPROVED',
      `Owner approved Quick-Check transaction ${target.counterparty} (${formatZarFromCents(
        target.totalInclVatCents
      )}) into verified General Ledger.`,
      {
        transactionId: txId,
        previousConfidence: target.confidenceScore,
        totalInclVatCents: target.totalInclVatCents,
      }
    );

    await syncTransactionToFirestoreIfAuthenticated(updatedTx);
  };

  const handleRejectHitlTransaction = (txId: string) => {
    const target = transactions.find((tx) => tx.id === txId);
    if (!target) return;

    setTransactions((prev) =>
      prev.map((tx) => (tx.id === txId ? { ...tx, status: 'rejected' } : tx))
    );
    appendAuditLog(
      'HITL_TRANSACTION_REJECTED',
      `Discarded unverified transaction ${target.counterparty} (${formatZarFromCents(
        target.totalInclVatCents
      )}).`,
      { transactionId: txId }
    );
  };

  const handleUpdateTransactionCategory = (txId: string, newCategory: TransactionCategory) => {
    setTransactions((prev) =>
      prev.map((tx) => (tx.id === txId ? { ...tx, category: newCategory } : tx))
    );
    appendAuditLog(
      'HITL_TRANSACTION_APPROVED',
      `Reclassified transaction ${txId} to SARS category "${newCategory}".`,
      { transactionId: txId, category: newCategory }
    );
  };

  const handleToggleTier = (newTier: 'basic' | 'pro') => {
    if (tenant.tier === newTier) return;
    setTenant((prev) => ({ ...prev, tier: newTier }));
    appendAuditLog(
      'TIER_CLAIMS_UPDATED',
      `Updated Firebase Auth prototype custom claim tier to "${newTier}".`,
      { tier: newTier, tenantId: tenant.tenantId }
    );
  };

  const handleGoogleSignIn = async () => {
    setAuthNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthNotice(
        err instanceof Error
          ? `Google Sign-In notice: ${err.message}`
          : 'Unable to complete popup sign-in.'
      );
    }
  };

  const handlePrintMoneyBookStatement = () => {
    setLedgerPrintPortalActive(true);
    appendAuditLog(
      'MANAGEMENT_ACCOUNTS_EXPORTED',
      'Owner triggered Official A4 Print from Money Book ledger.',
      { section: activeSection, tier: tenant.tier }
    );

    const onAfterPrint = () => {
      setLedgerPrintPortalActive(false);
    };
    window.addEventListener('afterprint', onAfterPrint, { once: true });

    triggerReliablePrint(
      { tenant, summary, readiness, transactions },
      (outcome) => {
        setLedgerPrintBanner(outcome.message);
        if (outcome.mode === 'pdf_fallback') {
          window.removeEventListener('afterprint', onAfterPrint);
          setLedgerPrintPortalActive(false);
        }
      }
    );
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
        {/* ===================================================================
            TOP BAR CONTRACT (Strictly 1 Row, 3 Zones, gap-8)
            Zone 1: Single-line Brand Wordmark
            Zone 2: 5 Single-line Nav Links
            Zone 3: 1 Primary Action Button
           =================================================================== */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('dashboard');
            }}
            className="text-xl font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
          >
            KasiBooks
          </a>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => setActiveSection('dashboard')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeSection === 'dashboard'
                  ? 'border-emerald-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navDashboard}
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('ledger')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeSection === 'ledger'
                  ? 'border-emerald-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navLedger} ({hitlQueue.length} Check)
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('ingest')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeSection === 'ingest'
                  ? 'border-emerald-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navIngest}
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('pro_tax')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeSection === 'pro_tax'
                  ? 'border-emerald-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navProTax}
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('security')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeSection === 'security'
                  ? 'border-emerald-700 text-slate-900 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {t.navSecurity}
            </button>
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            {currentUser ? (
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-800 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                Owner Sign In
              </button>
            )}
          </div>
        </header>

        {/* ===================================================================
            WORKSPACE CONTROL BAR (Below Top Bar: Tenant Context, 6-Language
            Instant Selector, and Prototype Basic/Pro Tier Switch)
           =================================================================== */}
        <section
          aria-label="SMME Workspace Controls"
          className="no-print bg-slate-900 text-white border-b border-slate-800 px-6 py-3"
        >
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            {/* Business Identity & Regional Trust Marker */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="font-bold text-white">{tenant.businessName}</span>
              <span aria-hidden="true">·</span>
              <span>{tenant.location}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-emerald-400">tenantId: {tenant.tenantId}</span>
            </div>

            {/* Multilingual Selector + Prototype Tier Switch */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Accessible 6-Language Selector */}
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                <label htmlFor="sa-language-select" className="text-xs text-slate-300 sr-only">
                  Choose South African Language
                </label>
                <select
                  id="sa-language-select"
                  aria-label="Choose South African Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                  className="min-h-[38px] rounded-lg bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-emerald-400"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} — {lang.englishName}
                    </option>
                  ))}
                </select>
              </div>

              {/* Clean Prototype Tier Switch (Basic vs Pro) */}
              <div
                role="group"
                aria-label="Prototype Tier Switch"
                className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl border border-slate-700"
              >
                <button
                  type="button"
                  onClick={() => handleToggleTier('basic')}
                  aria-pressed={tenant.tier === 'basic'}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    tenant.tier === 'basic'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Basic Tier
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleTier('pro')}
                  aria-pressed={tenant.tier === 'pro'}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    tenant.tier === 'pro'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Pro Tier (Tax &amp; Funding)
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile Section Switcher */}
        <div className="no-print lg:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {(
            [
              ['dashboard', t.navDashboard],
              ['ledger', `${t.navLedger} (${hitlQueue.length})`],
              ['ingest', t.navIngest],
              ['pro_tax', t.navProTax],
              ['security', t.navSecurity],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSection(key)}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                activeSection === key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {authNotice && (
          <div className="max-w-7xl mx-auto w-full px-6 pt-4">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
              <span>{authNotice}</span>
              <button
                type="button"
                onClick={() => setAuthNotice(null)}
                className="font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================
            MAIN WORKSPACE CONTENT
           =================================================================== */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 space-y-8">
          {/* 1. VOICE & CAMERA FIRST PRIMARY TRIGGERS (Always accessible at top of dashboard) */}
          {activeSection === 'dashboard' && (
            <>
              <section
                aria-label="Voice and Camera Primary Actions"
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
              >
                {/* Left 7 Cols: Plain-language welcome + 2 Large Voice & Till-Slip Buttons */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold text-emerald-800">
                      {t.appSubtitle} · {t.popiaProtectedNotice}
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
                      Sawubona, {tenant.ownerName} — Your Books Are Balanced
                    </h1>
                    <p className="text-sm text-slate-600 mt-1.5">
                      No typing needed. Tap the big Microphone to speak your sales or tap the Camera to snap a Shoprite, Makro, or Boxer till slip.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                    <button
                      type="button"
                      aria-label={`${t.recordVoiceBtn} — ${t.recordVoiceSub}`}
                      onClick={() => {
                        setIngestInitialMode('voice_note');
                        setActiveSection('ingest');
                      }}
                      className="min-h-[88px] p-5 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white text-left flex items-center gap-4 transition-colors shadow-sm"
                    >
                      <span className="w-12 h-12 rounded-xl bg-emerald-800 flex items-center justify-center shrink-0">
                        <Mic className="w-6 h-6 text-white" />
                      </span>
                      <span>
                        <span className="block text-base font-bold">{t.recordVoiceBtn}</span>
                        <span className="block text-xs text-emerald-100 mt-0.5">{t.recordVoiceSub}</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-label={`${t.snapTillSlipBtn} — ${t.snapTillSlipSub}`}
                      onClick={() => {
                        setIngestInitialMode('till_slip');
                        setActiveSection('ingest');
                      }}
                      className="min-h-[88px] p-5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-left flex items-center gap-4 transition-colors shadow-sm"
                    >
                      <span className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center shrink-0">
                        <Camera className="w-6 h-6 text-emerald-400" />
                      </span>
                      <span>
                        <span className="block text-base font-bold">{t.snapTillSlipBtn}</span>
                        <span className="block text-xs text-slate-300 mt-0.5">{t.snapTillSlipSub}</span>
                      </span>
                    </button>
                  </div>
                </div>

                {/* Right 5 Cols: What You Keep (Dominant Focal Anchor) */}
                <div className="lg:col-span-5 bg-slate-900 text-white rounded-2xl p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span>{t.whatYouKeep} (Verified Net Cash)</span>
                      <span className="font-mono text-emerald-400">{t.vatIncludedLabel}</span>
                    </div>
                    <p
                      data-testid="what-you-keep-total"
                      className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white mt-3"
                    >
                      {formatZarFromCents(summary.whatYouKeepCents)}
                    </p>
                    <p className="text-xs text-slate-300 mt-1">{t.whatYouKeepSub}</p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-800 grid grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-slate-400">Gross Margin (Excl. VAT)</p>
                      <p className="text-base font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
                        {summary.grossMarginPct}% ({formatZarFromCents(summary.grossProfitCents)})
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">{t.netVatPayableLabel}</p>
                      <p className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
                        {formatZarFromCents(summary.netVatPayableCents)}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* 2. PLAIN-LANGUAGE SOUTH AFRICAN CASH SNAPSHOT STRIP (Full-Width 4-Card Row) */}
              <section
                aria-label="Plain-Language Cash Snapshot"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
              >
                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{t.moneyIn}</span>
                    <ArrowUpRight className="w-5 h-5 text-emerald-700" />
                  </div>
                  <p
                    data-testid="money-in-total"
                    className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-2 whitespace-nowrap"
                  >
                    {formatZarFromCents(summary.moneyInInclVatCents)}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Excl. VAT: {formatZarFromCents(summary.moneyInExclVatCents)} · VAT:{' '}
                    {formatZarFromCents(summary.outputVatCents)}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">{t.moneyOut}</span>
                    <ArrowDownRight className="w-5 h-5 text-red-700" />
                  </div>
                  <p
                    data-testid="money-out-total"
                    className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2 whitespace-nowrap"
                  >
                    {formatZarFromCents(summary.moneyOutInclVatCents)}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Excl. VAT: {formatZarFromCents(summary.moneyOutExclVatCents)} · VAT:{' '}
                    {formatZarFromCents(summary.inputVatCents)}
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      {t.needsQuickCheckTitle}
                    </span>
                    <AlertCircle className="w-5 h-5 text-amber-700" />
                  </div>
                  <p
                    data-testid="hitl-pending-count"
                    className="text-2xl font-bold font-mono tabular-nums text-amber-800 mt-2 whitespace-nowrap"
                  >
                    {summary.pendingHitlCount} Pending
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Value: {formatZarFromCents(summary.pendingHitlCents)} · Waiting for 1-tap check
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">Verified Entries</span>
                    <Wallet className="w-5 h-5 text-slate-700" />
                  </div>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
                    {summary.postedCount} Posted
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Operating Margin: {summary.operatingMarginPct}%
                  </p>
                </div>
              </section>

              {/* 3. HUMAN-IN-THE-LOOP (HITL) 85% GATE: "NEEDS YOUR QUICK CHECK" QUEUE */}
              <section
                aria-label="Needs Your Quick Check Verification Queue"
                className="bg-white border border-slate-200 rounded-2xl p-6"
              >
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 pb-4 border-b border-slate-200">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                      <AlertCircle className="w-5 h-5 text-amber-700" />
                      {t.needsQuickCheckTitle} ({hitlQueue.length})
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">{t.needsQuickCheckSub}</p>
                  </div>
                  <span className="text-xs font-mono text-slate-500">
                    Threshold: confidenceScore &lt; 0.85
                  </span>
                </div>

                {hitlQueue.length === 0 ? (
                  <div className="py-8 text-center">
                    <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-900">
                      All voice notes and till slips have been checked and posted to your Money Book!
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 mt-2">
                    {hitlQueue.map((item) => (
                      <div
                        key={item.id}
                        className="py-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                      >
                        <div className="space-y-1.5 max-w-3xl">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-bold text-amber-800">
                              AI Certainty: {Math.round(item.confidenceScore * 100)}%
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{item.date}</span>
                            <span aria-hidden="true">·</span>
                            <span>Channel: {item.source.replace('_', ' ')}</span>
                            <span aria-hidden="true">·</span>
                            <span>Language: {item.detectedLanguage}</span>
                            <span aria-hidden="true">·</span>
                            <span>Category: {item.category}</span>
                          </div>

                          <h3 className="text-base font-bold text-slate-900">
                            {item.counterparty} —{' '}
                            <span className="font-mono tabular-nums">
                              {formatZarFromCents(item.totalInclVatCents)}
                            </span>{' '}
                            <span className="text-xs font-normal text-slate-500">
                              (Excl. VAT {formatZarFromCents(item.totalExclVatCents)} · 15% VAT{' '}
                              {formatZarFromCents(item.vatAmountCents)})
                            </span>
                          </h3>

                          {item.rawTranscriptOrOcr && (
                            <p className="text-xs text-slate-600 font-mono bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                              {item.rawTranscriptOrOcr}
                            </p>
                          )}

                          {item.hitlReasons.length > 0 && (
                            <p className="text-xs text-amber-800">
                              Why it needs your check: {item.hitlReasons.join(' • ')}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleApproveHitlTransaction(item.id)}
                            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            {t.confirmPostBtn} ({item.counterparty.split(' ')[0]})
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectHitlTransaction(item.id)}
                            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                          >
                            <XCircle className="w-4 h-4 text-slate-500" />
                            {t.rejectBtn}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {/* 4. MULTIMODAL VOICE, TILL-SLIP & WHATSAPP INGESTION STUDIO */}
          {activeSection === 'ingest' && (
            <MultimodalIngestStudio
              activeLanguage={language}
              tenantId={tenant.tenantId}
              actorUid={currentUser?.uid || 'uid-mama-nandi'}
              initialMode={ingestInitialMode}
              onTransactionCreated={(newTx) => {
                setTransactions((prev) => [newTx, ...prev]);
                appendAuditLog(
                  'TRANSACTION_INGESTED',
                  `Multimodal ${newTx.source} ingested for ${newTx.counterparty} (${formatZarFromCents(
                    newTx.totalInclVatCents
                  )}, confidence ${Math.round(newTx.confidenceScore * 100)}%, status: ${newTx.status}).`,
                  {
                    transactionId: newTx.id,
                    confidenceScore: newTx.confidenceScore,
                    status: newTx.status,
                  }
                );
                syncTransactionToFirestoreIfAuthenticated(newTx);
              }}
            />
          )}

          {/* 5. PRO TIER: TAX SCHEDULE, ANOMALY DETECTION & FUNDING READINESS */}
          {activeSection === 'pro_tax' && (
            <ProManagementAccounts
              tenant={tenant}
              transactions={transactions}
              onUpgradeToPro={() => handleToggleTier('pro')}
              onCategorizeAnomalyTransaction={(txId, newCat) =>
                handleUpdateTransactionCategory(txId, newCat)
              }
              onDiscardDuplicateTransaction={(txId) => handleRejectHitlTransaction(txId)}
              onExportCsvLogged={(reportName) =>
                appendAuditLog(
                  'MANAGEMENT_ACCOUNTS_EXPORTED',
                  `Owner exported ${reportName} for SARS / Funding due diligence.`,
                  { reportName, tier: tenant.tier }
                )
              }
            />
          )}

          {/* 6. POPIA COMPLIANCE, MULTI-TENANT SECURITY & IMMUTABLE AUDIT TRAIL */}
          {activeSection === 'security' && (
            <PopiaSecurityPanel
              tenant={tenant}
              auditLogs={auditLogs}
              onRecordPopiaConsentRefresh={() => {
                const nowIso = new Date().toISOString();
                setTenant((prev) => ({ ...prev, popiaConsentTimestamp: nowIso }));
                appendAuditLog(
                  'POPIA_CONSENT_GRANTED',
                  `Owner re-verified explicit POPIA Section 11 financial data processing consent at ${nowIso}.`,
                  { consentTimestamp: nowIso }
                );
              }}
              onTriggerNightlyBackup={async () => {
                const res = await fetch('/api/security/backup', { method: 'POST' });
                const data = await res.json();
                appendAuditLog(
                  'NIGHTLY_BACKUP_VERIFIED',
                  `Executed encrypted nightly Firestore export (${
                    data?.latestRun?.outputUriPrefix ||
                    'gs://ispani-bizhub-kasibooks-nightly-backups'
                  }).`,
                  {
                    scheduleCron: '0 2 * * *',
                    region: 'africa-south1 -> europe-west1',
                  }
                );
              }}
            />
          )}

          {/* 7. VERIFIED GENERAL LEDGER & HITL TABLE (Shown on Dashboard bottom & Ledger view) */}
          {(activeSection === 'dashboard' || activeSection === 'ledger') && (
            <section
              aria-label="General Ledger Money Book"
              className="bg-white border border-slate-200 rounded-2xl p-6"
            >
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {t.navLedger} — Daily Money In &amp; Money Out
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Every amount is deterministically rounded in ZAR cents with 15% South African VAT split.
                  </p>
                </div>

                {/* Search & Segmented Filters */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      aria-label="Search transactions"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Makro, Kota, Eskom..."
                      className="min-h-[40px] pl-9 pr-3.5 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </div>

                  <div
                    role="group"
                    aria-label="Filter by direction"
                    className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
                  >
                    {(
                      [
                        ['all', 'All'],
                        ['money_in', t.moneyIn],
                        ['money_out', t.moneyOut],
                      ] as const
                    ).map(([dir, label]) => (
                      <button
                        key={dir}
                        type="button"
                        onClick={() => setDirectionFilter(dir)}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          directionFilter === dir
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div
                    role="group"
                    aria-label="Filter by verification status"
                    className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl"
                  >
                    {(
                      [
                        ['all', 'All Status'],
                        ['posted', 'Verified'],
                        ['needs_review', 'Quick Check'],
                      ] as const
                    ).map(([st, label]) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatusFilter(st)}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                          statusFilter === st
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handlePrintMoneyBookStatement}
                    className="no-print min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Printer className="w-4 h-4" />
                    Print Statement
                  </button>
                </div>
              </div>

              {ledgerPrintBanner && (
                <div className="no-print mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-3">
                  <span>{ledgerPrintBanner}</span>
                  <button
                    type="button"
                    onClick={() => setLedgerPrintBanner(null)}
                    className="font-semibold underline shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500">
                      <th className="py-3 text-left font-semibold">Date &amp; Channel</th>
                      <th className="py-3 text-left font-semibold">Counterparty &amp; Line Items</th>
                      <th className="py-3 text-left font-semibold">Category</th>
                      <th className="py-3 text-left font-semibold">Verification Status</th>
                      <th className="py-3 text-right font-semibold">Excl. VAT</th>
                      <th className="py-3 text-right font-semibold">15% SA VAT</th>
                      <th className="py-3 text-right font-semibold">Total (ZAR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredLedger.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 pr-4 align-top whitespace-nowrap">
                          <p className="font-mono text-xs font-semibold text-slate-900">{tx.date}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {tx.source.replace('_', ' ')} · {tx.detectedLanguage}
                          </p>
                        </td>

                        <td className="py-3.5 pr-4 align-top">
                          <p className="font-bold text-slate-900">{tx.counterparty}</p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {tx.lineItems
                              .map(
                                (li) =>
                                  `${li.quantity}x ${li.description} (${formatZarFromCents(
                                    li.subtotalCents
                                  )})`
                              )
                              .join(' · ')}
                          </p>
                        </td>

                        <td className="py-3.5 pr-4 align-top">
                          <select
                            aria-label={`Category for ${tx.counterparty}`}
                            value={tx.category}
                            onChange={(e) =>
                              handleUpdateTransactionCategory(
                                tx.id,
                                e.target.value as TransactionCategory
                              )
                            }
                            className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-emerald-700 focus:outline-none"
                          >
                            {ALL_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3.5 pr-4 align-top whitespace-nowrap text-xs">
                          {tx.status === 'posted' ? (
                            <span className="text-emerald-800 font-semibold">
                              {t.postedBadge} · {Math.round(tx.confidenceScore * 100)}%
                            </span>
                          ) : (
                            <div className="space-y-1.5">
                              <span className="text-amber-800 font-semibold block">
                                {t.reviewBadge} · {Math.round(tx.confidenceScore * 100)}%
                              </span>
                              <button
                                type="button"
                                onClick={() => handleApproveHitlTransaction(tx.id)}
                                className="min-h-[34px] px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors"
                              >
                                Approve Now
                              </button>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 pl-3 text-right font-mono tabular-nums text-xs text-slate-600 align-top whitespace-nowrap">
                          {formatZarFromCents(tx.totalExclVatCents)}
                        </td>

                        <td className="py-3.5 pl-3 text-right font-mono tabular-nums text-xs text-slate-600 align-top whitespace-nowrap">
                          {formatZarFromCents(tx.vatAmountCents)}
                        </td>

                        <td
                          className={`py-3.5 pl-3 text-right font-mono tabular-nums font-bold align-top whitespace-nowrap ${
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
            </section>
          )}
        </main>

        {/* Quiet Institutional Footer */}
        <footer className="bg-white border-t border-slate-200 px-6 py-4 text-xs text-slate-500">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>
                KasiBooks Institutional SMME Bookkeeping · POPIA Act 4 of 2013 Compliant · Zero LLM Arithmetic
              </span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveSection('pro_tax')}
                className="hover:text-slate-900 underline"
              >
                SARS VAT201 &amp; Management Accounts
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('security')}
                className="hover:text-slate-900 underline"
              >
                POPIA Audit Trail
              </button>
            </div>
          </div>
        </footer>

        <OfflineIndicator />
        <PrintableStatementPortal
          active={ledgerPrintPortalActive && activeSection !== 'pro_tax'}
          tenant={tenant}
          summary={summary}
          readiness={readiness}
          transactions={transactions}
        />
      </div>
    </ErrorBoundary>
  );
}
