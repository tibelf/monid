import { type RunInput } from "@shared/core";

export const DEFAULT_OPENAI_FIT_PRICING_URL = "https://openai.fit/api/pricing";
export const DEFAULT_PRICING_SYNC_INTERVAL_SEC = 4 * 60 * 60; // 4 hours
export const DEFAULT_PRICING_SYNC_TIMEOUT_MS = 5000;
export const OPENAI_FIT_USD_TO_CNY = 7.3;
const MIN_VALID_CATALOG_MODELS = 5;

export type LiveCostResolution =
    | { status: "ok"; costCny: number }
    | { status: "unavailable"; reason: string }
    | { status: "fallback" };

export interface LivePricingProvider {
    resolveCost(
        provider: string,
        upstreamModel: string,
        nativeInput: RunInput,
    ): LiveCostResolution;
}

export interface PricingSyncStatus {
    enabled: boolean;
    url: string;
    interval_sec: number;
    has_snapshot: boolean;
    tracked_models: number;
    last_synced_at: string | null;
    last_error: string | null;
}

export interface OpenAiFitPricingCacheOptions {
    url?: string;
    intervalSec?: number;
    timeoutMs?: number;
    usdToCny?: number;
    fetch?: typeof globalThis.fetch;
}

interface PricingEntry {
    modelName: string;
    billingMode: string;
    billingExpr: string;
}

type TokenKind =
    | "num"
    | "str"
    | "ident"
    | "op"
    | "lparen"
    | "rparen"
    | "comma"
    | "qmark"
    | "colon"
    | "eof";

interface Token {
    kind: TokenKind;
    value: string;
}

function tokenize(expr: string): Token[] | null {
    const tokens: Token[] = [];
    let i = 0;
    while (i < expr.length) {
        const ch = expr[i];
        if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
            i++;
            continue;
        }
        if (ch === "(") {
            tokens.push({ kind: "lparen", value: ch });
            i++;
            continue;
        }
        if (ch === ")") {
            tokens.push({ kind: "rparen", value: ch });
            i++;
            continue;
        }
        if (ch === ",") {
            tokens.push({ kind: "comma", value: ch });
            i++;
            continue;
        }
        if (ch === "?") {
            tokens.push({ kind: "qmark", value: ch });
            i++;
            continue;
        }
        if (ch === ":") {
            tokens.push({ kind: "colon", value: ch });
            i++;
            continue;
        }
        const two = expr.slice(i, i + 2);
        if (
            two === "==" || two === "!=" || two === ">=" || two === "<=" ||
            two === "&&" || two === "||"
        ) {
            tokens.push({ kind: "op", value: two });
            i += 2;
            continue;
        }
        if (
            ch === "+" || ch === "-" || ch === "*" || ch === "/" ||
            ch === ">" || ch === "<"
        ) {
            tokens.push({ kind: "op", value: ch });
            i++;
            continue;
        }
        if (ch === '"' || ch === "'") {
            const quote = ch;
            i++;
            let s = "";
            while (i < expr.length && expr[i] !== quote) {
                if (expr[i] === "\\" && i + 1 < expr.length) {
                    i++;
                    s += expr[i];
                } else {
                    s += expr[i];
                }
                i++;
            }
            if (i >= expr.length || expr[i] !== quote) return null;
            i++;
            tokens.push({ kind: "str", value: s });
            continue;
        }
        if (
            (ch >= "0" && ch <= "9") ||
            (ch === "." && i + 1 < expr.length && expr[i + 1] >= "0" &&
                expr[i + 1] <= "9")
        ) {
            let num = "";
            while (
                i < expr.length &&
                ((expr[i] >= "0" && expr[i] <= "9") || expr[i] === ".")
            ) {
                num += expr[i++];
            }
            if (i < expr.length && (expr[i] === "e" || expr[i] === "E")) {
                num += expr[i++];
                if (i < expr.length && (expr[i] === "+" || expr[i] === "-")) {
                    num += expr[i++];
                }
                while (i < expr.length && expr[i] >= "0" && expr[i] <= "9") {
                    num += expr[i++];
                }
            }
            if (!Number.isFinite(Number(num))) return null;
            tokens.push({ kind: "num", value: num });
            continue;
        }
        if (
            (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z") || ch === "_"
        ) {
            let id = "";
            while (
                i < expr.length &&
                ((expr[i] >= "a" && expr[i] <= "z") ||
                    (expr[i] >= "A" && expr[i] <= "Z") ||
                    (expr[i] >= "0" && expr[i] <= "9") || expr[i] === "_")
            ) {
                id += expr[i++];
            }
            tokens.push({ kind: "ident", value: id });
            continue;
        }
        // Reject any unexpected characters (semicolons, brackets, braces, dot, =)
        return null;
    }
    tokens.push({ kind: "eof", value: "" });
    return tokens;
}

type ExprVal = number | string | boolean;

class SafeExprParser {
    private pos = 0;

    constructor(
        private readonly tokens: Token[],
        private readonly vars: Record<string, string | number>,
    ) {}

    private peek(): Token {
        return this.tokens[this.pos];
    }

    private consume(): Token {
        return this.tokens[this.pos++];
    }

    private expect(kind: TokenKind): Token {
        const tok = this.consume();
        if (tok.kind !== kind) {
            throw new Error(`expected ${kind}, got ${tok.kind}`);
        }
        return tok;
    }

    parse(): ExprVal {
        const val = this.parseTernary();
        if (this.peek().kind !== "eof") {
            throw new Error(`unexpected token ${this.peek().value}`);
        }
        return val;
    }

    private parseTernary(): ExprVal {
        const cond = this.parseOr();
        if (this.peek().kind === "qmark") {
            this.consume();
            const truthy = Boolean(cond);
            if (truthy) {
                const whenTrue = this.parseTernary();
                this.expect("colon");
                this.skipTernary();
                return whenTrue;
            }
            this.skipTernary();
            this.expect("colon");
            return this.parseTernary();
        }
        return cond;
    }

    private skipTernary(): void {
        let depth = 0;
        let ternaryDepth = 0;
        while (this.pos < this.tokens.length) {
            const tok = this.peek();
            if (tok.kind === "eof") break;
            if (tok.kind === "lparen") {
                depth++;
                this.consume();
                continue;
            }
            if (tok.kind === "rparen") {
                if (depth === 0) break;
                depth--;
                this.consume();
                continue;
            }
            if (depth === 0 && tok.kind === "qmark") {
                ternaryDepth++;
                this.consume();
                continue;
            }
            if (depth === 0 && tok.kind === "colon") {
                if (ternaryDepth === 0) break;
                ternaryDepth--;
                this.consume();
                continue;
            }
            if (depth === 0 && ternaryDepth === 0 && tok.kind === "comma") {
                break;
            }
            this.consume();
        }
    }

    private parseOr(): ExprVal {
        let left = this.parseAnd();
        while (this.peek().kind === "op" && this.peek().value === "||") {
            this.consume();
            const right = this.parseAnd();
            left = Boolean(left) || Boolean(right);
        }
        return left;
    }

    private parseAnd(): ExprVal {
        let left = this.parseEquality();
        while (this.peek().kind === "op" && this.peek().value === "&&") {
            this.consume();
            const right = this.parseEquality();
            left = Boolean(left) && Boolean(right);
        }
        return left;
    }

    private parseEquality(): ExprVal {
        let left = this.parseComparison();
        while (
            this.peek().kind === "op" &&
            (this.peek().value === "==" || this.peek().value === "!=")
        ) {
            const op = this.consume().value;
            const right = this.parseComparison();
            left = op === "==" ? left === right : left !== right;
        }
        return left;
    }

    private parseComparison(): ExprVal {
        let left = this.parseAdditive();
        while (
            this.peek().kind === "op" &&
            (this.peek().value === "<" || this.peek().value === "<=" ||
                this.peek().value === ">" || this.peek().value === ">=")
        ) {
            const op = this.consume().value;
            const right = this.parseAdditive();
            const l = Number(left);
            const r = Number(right);
            if (!Number.isFinite(l) || !Number.isFinite(r)) {
                throw new Error("non-numeric comparison");
            }
            if (op === "<") left = l < r;
            else if (op === "<=") left = l <= r;
            else if (op === ">") left = l > r;
            else left = l >= r;
        }
        return left;
    }

    private parseAdditive(): ExprVal {
        let left = this.parseMultiplicative();
        while (
            this.peek().kind === "op" &&
            (this.peek().value === "+" || this.peek().value === "-")
        ) {
            const op = this.consume().value;
            const right = this.parseMultiplicative();
            const l = Number(left);
            const r = Number(right);
            if (!Number.isFinite(l) || !Number.isFinite(r)) {
                throw new Error("non-numeric arithmetic");
            }
            left = op === "+" ? l + r : l - r;
        }
        return left;
    }

    private parseMultiplicative(): ExprVal {
        let left = this.parseUnary();
        while (
            this.peek().kind === "op" &&
            (this.peek().value === "*" || this.peek().value === "/")
        ) {
            const op = this.consume().value;
            const right = this.parseUnary();
            const l = Number(left);
            const r = Number(right);
            if (!Number.isFinite(l) || !Number.isFinite(r)) {
                throw new Error("non-numeric arithmetic");
            }
            if (op === "/") {
                if (r === 0) throw new Error("division by zero");
                left = l / r;
            } else {
                left = l * r;
            }
        }
        return left;
    }

    private parseUnary(): ExprVal {
        if (
            this.peek().kind === "op" &&
            (this.peek().value === "-" || this.peek().value === "+")
        ) {
            const op = this.consume().value;
            const val = Number(this.parseUnary());
            if (!Number.isFinite(val)) throw new Error("non-numeric unary");
            return op === "-" ? -val : val;
        }
        return this.parsePrimary();
    }

    private parsePrimary(): ExprVal {
        const tok = this.peek();
        if (tok.kind === "num") {
            this.consume();
            return Number(tok.value);
        }
        if (tok.kind === "str") {
            this.consume();
            return tok.value;
        }
        if (tok.kind === "lparen") {
            this.consume();
            const val = this.parseTernary();
            this.expect("rparen");
            return val;
        }
        if (tok.kind === "ident") {
            this.consume();
            if (tok.value === "true") return true;
            if (tok.value === "false") return false;
            if (tok.value === "u") {
                this.expect("lparen");
                const keyTok = this.expect("str");
                this.expect("rparen");
                if (!(keyTok.value in this.vars)) {
                    throw new Error(`unknown billing var ${keyTok.value}`);
                }
                return this.vars[keyTok.value];
            }
            if (tok.value === "tier") {
                this.expect("lparen");
                this.parseTernary(); // tier label (ignored for cost)
                this.expect("comma");
                const amount = this.parseTernary();
                this.expect("rparen");
                const n = Number(amount);
                if (!Number.isFinite(n)) {
                    throw new Error("non-numeric tier amount");
                }
                return n;
            }
            throw new Error(`disallowed identifier ${tok.value}`);
        }
        throw new Error(`unexpected token ${tok.kind}:${tok.value}`);
    }
}

/**
 * Safely evaluate an openai.fit `billing_expr` (e.g. `tier("按次", 1.0054)` or
 * ternary resolution/seconds formulas) without eval or dynamic code execution.
 * Returns the USD cost, or null if the expression is invalid/unsupported.
 */
export function evaluateBillingExpr(
    expr: string,
    vars: Record<string, string | number>,
): number | null {
    const trimmed = expr.trim();
    if (trimmed === "") return null;
    const tokens = tokenize(trimmed);
    if (!tokens) return null;
    try {
        const parser = new SafeExprParser(tokens, vars);
        const result = parser.parse();
        if (
            typeof result !== "number" || !Number.isFinite(result) || result < 0
        ) {
            return null;
        }
        return result;
    } catch {
        return null;
    }
}

const ARK_DIMS: Record<string, Record<string, [number, number]>> = {
    "480p": {
        "16:9": [864, 496],
        "4:3": [752, 560],
        "1:1": [640, 640],
        "3:4": [560, 752],
        "9:16": [496, 864],
        "21:9": [992, 432],
    },
    "720p": {
        "16:9": [1280, 720],
        "4:3": [1112, 834],
        "1:1": [960, 960],
        "3:4": [834, 1112],
        "9:16": [720, 1280],
        "21:9": [1470, 630],
    },
    "1080p": {
        "16:9": [1920, 1080],
        "4:3": [1664, 1248],
        "1:1": [1440, 1440],
        "3:4": [1248, 1664],
        "9:16": [1080, 1920],
        "21:9": [2206, 946],
    },
};

export function buildOpenAiFitBillingVars(
    nativeInput: RunInput,
): Record<string, string | number> {
    const body = (nativeInput.body ?? {}) as Record<string, unknown>;
    const resolution = String(body.resolution ?? "720p").trim().toLowerCase();
    const rawSeconds = Number(body.seconds ?? 5);
    const baseSec = rawSeconds === -1
        ? 30
        : (Number.isFinite(rawSeconds) && rawSeconds > 0 ? rawSeconds : 5);
    const hasVideo = Array.isArray(body.video_urls) &&
        body.video_urls.length > 0;
    const billedSeconds = hasVideo ? Math.ceil(baseSec * 5 / 3) : baseSec;
    const inputImages = Array.isArray(body.image_urls)
        ? body.image_urls.length
        : 0;

    const rawRatio = String(body.ratio ?? "16:9").trim();
    const ratio = (rawRatio === "adaptive" || rawRatio === "auto")
        ? "16:9"
        : rawRatio;
    const resDims = ARK_DIMS[resolution] ?? ARK_DIMS["720p"];
    const size = resDims[ratio] ?? resDims["16:9"];
    const tokenSec = hasVideo ? baseSec * 5 / 3 : baseSec;
    const tokens = Math.round(size[0] * size[1] * 24 * tokenSec / 1024);

    return {
        resolution,
        seconds: baseSec,
        billed_seconds: billedSeconds,
        video_input: hasVideo ? "video" : "none",
        video_seconds: hasVideo ? 15 : 0,
        input_images: inputImages,
        tokens,
    };
}

export class OpenAiFitPricingCache implements LivePricingProvider {
    private readonly url: string;
    private readonly intervalSec: number;
    private readonly timeoutMs: number;
    private readonly usdToCny: number;
    private readonly doFetch: typeof globalThis.fetch;

    private entries = new Map<string, PricingEntry>();
    private hasSnapshot = false;
    private lastSyncedAt: string | null = null;
    private lastError: string | null = null;
    private timerId: ReturnType<typeof setInterval> | undefined;

    constructor(opts: OpenAiFitPricingCacheOptions = {}) {
        this.url = (opts.url ?? DEFAULT_OPENAI_FIT_PRICING_URL).trim();
        this.intervalSec = opts.intervalSec && opts.intervalSec > 0
            ? opts.intervalSec
            : DEFAULT_PRICING_SYNC_INTERVAL_SEC;
        this.timeoutMs = opts.timeoutMs && opts.timeoutMs > 0
            ? opts.timeoutMs
            : DEFAULT_PRICING_SYNC_TIMEOUT_MS;
        this.usdToCny = opts.usdToCny && opts.usdToCny > 0
            ? opts.usdToCny
            : OPENAI_FIT_USD_TO_CNY;
        this.doFetch = opts.fetch ?? globalThis.fetch;
    }

    async refresh(): Promise<boolean> {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        try {
            const resp = await this.doFetch(this.url, {
                method: "GET",
                headers: { accept: "application/json" },
                signal: controller.signal,
            });
            if (!resp.ok) {
                throw new Error(`HTTP ${resp.status}`);
            }
            const payload = await resp.json() as
                | { data?: unknown }
                | unknown[];
            const items = Array.isArray(payload)
                ? payload
                : (Array.isArray(payload?.data) ? payload.data : null);
            if (!items) {
                throw new Error("pricing response missing data array");
            }
            const next = new Map<string, PricingEntry>();
            for (const raw of items) {
                if (!raw || typeof raw !== "object") continue;
                const rec = raw as Record<string, unknown>;
                const modelName = typeof rec.model_name === "string"
                    ? rec.model_name.trim()
                    : "";
                if (modelName === "") continue;
                next.set(modelName, {
                    modelName,
                    billingMode: typeof rec.billing_mode === "string"
                        ? rec.billing_mode
                        : "",
                    billingExpr: typeof rec.billing_expr === "string"
                        ? rec.billing_expr
                        : "",
                });
            }
            if (next.size < MIN_VALID_CATALOG_MODELS) {
                throw new Error(
                    `pricing catalog unexpectedly small (${next.size} models)`,
                );
            }
            this.entries = next;
            this.hasSnapshot = true;
            this.lastSyncedAt = new Date().toISOString();
            this.lastError = null;
            return true;
        } catch (err) {
            this.lastError = err instanceof Error ? err.message : String(err);
            return false;
        } finally {
            clearTimeout(timer);
        }
    }

    async startAutoRefresh(): Promise<void> {
        await this.refresh();
        this.stopAutoRefresh();
        const timer = setInterval(() => {
            void this.refresh().then((ok) => {
                if (ok) {
                    console.log(
                        `[monid-pricing] refreshed openai.fit pricing (${this.entries.size} models)`,
                    );
                } else {
                    console.warn(
                        `[monid-pricing] refresh failed, keeping previous snapshot: ${this.lastError}`,
                    );
                }
            });
        }, this.intervalSec * 1000);
        this.timerId = timer;
        if (typeof Deno !== "undefined" && typeof Deno.unrefTimer === "function") {
            Deno.unrefTimer(timer);
        }
    }

    stopAutoRefresh(): void {
        if (this.timerId !== undefined) {
            clearInterval(this.timerId);
            this.timerId = undefined;
        }
    }

    resolveCost(
        provider: string,
        upstreamModel: string,
        nativeInput: RunInput,
    ): LiveCostResolution {
        if (provider !== "openai-fit" || !this.hasSnapshot) {
            return { status: "fallback" };
        }
        const entry = this.entries.get(upstreamModel);
        if (!entry) {
            return {
                status: "unavailable",
                reason: "model not present in live openai.fit pricing catalog",
            };
        }
        if (entry.billingExpr.trim() === "") {
            return { status: "fallback" };
        }
        const vars = buildOpenAiFitBillingVars(nativeInput);
        const usd = evaluateBillingExpr(entry.billingExpr, vars);
        if (usd === null) {
            return { status: "fallback" };
        }
        return {
            status: "ok",
            costCny: Number((usd * this.usdToCny).toFixed(4)),
        };
    }

    getStatus(): PricingSyncStatus {
        return {
            enabled: true,
            url: this.url,
            interval_sec: this.intervalSec,
            has_snapshot: this.hasSnapshot,
            tracked_models: this.entries.size,
            last_synced_at: this.lastSyncedAt,
            last_error: this.lastError,
        };
    }
}
