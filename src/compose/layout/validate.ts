import type { ResultStore } from '../../modules/store.js';
import { COMPOSE_CONFIG, DATA_TOOL } from '../config.js';
import { getParser } from '../openui/parser.js';
import { isTextArrayProp, isTextProp } from '../openui/text-props.js';
import type { LayoutError, LayoutValidation } from '../types.js';
import { DIGIT, extractPlaceholders, stripPlaceholders } from './placeholders.js';

interface AstNode {
    k: string;
    [field: string]: unknown;
}

interface ElementNode {
    type: 'element';
    typeName: string;
    props: Record<string, unknown>;
    statementId?: string;
}

const isAst = (v: unknown): v is AstNode =>
    typeof v === 'object' && v !== null && !Array.isArray(v) && typeof (v as AstNode).k === 'string';
const isElement = (v: unknown): v is ElementNode =>
    typeof v === 'object' && v !== null && (v as ElementNode).type === 'element';

/** Removes a Markdown code fence around the program, if any. */
export function normalizeProgram(program: string): string {
    const trimmed = program.trim();
    const fenced = /^```[a-z-]*\s*\n([\s\S]*?)\n?```$/.exec(trimmed);
    return (fenced?.[1] ?? trimmed).trim();
}

function listKeys(keys: string[]): string {
    const max = COMPOSE_CONFIG.MAX_KEYS_IN_MESSAGE;
    const shown = keys.slice(0, max).join(', ');
    return keys.length > max ? `${shown}, … (${keys.length - max} more)` : shown;
}

/**
 * Validates a layout program against the reduced library and the results of the run (FR-015, research R7):
 * syntax and components, allowed expressions, Query keys (O9), placeholders, digits in text, size.
 * Collects every error, each with what is allowed (FR-016).
 */
export function validateLayout(rawProgram: string, store: ResultStore): LayoutValidation {
    const program = normalizeProgram(rawProgram);
    const errors: LayoutError[] = [];
    const dataKeys = new Set<string>();
    const placeholders = new Set<string>();
    const numericKeys = new Set(store.numericKeys());
    const push = (code: LayoutError['code'], message: string, statementId?: string) =>
        errors.push({ code, message, ...(statementId ? { statementId } : {}) });

    if (program.length > COMPOSE_CONFIG.MAX_PROGRAM_CHARS) {
        push('too-large', `The program is too long: keep it under ${COMPOSE_CONFIG.MAX_PROGRAM_CHARS} characters.`);
    }

    const result = getParser().parse(program);
    const { meta } = result;
    if (meta.incomplete) {
        push('truncated', 'The program is incomplete (cut off or unbalanced): write a complete, shorter program.');
    }
    if (meta.statementCount > COMPOSE_CONFIG.MAX_STATEMENTS) {
        push(
            'too-large',
            `The program has ${meta.statementCount} statements: use at most ${COMPOSE_CONFIG.MAX_STATEMENTS}.`,
        );
    }
    for (const e of meta.errors) push('parse-error', e.message, e.statementId);
    for (const name of meta.unresolved) {
        push('unresolved-reference', `"${name}" is used but never defined: define it or remove the reference.`);
    }
    if (!result.root) push('missing-root', 'The program has no root: the first line must be root = Stack([...]).');

    if (result.mutationStatements.length > 0) {
        push('forbidden-expression', 'Mutation is not allowed: the report only reads data with Query.');
    }
    if (Object.keys(result.stateDeclarations ?? {}).length > 0) {
        push('forbidden-expression', '$variables are not allowed: the report has no state.');
    }

    // Query statements: only get_report_data with a literal, existing key (O9).
    const available = store.keys();
    for (const q of result.queryStatements) {
        const tool = q.toolAST as AstNode | null;
        if (!tool || tool.k !== 'Str' || tool.v !== DATA_TOOL) {
            push('invalid-query', `Query must call "${DATA_TOOL}".`, q.statementId);
            continue;
        }
        const args = q.argsAST as AstNode | null;
        const entries = args?.k === 'Obj' ? (args.entries as [string, AstNode][]) : [];
        const key =
            entries.length === 1 && entries[0]![0] === 'key' && entries[0]![1].k === 'Str'
                ? entries[0]![1].v
                : undefined;
        if (typeof key !== 'string') {
            push(
                'invalid-query',
                `Query arguments must be exactly {key: "<data key>"} with a literal key.`,
                q.statementId,
            );
            continue;
        }
        if (!store.has(key)) {
            push(
                'unknown-data-key',
                `Unknown data key "${key}". Available keys: ${listKeys(available)}.`,
                q.statementId,
            );
        } else dataKeys.add(key);
        const defaults = q.defaultsAST as AstNode | null;
        const emptyDefault =
            !defaults ||
            defaults.k === 'Null' ||
            (defaults.k === 'Arr' && (defaults.els as unknown[]).length === 0) ||
            (defaults.k === 'Obj' && (defaults.entries as unknown[]).length === 0);
        if (!emptyDefault) {
            push(
                'forbidden-expression',
                'Query defaults must be null, [] or {}: never write data values.',
                q.statementId,
            );
        }
        if (q.refreshAST) push('forbidden-expression', 'Query refresh intervals are not allowed.', q.statementId);
    }

    // Text: placeholders must be numeric keys; no digits outside them.
    const checkText = (text: string, where: string, statementId?: string) => {
        for (const key of extractPlaceholders(text)) {
            if (!store.has(key)) {
                push(
                    'unknown-placeholder',
                    `Unknown placeholder {{${key}}} in ${where}. Allowed placeholders: ${listKeys([...numericKeys])}.`,
                    statementId,
                );
            } else if (!numericKeys.has(key)) {
                push(
                    'non-numeric-placeholder',
                    `Placeholder {{${key}}} in ${where} is not a number. Allowed placeholders: ${listKeys([...numericKeys])}.`,
                    statementId,
                );
            } else placeholders.add(key);
        }
        if (DIGIT.test(stripPlaceholders(text))) {
            push(
                'digits-in-text',
                // The text is not quoted: it may be a scraped name copied by the composer (principle III).
                `${where} contains digits: write every number as a {{placeholder}}, and never copy names with digits into text.`,
                statementId,
            );
        }
    };

    // Expressions: only literals, components and Query data references (member access on a Query result).
    const checkAst = (node: AstNode, where: string, textMode: boolean, statementId?: string): void => {
        switch (node.k) {
            case 'Str':
                if (textMode) checkText(String(node.v), where, statementId);
                return;
            case 'Bool':
            case 'Null':
                return;
            case 'Arr':
                for (const el of node.els as AstNode[]) checkAst(el, where, textMode, statementId);
                return;
            case 'Obj':
                for (const [, v] of node.entries as [string, AstNode][]) checkAst(v, where, textMode, statementId);
                return;
            case 'Member': {
                let base: unknown = node;
                while (isAst(base) && base.k === 'Member') base = base.obj;
                if (isAst(base) && base.k === 'RuntimeRef' && base.refType === 'query') return;
                push(
                    'forbidden-expression',
                    `${where}: only fields of a Query result are allowed (e.g. q.name).`,
                    statementId,
                );
                return;
            }
            case 'RuntimeRef':
                if (node.refType === 'query') return;
                push('forbidden-expression', `${where}: reference "${String(node.n)}" is not allowed.`, statementId);
                return;
            case 'Num':
                push(
                    'forbidden-expression',
                    `${where}: number literals are not allowed; numbers come from data.`,
                    statementId,
                );
                return;
            default:
                push(
                    'forbidden-expression',
                    `${where}: ${describeAst(node)} is not allowed. Use only text, components and Query data fields; no operators, conditions, @functions or $variables.`,
                    statementId,
                );
        }
    };

    const visitValue = (value: unknown, component: string, prop: string, statementId?: string): void => {
        const where = `${component}.${prop}`;
        if (isElement(value)) return visitElement(value, statementId);
        if (isAst(value))
            return checkAst(value, where, isTextProp(component, prop) || isTextArrayProp(component, prop), statementId);
        if (Array.isArray(value)) {
            for (const item of value) {
                if (typeof item === 'string' && isTextArrayProp(component, prop)) checkText(item, where, statementId);
                else visitValue(item, component, prop, statementId);
            }
            return;
        }
        if (typeof value === 'string') {
            if (isTextProp(component, prop) || isTextArrayProp(component, prop)) checkText(value, where, statementId);
            return;
        }
        if (typeof value === 'number') {
            push(
                'forbidden-expression',
                `${where}: number literals are not allowed; numbers come from data.`,
                statementId,
            );
            return;
        }
        if (typeof value === 'object' && value !== null) {
            for (const v of Object.values(value)) visitValue(v, component, prop, statementId);
        }
    };

    const visitElement = (element: ElementNode, parentStatement?: string): void => {
        const statementId = element.statementId ?? parentStatement;
        for (const [prop, value] of Object.entries(element.props))
            visitValue(value, element.typeName, prop, statementId);
    };

    if (result.root) visitElement(result.root as unknown as ElementNode);

    if (errors.length > 0) return { ok: false, errors };
    return { ok: true, program, dataKeys: [...dataKeys].sort(), placeholders: [...placeholders].sort() };
}

function describeAst(node: AstNode): string {
    switch (node.k) {
        case 'BinOp':
            return `the operator "${String(node.op)}"`;
        case 'Ternary':
            return 'a condition (? :)';
        case 'Comp':
            return `the function @${String(node.name)}`;
        case 'StateRef':
            return `the variable ${String(node.n)}`;
        case 'Index':
            return 'an index access ([...])';
        default:
            return `the expression "${node.k}"`;
    }
}
