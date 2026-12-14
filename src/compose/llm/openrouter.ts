import { FALLBACK_MODEL, PRIMARY_MODEL } from './pricing.js';
import type { LlmClient, LlmErrorKind, LlmRequest, LlmResult } from './types.js';

/** Apify OpenRouter proxy (research R2): billed to the account that runs the actor, through APIFY_TOKEN. */
export const APIFY_OPENROUTER_BASE = 'https://openrouter.apify.actor/api/v1';
/** Direct OpenRouter, for local development with OPENROUTER_API_KEY. */
export const OPENROUTER_BASE = 'https://openrouter.ai/api/v1';

interface ChatResponse {
    model?: string;
    choices?: { message?: { content?: string | null } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
    error?: { message?: string };
}

/**
 * `jsonSchema` is either a complete `{ name, strict, schema }` format (as SELECTION_JSON_SCHEMA) or a bare
 * schema, wrapped as not strict: the select schema has a free `params` object, which strict mode rejects.
 */
function jsonSchemaFormat(request: LlmRequest): object {
    const given = request.jsonSchema as { schema?: unknown };
    return given.schema !== undefined ? given : { name: request.step, strict: false, schema: given };
}

const fail = (errorKind: LlmErrorKind, message: string): LlmResult => ({ ok: false, errorKind, message });

/**
 * LLM client over the OpenAI-compatible chat completions endpoint (contracts/compose.md).
 * Never throws: network, HTTP, timeout, credit and empty answers become an error result (FR-021).
 * Error messages carry status and provider text only, never the request.
 */
export function createOpenRouterClient(
    env: NodeJS.ProcessEnv = process.env,
    fetchFn: typeof fetch = globalThis.fetch,
): LlmClient {
    const direct = env.OPENROUTER_API_KEY;
    const base = direct ? OPENROUTER_BASE : APIFY_OPENROUTER_BASE;
    const token = direct ?? env.APIFY_TOKEN;

    return {
        async complete(request: LlmRequest): Promise<LlmResult> {
            if (!token)
                return fail('http', 'No APIFY_TOKEN or OPENROUTER_API_KEY: the language model cannot be called.');
            const body = {
                models: [PRIMARY_MODEL, FALLBACK_MODEL],
                messages: request.messages,
                max_tokens: request.maxOutputTokens,
                usage: { include: true },
                ...(request.jsonSchema
                    ? { response_format: { type: 'json_schema', json_schema: jsonSchemaFormat(request) } }
                    : {}),
            };
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), request.timeoutMs);
            try {
                let response: Response;
                try {
                    response = await fetchFn(`${base}/chat/completions`, {
                        method: 'POST',
                        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
                        body: JSON.stringify(body),
                        signal: controller.signal,
                    });
                } catch (err) {
                    if (controller.signal.aborted) return fail('timeout', `No answer within ${request.timeoutMs} ms.`);
                    return fail('network', err instanceof Error ? err.message : String(err));
                }
                let parsed: ChatResponse | undefined;
                try {
                    parsed = (await response.json()) as ChatResponse;
                } catch {
                    parsed = undefined;
                }
                if (!response.ok) {
                    const detail = parsed?.error?.message ? `: ${parsed.error.message.slice(0, 200)}` : '';
                    return fail(response.status === 402 ? 'credit' : 'http', `HTTP ${response.status}${detail}`);
                }
                const content = parsed?.choices?.[0]?.message?.content;
                if (typeof content !== 'string' || content.trim() === '') {
                    return fail('empty', 'The answer has no content.');
                }
                const usage = parsed?.usage ?? {};
                return {
                    ok: true,
                    content,
                    model: parsed?.model ?? PRIMARY_MODEL,
                    inputTokens: usage.prompt_tokens ?? 0,
                    outputTokens: usage.completion_tokens ?? 0,
                    ...(typeof usage.cost === 'number' ? { cost: usage.cost } : {}),
                };
            } catch (err) {
                if (controller.signal.aborted) return fail('timeout', `No answer within ${request.timeoutMs} ms.`);
                return fail('network', err instanceof Error ? err.message : String(err));
            } finally {
                clearTimeout(timer);
            }
        },
    };
}
