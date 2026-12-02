/**
 * Next.js 15 App Router Compatible WhatsApp Cloud API Webhook Route Handler
 * (`/api/webhooks/whatsapp`)
 * Supports Meta GET hub.challenge verification and POST voice/image/text message ingestion.
 */
import { extractAndBuildTransactionServerSide } from '../../../../server/geminiIngest.ts';

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  const expectedToken =
    process.env.WHATSAPP_VERIFY_TOKEN || 'kasibooks_popia_webhook_verify_token';

  if (mode === 'subscribe' && token === expectedToken && challenge) {
    return new Response(challenge, { status: 200 });
  }
  return new Response(JSON.stringify({ error: 'Invalid WhatsApp webhook verify_token' }), {
    status: 403,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function POST(request: Request): Promise<Response> {
  try {
    const payload = await request.json();
    const entry = payload?.entry?.[0];
    const change = entry?.changes?.[0]?.value;
    const message = change?.messages?.[0];

    const textPrompt =
      message?.text?.body ||
      message?.audio?.transcript ||
      message?.image?.caption ||
      payload?.simulatedWhatsAppMessage ||
      'WhatsApp voice note: Sold 25 Kotas for R65 each today';

    const result = await extractAndBuildTransactionServerSide({
      tenantId: payload?.tenantId || 'tenant-soweto-spaza-01',
      actorUid: message?.from || 'whatsapp-27825550192',
      source: 'whatsapp_webhook',
      textPrompt,
      mediaBase64: payload?.mediaBase64,
      mediaMimeType: payload?.mediaMimeType,
    });

    return new Response(
      JSON.stringify({
        status: 'processed',
        whatsappMessageId: message?.id || `wamid.HBgLMjc4MjU1NTAxOTI-${Date.now()}`,
        routedToHitlQueue: result.transaction.status === 'needs_review',
        ...result,
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'WhatsApp webhook processing error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
