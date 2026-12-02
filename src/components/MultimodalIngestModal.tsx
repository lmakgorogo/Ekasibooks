import React, { useState, useRef } from 'react';
import {
  Mic,
  Camera,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Upload,
  Sparkles,
  Square,
} from 'lucide-react';
import {
  buildDeterministicTransaction,
  formatZarFromCents,
  LedgerTransaction,
  RawMultimodalExtraction,
  SupportedLanguage,
  TransactionSource,
} from '../lib/finance/engine';
import { SUPPORTED_LANGUAGES } from '../lib/i18n/translations';

interface MultimodalIngestStudioProps {
  activeLanguage: SupportedLanguage;
  tenantId: string;
  actorUid: string;
  initialMode?: 'voice_note' | 'till_slip' | 'whatsapp_webhook';
  onTransactionCreated: (tx: LedgerTransaction, raw: RawMultimodalExtraction) => void;
}

interface PresetScenario {
  id: string;
  label: string;
  lang: SupportedLanguage;
  source: TransactionSource;
  prompt: string;
  fallbackExtraction: RawMultimodalExtraction;
}

const MULTILINGUAL_PRESETS: PresetScenario[] = [
  {
    id: 'preset-zu-sales',
    label: 'isiZulu Voice: Sold 40 Kotas & Cooldrinks (High Confidence 96%)',
    lang: 'zu-ZA',
    source: 'voice_note',
    prompt:
      'Namhlanje sithengise ama-Full House Kota angu-40 ngo-R65 eyodwa, kanye nama-Coke angu-20 ngo-R22 esitolo.',
    fallbackExtraction: {
      date: '2026-11-28',
      counterparty: 'Walk-in Spaza Customers',
      direction: 'money_in',
      category: 'Daily Sales',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Full House Kota (isiZulu Voice Note)', quantity: 40, unitPriceZar: 65.0 },
        { description: '2L Coca-Cola Cold Drink', quantity: 20, unitPriceZar: 22.0 },
      ],
      detectedLanguage: 'zu-ZA',
      confidenceScore: 0.96,
      rawTranscriptOrOcr:
        'isiZulu Voice Note: "Namhlanje sithengise ama-Full House Kota angu-40 ngo-R65 eyodwa, kanye nama-Coke angu-20 ngo-R22 esitolo."',
    },
  },
  {
    id: 'preset-slip-hitl',
    label: 'Crumpled Till Slip: Boxer Stock & Paraffin (74% Confidence -> Routes to Quick Check)',
    lang: 'st-ZA',
    source: 'till_slip',
    prompt:
      'Crumpled Boxer Superstores till slip with faded thermal ink: 5x 10kg Ace Maize Meal @ R118.00 (Zero VAT) + 4x Cleaning Detergent Packs @ R95.00. Ink smudged on date & VAT.',
    fallbackExtraction: {
      date: '2026-11-28',
      counterparty: 'Boxer Superstores Orlando',
      direction: 'money_out',
      category: 'Stock & Inventory',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: '10kg Ace Maize Meal (Zero-Rated Foodstuff)', quantity: 5, unitPriceZar: 118.0, vatApplicable: false },
        { description: 'Commercial Cleaning Detergent Pack (15% VAT)', quantity: 4, unitPriceZar: 95.0, vatApplicable: true },
      ],
      detectedLanguage: 'st-ZA',
      confidenceScore: 0.74, // < 0.85 -> Triggers HITL Quick Check Queue!
      rawTranscriptOrOcr:
        'Faded Thermal Till Slip (74% OCR certainty): BOXER ORLANDO | 5x ACE MAIZE 10KG @ 118.00 | 4x DETERGENT @ 95.00',
    },
  },
  {
    id: 'preset-xh-catering',
    label: 'isiXhosa Voice: Funeral Catering Deposit R 4,200 (95% Confidence)',
    lang: 'xh-ZA',
    source: 'voice_note',
    prompt:
      'Sifumene i-R4,200 ye-deposit yokuphekela umngcwabo kwaDlamini ngempela-veki.',
    fallbackExtraction: {
      date: '2026-11-28',
      counterparty: 'KwaDlamini Family Catering Order',
      direction: 'money_in',
      category: 'Catering & Bulk Orders',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: 'Weekend Community Catering Deposit (isiXhosa Voice)', quantity: 1, unitPriceZar: 4200.0 },
      ],
      detectedLanguage: 'xh-ZA',
      confidenceScore: 0.95,
      rawTranscriptOrOcr:
        'isiXhosa Voice Note: "Sifumene i-R4,200 ye-deposit yokuphekela umngcwabo kwaDlamini ngempela-veki."',
    },
  },
  {
    id: 'preset-af-power',
    label: 'Afrikaans Slip: Prepaid Krag & Gas Refill R 1,150 (94% Confidence)',
    lang: 'af-ZA',
    source: 'till_slip',
    prompt:
      'Betaal R 1,150.00 by Afrox Gas & Krag vir 19kg gasbottel hervulling vir die kombuis.',
    fallbackExtraction: {
      date: '2026-11-28',
      counterparty: 'Afrox LPG Gas & Power Depot',
      direction: 'money_out',
      category: 'Electricity & Water',
      vatApplicable: true,
      vatInclusive: true,
      lineItems: [
        { description: '19kg Commercial LPG Gas Cylinder Refill', quantity: 1, unitPriceZar: 1150.0 },
      ],
      detectedLanguage: 'af-ZA',
      confidenceScore: 0.94,
      rawTranscriptOrOcr:
        'Afrikaans Receipt: "Betaal R 1,150.00 by Afrox Gas & Krag vir 19kg gasbottel hervulling."',
    },
  },
];

export const MultimodalIngestStudio: React.FC<MultimodalIngestStudioProps> = ({
  activeLanguage,
  tenantId,
  actorUid,
  initialMode = 'voice_note',
  onTransactionCreated,
}) => {
  const [mode, setMode] = useState<'voice_note' | 'till_slip' | 'whatsapp_webhook'>(initialMode);
  const langMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === activeLanguage) || SUPPORTED_LANGUAGES[0];

  const [promptInput, setPromptInput] = useState<string>(langMeta.sampleVoicePrompt);
  const [mediaBase64, setMediaBase64] = useState<string | undefined>(undefined);
  const [mediaMimeType, setMediaMimeType] = useState<string | undefined>(undefined);
  const [mediaFileName, setMediaFileName] = useState<string>('');
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastResult, setLastResult] = useState<{
    transaction: LedgerTransaction;
    rawExtraction: RawMultimodalExtraction;
    engineNote: string;
  } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const handleStartRecording = async () => {
    setErrorBanner(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setMediaBase64(String(reader.result));
          setMediaMimeType('audio/webm');
          setMediaFileName('live-voice-note.webm');
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorBanner(
        'Microphone permission is not active in this browser frame. You can use any of the 6 South African language voice presets below or type a quick voice transcript.'
      );
    }
  };

  const handleStopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setMediaBase64(String(reader.result));
      setMediaMimeType(file.type || 'image/jpeg');
      setMediaFileName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const runMultimodalPipeline = async (preset?: PresetScenario) => {
    setIsProcessing(true);
    setErrorBanner(null);

    const activeSource = preset ? preset.source : mode;
    const activePrompt = preset ? preset.prompt : promptInput;
    const activeLang = preset ? preset.lang : activeLanguage;

    try {
      const endpoint =
        activeSource === 'whatsapp_webhook' ? '/api/webhooks/whatsapp' : '/api/ingest';

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          actorUid,
          source: activeSource,
          preferredLanguage: activeLang,
          textPrompt: activePrompt,
          simulatedWhatsAppMessage: activePrompt,
          mediaBase64: preset ? undefined : mediaBase64,
          mediaMimeType: preset ? undefined : mediaMimeType,
          referenceDate: '2026-11-28',
        }),
      });

      const data = await response.json();

      if (response.ok && data.transaction && data.rawExtraction) {
        setLastResult({
          transaction: data.transaction,
          rawExtraction: data.rawExtraction,
          engineNote:
            'Live Server-Side @google/genai Extraction + Deterministic TypeScript Financial Engine',
        });
        onTransactionCreated(data.transaction, data.rawExtraction);
      } else {
        // If GEMINI_API_KEY is not configured or quota reached, surface clear info and use deterministic schema parser on preset
        const fallbackRaw: RawMultimodalExtraction = preset
          ? preset.fallbackExtraction
          : {
              date: '2026-11-28',
              counterparty:
                activeSource === 'till_slip'
                  ? 'Shoprite / Makro Cash & Carry'
                  : 'Walk-in Spaza Customer',
              direction:
                /sold|sithengise|fumene|amogetse|received|sales/i.test(activePrompt)
                  ? 'money_in'
                  : 'money_out',
              category:
                /electricity|krag|gas|eskom/i.test(activePrompt)
                  ? 'Electricity & Water'
                  : /sold|sithengise|kotas|amagwinya/i.test(activePrompt)
                    ? 'Daily Sales'
                    : 'Stock & Inventory',
              vatApplicable: true,
              vatInclusive: true,
              lineItems: [
                {
                  description: activePrompt.slice(0, 90) || 'Multimodal Voice/Slip Entry',
                  quantity: 1,
                  unitPriceZar: (() => {
                    const match = activePrompt.match(/R\s?(\d[\d,]*(\.\d{1,2})?)/i);
                    if (match) {
                      return Number(match[1].replace(/,/g, '')) || 450;
                    }
                    return 450;
                  })(),
                },
              ],
              detectedLanguage: activeLang,
              confidenceScore: /crumpled|blurry|faded|74%/i.test(activePrompt) ? 0.74 : 0.93,
              rawTranscriptOrOcr: activePrompt,
            };

        const tx = buildDeterministicTransaction({
          id: `tx-det-${Date.now()}`,
          tenantId,
          source: activeSource,
          createdByUid: actorUid,
          createdAtIso: new Date().toISOString(),
          extraction: fallbackRaw,
        });

        setLastResult({
          transaction: tx,
          rawExtraction: fallbackRaw,
          engineNote: data.error
            ? `Deterministic Extraction Fallback (${data.error})`
            : 'Deterministic Schema Pipeline',
        });
        onTransactionCreated(tx, fallbackRaw);
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to reach multimodal ingestion route.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Voice Note, Till-Slip Camera & WhatsApp Ingestion
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Gemini extracts raw items and language; TypeScript computes all ZAR cents, 15% VAT splits, and the 85% Quick-Check gate.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Ingestion channel"
            className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'voice_note'}
              onClick={() => setMode('voice_note')}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                mode === 'voice_note'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Mic className="w-4 h-4" />
              Voice Note
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'till_slip'}
              onClick={() => setMode('till_slip')}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                mode === 'till_slip'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Camera className="w-4 h-4" />
              Till Slip Photo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'whatsapp_webhook'}
              onClick={() => setMode('whatsapp_webhook')}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                mode === 'whatsapp_webhook'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              WhatsApp Cloud Webhook
            </button>
          </div>
        </div>

        {/* One-Tap Multilingual Test Presets */}
        <div className="mt-5">
          <p className="text-xs font-semibold text-slate-500 mb-2.5">
            One-Tap South African SMME Test Scenarios (Tests High-Confidence Auto-Post vs. &lt;85% Quick-Check Gate):
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {MULTILINGUAL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isProcessing}
                onClick={() => {
                  setMode(preset.source as 'voice_note' | 'till_slip' | 'whatsapp_webhook');
                  setPromptInput(preset.prompt);
                  runMultimodalPipeline(preset);
                }}
                className="min-h-[48px] text-left p-3.5 rounded-xl border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50/40 transition-colors flex items-center justify-between gap-3"
              >
                <span className="text-xs font-semibold text-slate-800">{preset.label}</span>
                <span className="text-xs font-mono text-emerald-700 shrink-0">Run →</span>
              </button>
            ))}
          </div>
        </div>

        {/* Active Capture / Upload Input */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-3">
            {mode === 'voice_note' && (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-sm font-bold text-slate-900 mb-1">
                  1. Record Voice Note ({langMeta.nativeName})
                </p>
                <p className="text-xs text-slate-600 mb-4">
                  Press record and speak naturally in {langMeta.nativeName}, or edit the transcript box on the right.
                </p>
                <div className="flex items-center gap-3">
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={handleStartRecording}
                      className="min-h-[48px] w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <Mic className="w-5 h-5" />
                      Start Microphone Recording
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="min-h-[48px] w-full rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <Square className="w-4 h-4" />
                      Stop Recording & Attach Audio
                    </button>
                  )}
                </div>
              </div>
            )}

            {mode === 'till_slip' && (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-sm font-bold text-slate-900 mb-1">
                  1. Snap or Upload Till Slip / Receipt
                </p>
                <p className="text-xs text-slate-600 mb-4">
                  Supports Makro, Boxer, Shoprite, Cashbuild, or Eskom thermal till slips (JPEG/PNG).
                </p>
                <label
                  htmlFor="till-slip-file-input"
                  className="min-h-[48px] w-full cursor-pointer rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 px-4 py-3 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Choose Till-Slip Photo
                </label>
                <input
                  id="till-slip-file-input"
                  type="file"
                  accept="image/*,audio/*"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </div>
            )}

            {mode === 'whatsapp_webhook' && (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200">
                <p className="text-sm font-bold text-slate-900 mb-1">
                  WhatsApp Cloud API Webhook Endpoint
                </p>
                <p className="text-xs font-mono text-slate-700 mb-2">
                  POST /api/webhooks/whatsapp
                </p>
                <p className="text-xs text-slate-600">
                  Simulates an incoming Meta WhatsApp Business voice note or till-slip image message from the owner’s phone (+27 82 555 0192).
                </p>
              </div>
            )}

            {mediaFileName && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
                <span>Attached media: {mediaFileName}</span>
                <button
                  type="button"
                  onClick={() => {
                    setMediaBase64(undefined);
                    setMediaMimeType(undefined);
                    setMediaFileName('');
                  }}
                  className="underline font-semibold"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-3">
            <label
              htmlFor="multimodal-prompt-textarea"
              className="block text-sm font-bold text-slate-900"
            >
              Voice Note Transcript / Till-Slip OCR Text ({langMeta.nativeName})
            </label>
            <textarea
              id="multimodal-prompt-textarea"
              rows={3}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder={langMeta.sampleVoicePrompt}
              className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Strict JSON Schema • Zero LLM Arithmetic • 85% HITL Gate
              </span>
              <button
                type="button"
                disabled={isProcessing || (!promptInput.trim() && !mediaBase64)}
                onClick={() => runMultimodalPipeline()}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Extracting & Computing ZAR Cents...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Extract & Reconcile Transaction
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {errorBanner && (
          <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{errorBanner}</span>
          </div>
        )}
      </div>

      {/* Live Deterministic Reconciliation Proof Result */}
      {lastResult && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs font-mono text-slate-500">{lastResult.engineNote}</p>
              <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                Extracted: {lastResult.transaction.counterparty} ({lastResult.transaction.date})
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              {lastResult.transaction.status === 'posted' ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  Auto-Posted to Ledger (Confidence{' '}
                  {Math.round(lastResult.transaction.confidenceScore * 100)}% ≥ 85%)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-amber-800">
                  <AlertCircle className="w-4 h-4 text-amber-700" />
                  Routed to &ldquo;Needs Your Quick Check&rdquo; (Confidence{' '}
                  {Math.round(lastResult.transaction.confidenceScore * 100)}% &lt; 85%)
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Total (Incl. VAT)</p>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatZarFromCents(lastResult.transaction.totalInclVatCents)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Net Amount (Excl. VAT)</p>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatZarFromCents(lastResult.transaction.totalExclVatCents)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">15% SA VAT Portion</p>
              <p className="text-lg font-bold font-mono tabular-nums text-emerald-800 mt-1">
                {formatZarFromCents(lastResult.transaction.vatAmountCents)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Language & Category</p>
              <p className="text-sm font-semibold text-slate-900 mt-1">
                {lastResult.transaction.detectedLanguage} · {lastResult.transaction.category}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
