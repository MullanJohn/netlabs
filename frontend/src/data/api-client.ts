// Shared HTTP core: apiFetch for the grading API, staticFetch for
// build-time JSON assets. Maps responses to typed ApiError kinds.

const API_BASE_URL =
    import.meta.env.PUBLIC_API_BASE_URL ?? "http://localhost:8080";

export type ApiErrorKind = "notFound" | "client" | "server" | "network";

export class ApiError extends Error {
    constructor(
        readonly kind: ApiErrorKind,
        readonly status?: number,
    ) {
        super(`API request failed (${kind}${status ? ` ${status}` : ""})`);
        this.name = "ApiError";
    }
}

export type LoadError = { message: string; retryable: boolean };

export function loadError(
    error: unknown,
    notFound: string,
    fallback: string,
): LoadError {
    if (error instanceof ApiError && error.kind === "notFound") {
        return { message: notFound, retryable: false };
    }
    return {
        message: transportErrorMessage(error) ?? fallback,
        retryable: true,
    };
}

export function transportErrorMessage(error: unknown): string | null {
    if (error instanceof ApiError) {
        if (error.kind === "network") {
            return "Couldn't reach the server. Please try again.";
        }
        if (error.kind === "server") {
            return "The server had a problem. Please try again.";
        }
    }
    return null;
}

type RequestOptions = {
    method?: "GET" | "POST";
    body?: unknown;
    signal?: AbortSignal;
};

type RetryPolicy = {
    attemptTimeoutsMs: readonly number[];
    backoffCapMs: number;
};

const GRADING_RETRY: RetryPolicy = {
    attemptTimeoutsMs: [10_000, 20_000],
    backoffCapMs: 600,
};
const STATIC_RETRY: RetryPolicy = {
    attemptTimeoutsMs: [10_000, 20_000, 30_000],
    backoffCapMs: 2_000,
};

const BACKOFF_BASE_MS = 300;

export function apiFetch<T>(
    path: string,
    options: RequestOptions = {},
): Promise<T> {
    return requestJson<T>(`${API_BASE_URL}${path}`, options, GRADING_RETRY);
}

export function staticFetch<T>(
    path: string,
    signal?: AbortSignal,
): Promise<T> {
    return requestJson<T>(path, { signal }, STATIC_RETRY);
}

async function requestJson<T>(
    url: string,
    options: RequestOptions,
    retry: RetryPolicy,
): Promise<T> {
    const { method = "GET", body, signal } = options;
    const init: RequestInit = {
        method,
        headers:
            body === undefined
                ? undefined
                : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
    };

    const attempts = retry.attemptTimeoutsMs.length;
    for (let attempt = 0; ; attempt++) {
        const controller = new AbortController();
        const abort = () => controller.abort();
        const timer = setTimeout(abort, retry.attemptTimeoutsMs[attempt]);
        signal?.addEventListener("abort", abort);
        let response: Response;
        let text: string;
        try {
            response = await fetch(url, { ...init, signal: controller.signal });
            text = await response.text();
        } catch (error) {
            if (signal?.aborted) throw error;
            if (attempt === attempts - 1) throw new ApiError("network");
            await sleep(
                Math.random() *
                    Math.min(
                        retry.backoffCapMs,
                        BACKOFF_BASE_MS * 2 ** attempt,
                    ),
                signal,
            );
            continue;
        } finally {
            clearTimeout(timer);
            signal?.removeEventListener("abort", abort);
        }
        if (response.status === 404) throw new ApiError("notFound", 404);
        if (!response.ok) {
            throw new ApiError(
                response.status >= 500 ? "server" : "client",
                response.status,
            );
        }
        return JSON.parse(text) as T;
    }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        const finish = () => {
            signal?.removeEventListener("abort", onAbort);
            resolve();
        };
        const onAbort = () => {
            clearTimeout(timer);
            reject(signal?.reason);
        };
        const timer = setTimeout(finish, ms);
        signal?.addEventListener("abort", onAbort, { once: true });
    });
}
