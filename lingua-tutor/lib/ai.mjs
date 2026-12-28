// One function that asks an OpenAI-compatible chat API for JSON matching a schema.
export class AIError extends Error {
  constructor(message, status = 502) { super(message); this.status = status; }
}

export function aiConfig(env = process.env) {
  return {
    key: env.AI_API_KEY || env.OPENROUTER_API_KEY || '',
    baseUrl: (env.AI_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, ''),
    model: env.AI_MODEL || 'anthropic/claude-sonnet-5.6',
  };
}

const EXPLAIN = {
  401: 'The AI service rejected your API key. Check OPENROUTER_API_KEY in the .env file, then restart.',
  402: 'Your OpenRouter account does not have enough credit for this. Add some at openrouter.ai/credits, or choose a cheaper model (see Settings).',
  403: 'The AI service refused this request. Check that your key is allowed to use this model.',
  404: 'The AI model was not found. Check AI_MODEL in the .env file.',
  429: 'The AI service is busy or your limit was reached. Wait a moment and try again.',
};

export async function askJSON(config, { system, messages, schema, name, maxTokens = 1500 }) {
  if (!config.key) throw new AIError('No API key is set up yet. Open Settings for the steps.', 503);
  const request = async () => {
    let res;
    try {
      res = await fetch(`${config.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${config.key}` },
        body: JSON.stringify({
          model: config.model,
          max_tokens: maxTokens,
          messages: [{ role: 'system', content: system }, ...messages],
          response_format: { type: 'json_schema', json_schema: { name, strict: true, schema } },
        }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (e) {
      throw new AIError(e.name === 'TimeoutError' ? 'The AI took too long to answer. Try again.' : 'Could not reach the AI service. Check your internet connection.', 504);
    }
    const data = await res.json().catch(() => null);
    const failure = data?.error || data?.choices?.[0]?.error;
    if (!res.ok || failure) {
      const status = res.ok ? Number(failure.code) || 502 : res.status;
      throw new AIError(EXPLAIN[status] || `The AI service returned an error: ${failure?.message || status}`, status === 429 ? 429 : 502);
    }
    return data?.choices?.[0]?.message?.content || '';
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    const parsed = parseJSON(await request());
    if (parsed && (schema.required || []).every((k) => k in parsed)) return parsed;
  }
  throw new AIError('The AI sent an answer that could not be read. Try again.');
}

export function parseJSON(text) {
  const from = text.indexOf('{');
  const to = text.lastIndexOf('}');
  if (from < 0 || to < from) return null;
  try { return JSON.parse(text.slice(from, to + 1)); } catch { return null; }
}
