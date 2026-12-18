/** Calls the API and returns the response's `data`, or throws an Error carrying the HTTP status. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`/api/v1${path}`, { credentials: "include", ...init });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.success === false) {
        const err = new Error(data?.message || `Request failed (${res.status})`) as Error & { status?: number };
        err.status = res.status;
        throw err;
    }
    return data?.data as T;
}
