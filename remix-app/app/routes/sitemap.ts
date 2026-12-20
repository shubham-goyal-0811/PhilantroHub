import type { Route } from "./+types/sitemap";
import { serverApi, siteOrigin } from "~/lib/api.server";
import { ngoPath } from "~/lib/seo";
import type { Ngo } from "~/lib/types";

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&apos;", '"': "&quot;" };
const escapeXml = (s: string) => s.replace(/[&<>'"]/g, (c) => ENTITIES[c]);

export async function loader({ request }: Route.LoaderArgs) {
    let ngos: Ngo[];
    try {
        ngos = await serverApi<Ngo[]>("/ngo/getNgos", 60_000);
    } catch (err) {
        console.error("Sitemap unavailable:", err);
        return new Response("Temporarily unavailable", { status: 503, headers: { "Retry-After": "120" } });
    }
    const origin = siteOrigin(request);
    const paths = ["/", "/ngo", "/login/signup", ...ngos.map((n) => ngoPath(n.name))];
    const urls = paths.map((p) => `  <url><loc>${escapeXml(origin + p)}</loc></url>`).join("\n");
    return new Response(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        { headers: { "Content-Type": "application/xml; charset=utf-8" } }
    );
}
