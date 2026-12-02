import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { extractAndBuildTransactionServerSide } from './src/server/geminiIngest.ts';
import type { MultimodalIngestRequest } from './src/server/geminiIngest.ts';
import {
  KASIBOOKS_NIGHTLY_BACKUP_CONFIG,
  runNightlyFirestoreBackup,
} from './functions/nightlyBackup.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Allow base64 audio / till-slip image uploads up to 15MB
  app.use(express.json({ limit: '15mb' }));

  // Healthcheck route for Cloud Run deployment probes
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'kasibooks' });
  });

  // 1. Multimodal Gemini Ingestion Endpoint (Voice Notes & Till Slips)
  app.post('/api/ingest', async (req, res) => {
    try {
      const body = req.body as MultimodalIngestRequest;
      const result = await extractAndBuildTransactionServerSide(body);
      res.status(200).json(result);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Failed to process multimodal ingestion with Gemini';
      res.status(500).json({ error: message });
    }
  });

  // 2. WhatsApp Cloud API Webhook Verification (GET)
  app.get('/api/webhooks/whatsapp', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    const expectedToken =
      process.env.WHATSAPP_VERIFY_TOKEN || 'kasibooks_popia_webhook_verify_token';

    if (mode === 'subscribe' && token === expectedToken && challenge) {
      res.status(200).send(String(challenge));
      return;
    }
    res.status(403).json({ error: 'Invalid WhatsApp webhook verify_token' });
  });

  // 3. WhatsApp Cloud API Webhook Ingestion (POST)
  app.post('/api/webhooks/whatsapp', async (req, res) => {
    try {
      const payload = req.body;
      const entry = payload?.entry?.[0];
      const change = entry?.changes?.[0]?.value;
      const message = change?.messages?.[0];

      const textPrompt =
        message?.text?.body ||
        message?.audio?.transcript ||
        message?.image?.caption ||
        payload?.simulatedWhatsAppMessage ||
        'Sold 30 Full House Kotas for R65 each today';

      const result = await extractAndBuildTransactionServerSide({
        tenantId: payload?.tenantId || 'tenant-soweto-spaza-01',
        actorUid: message?.from || 'whatsapp-27825550192',
        source: 'whatsapp_webhook',
        preferredLanguage: payload?.preferredLanguage,
        textPrompt,
        mediaBase64: payload?.mediaBase64,
        mediaMimeType: payload?.mediaMimeType,
      });

      res.status(200).json({
        status: 'processed',
        whatsappMessageId: message?.id || `wamid.HBgLMjc4MjU1NTAxOTI-${Date.now()}`,
        routedToHitlQueue: result.transaction.status === 'needs_review',
        ...result,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'WhatsApp webhook processing error';
      res.status(500).json({ error: message });
    }
  });

  // 4. POPIA Nightly Cloud Storage Backup Status & Trigger Endpoint
  app.post('/api/security/backup', async (_req, res) => {
    const backupRun = await runNightlyFirestoreBackup(
      process.env.FIREBASE_PROJECT_ID || 'ispani-bizhub',
      process.env.FIREBASE_DATABASE_ID || 'ai-studio-212a1224-76c3-456e-841f-829d376a0cd8'
    );
    res.status(200).json({
      config: KASIBOOKS_NIGHTLY_BACKUP_CONFIG,
      latestRun: backupRun,
    });
  });

  const distPath = path.join(__dirname, 'dist');
  const hasBuiltDist = fs.existsSync(path.join(distPath, 'index.html'));
  const isDev = process.env.KASIBOOKS_DEV === 'true' || !hasBuiltDist;

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KasiBooks full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
