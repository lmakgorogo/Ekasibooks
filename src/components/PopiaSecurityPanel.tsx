import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileCode2,
  HardDriveDownload,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { AuditLogEntry, TenantProfile } from '../lib/seed/smmeSeedData';

interface PopiaSecurityPanelProps {
  tenant: TenantProfile;
  auditLogs: AuditLogEntry[];
  onTriggerNightlyBackup: () => Promise<void>;
  onRecordPopiaConsentRefresh: () => void;
}

export const PopiaSecurityPanel: React.FC<PopiaSecurityPanelProps> = ({
  tenant,
  auditLogs,
  onTriggerNightlyBackup,
  onRecordPopiaConsentRefresh,
}) => {
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [backupConfirmation, setBackupConfirmation] = useState<string | null>(null);

  const handleRunBackup = async () => {
    setIsBackingUp(true);
    setBackupConfirmation(null);
    try {
      await onTriggerNightlyBackup();
      setBackupConfirmation(
        'Encrypted snapshot exported to gs://ispani-bizhub-kasibooks-nightly-backups (africa-south1 -> europe-west1) and recorded in immutable audit_logs.'
      );
    } finally {
      setIsBackingUp(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Multi-Tenant & POPIA Architecture Status */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>POPIA Act 4 of 2013 &amp; SARS 5-Year Statutory Compliance</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              Multi-Tenant Isolation, Secrets Protection &amp; Immutable Audit Trail
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRecordPopiaConsentRefresh}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors"
            >
              Re-Verify POPIA Section 11 Consent
            </button>
            <button
              type="button"
              disabled={isBackingUp}
              onClick={handleRunBackup}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <HardDriveDownload className="w-4 h-4" />
              {isBackingUp ? 'Running Encrypted Export...' : 'Run Geo-Redundant Nightly Backup'}
            </button>
          </div>
        </div>

        {backupConfirmation && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
            {backupConfirmation}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Lock className="w-4 h-4 text-emerald-700" />
              <span>Active Auth Custom Claims</span>
            </div>
            <p className="text-xs font-mono text-slate-700 mt-2">
              tenantId: &quot;{tenant.tenantId}&quot;
              <br />
              tier: &quot;{tenant.tier}&quot;
              <br />
              role: &quot;{tenant.role}&quot;
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <FileCode2 className="w-4 h-4 text-emerald-700" />
              <span>Secrets &amp; Math Isolation</span>
            </div>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              <code>GEMINI_API_KEY</code> is isolated on server endpoints (<code>/api/ingest</code>).
              Client bundle contains zero private credentials and zero LLM arithmetic.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <Database className="w-4 h-4 text-emerald-700" />
              <span>Geo-Redundant Nightly Backups</span>
            </div>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Cron <code>0 2 * * *</code> (Africa/Johannesburg) exports Firestore to{' '}
              <code className="font-mono">gs://ispani-bizhub-kasibooks-nightly-backups</code>.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Immutable Audit Logs Subcollection (/tenants/{tenantId}/audit_logs) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Immutable Audit Trail (<code>/tenants/{tenant.tenantId}/audit_logs</code>)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Enforced by <code>firestore.rules</code> (<code>allow update, delete: if false;</code>).
              Records POPIA consent timestamps, HITL approvals, and tier changes.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            {auditLogs.length} Immutable Entries
          </span>
        </div>

        <div className="divide-y divide-slate-200 mt-2">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="font-mono font-semibold text-slate-900">{log.actionType}</span>
                  <span aria-hidden="true">·</span>
                  <span>Actor: {log.actorUid} ({log.actorRole})</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{log.createdAtIso.replace('T', ' ').slice(0, 19)} UTC</span>
                </div>
                <p className="text-sm text-slate-800">{log.summary}</p>
              </div>
              <span className="text-xs font-mono text-slate-500 shrink-0">
                {log.immutableHash}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
