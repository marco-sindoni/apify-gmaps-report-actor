/** Chat message sent to the LLM. */
export interface LlmMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

export type LlmStep = 'select' | 'layout';

/** One LLM call (contracts/compose.md). */
export interface LlmRequest {
    step: LlmStep;
    messages: LlmMessage[];
    maxOutputTokens: number;
    /** Structured output for the select step. */
    jsonSchema?: object;
    timeoutMs: number;
}

export type LlmErrorKind = 'network' | 'http' | 'timeout' | 'empty' | 'credit';

export type LlmResult =
    | { ok: true; content: string; model: string; inputTokens: number; outputTokens: number; cost?: number }
    | { ok: false; errorKind: LlmErrorKind; message: string };

/** The only way the composer reaches an LLM: injected, so tests use a fake (FR-026). */
export interface LlmClient {
    complete(request: LlmRequest): Promise<LlmResult>;
}
