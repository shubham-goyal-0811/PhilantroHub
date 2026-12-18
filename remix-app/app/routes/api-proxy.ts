import type { Route } from "./+types/api-proxy";

// In production, forwards /api/* to the Express API so the browser only ever talks to
// one origin and the login cookies work. In development Vite's proxy handles it first.
const API_URL = (process.env.API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

async function forward(request: Request) {
  const { pathname, search } = new URL(request.url);
  const headers = new Headers(request.headers);
  for (const name of ["host", "connection", "content-length", "transfer-encoding", "expect"]) {
    headers.delete(name);
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}${pathname}${search}`, {
      method: request.method,
      headers,
      body: request.body,
      redirect: "manual",
      // Needed by Node to stream a request body, such as a document upload.
      duplex: "half",
    } as RequestInit);
  } catch (err) {
    console.error("API unreachable:", err);
    return Response.json(
      { statusCode: 502, data: null, message: "The service is unavailable right now", success: false },
      { status: 502 }
    );
  }

  // fetch has already decompressed the body, so these no longer describe it.
  const responseHeaders = new Headers(upstream.headers);
  for (const name of ["content-encoding", "content-length", "transfer-encoding", "connection"]) {
    responseHeaders.delete(name);
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

export const loader = ({ request }: Route.LoaderArgs) => forward(request);
export const action = ({ request }: Route.ActionArgs) => forward(request);
