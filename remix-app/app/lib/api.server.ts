export const API_URL = (process.env.API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

export async function serverApi<T>(path: string, timeoutMs = 5000): Promise<T> {
    const res = await fetch(`${API_URL}/api/v1${path}`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new Error(`API ${path} answered ${res.status}`);
    return (await res.json()).data as T;
}

export function siteOrigin(request: Request) {
    const configured = process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL;
    return configured ? configured.replace(/\/+$/, "") : new URL(request.url).origin;
}
