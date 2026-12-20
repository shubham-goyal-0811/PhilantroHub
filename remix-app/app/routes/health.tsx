import type { Route } from "./+types/health";
import { connectDb } from "~/lib/db.server";
import { NOINDEX } from "~/lib/seo";

export const meta = () => [{ title: "Health · PhilantroHub" }, NOINDEX];

export async function loader() {
  try {
    await connectDb();
    return Response.json({
      status: "ok",
      db: "connected",
    });
  } catch (err) {
    console.error("Health check failed:", err);
    return Response.json(
      {
        status: "error",
        db: "disconnected",
      },
      { status: 503 }
    );
  }
}

export default function Health({ loaderData }: Route.ComponentProps) {
  return (
    <main style={{ fontFamily: "monospace", padding: "2rem" }}>
      <h1>Health</h1>
      <pre>{JSON.stringify(loaderData, null, 2)}</pre>
    </main>
  );
}
