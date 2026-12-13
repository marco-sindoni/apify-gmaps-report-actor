import type { LlmClient, LlmRequest, LlmResult } from '../../src/compose/llm/types.js';

export type Scripted =
    | string
    | { content: string; inputTokens?: number; outputTokens?: number; cost?: number; model?: string }
    | { error: 'network' | 'http' | 'timeout' | 'empty' | 'credit' };

/** LLM simulated with scripted answers; records every request (FR-026). */
export class FakeLlm implements LlmClient {
    readonly requests: LlmRequest[] = [];
    private readonly script: Scripted[];

    constructor(script: Scripted[] = []) {
        this.script = [...script];
    }

    async complete(request: LlmRequest): Promise<LlmResult> {
        this.requests.push(structuredClone(request));
        const next = this.script.shift();
        if (next === undefined) throw new Error(`FakeLlm: unexpected call #${this.requests.length} (${request.step})`);
        if (typeof next === 'string') {
            return { ok: true, content: next, model: 'fake/model', inputTokens: 1000, outputTokens: 100, cost: 0.0002 };
        }
        if ('error' in next) return { ok: false, errorKind: next.error, message: `simulated ${next.error}` };
        return {
            ok: true,
            content: next.content,
            model: next.model ?? 'fake/model',
            inputTokens: next.inputTokens ?? 1000,
            outputTokens: next.outputTokens ?? 100,
            ...(next.cost === undefined ? {} : { cost: next.cost }),
        };
    }

    steps(): string[] {
        return this.requests.map((r) => r.step);
    }

    get remaining(): number {
        return this.script.length;
    }
}

/** JSON answer of the select step. */
export const selection = (
    runs: { module: string; params?: object; as?: string }[],
    language = 'en',
    uncovered: { part: string; reason: string }[] = [],
): string => JSON.stringify({ runs: runs.map((r) => ({ params: {}, ...r })), language, uncovered });
