/**
 * Next.js 15 App Router Compatible Route Handler (`/api/ingest`)
 * Processes multimodal voice notes and till-slip images via @google/genai
 * with strict JSON schema enforcement and deterministic TypeScript math isolation.
 */
import {
  extractAndBuildTransactionServerSide,
  type MultimodalIngestRequest,
} from '../../../server/geminiIngest.ts';

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as MultimodalIngestRequest;
    const result = await extractAndBuildTransactionServerSide(body);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Multimodal ingestion failed';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
