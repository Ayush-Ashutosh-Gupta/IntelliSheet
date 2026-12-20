import { poolsFromEnv, tryPool } from '../../src/ai-server-core';

export const handler = async (event: { httpMethod?: string; body?: string | null }) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  let body: { prompt?: unknown; systemInstruction?: unknown } = {};
  try {
    body = event.body ? JSON.parse(event.body) : {};
  } catch {
    body = {};
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt : '';
  if (!prompt) {
    return { statusCode: 400, body: JSON.stringify({ error: 'Missing prompt' }) };
  }
  const systemInstruction = typeof body.systemInstruction === 'string' ? body.systemInstruction : undefined;

  const pools = poolsFromEnv(process.env as Record<string, string | undefined>);
  if (pools.length === 0) {
    return { statusCode: 404, body: JSON.stringify({ error: 'No server step is set up' }) };
  }

  for (const pool of pools) {
    const out = await tryPool(pool, prompt, systemInstruction);
    if (out.ok && out.text) {
      return { statusCode: 200, body: JSON.stringify({ text: out.text }) };
    }
  }

  return { statusCode: 503, body: JSON.stringify({ error: 'busy' }) };
};
