import type { Route } from "./+types/robots";
import { siteOrigin } from "~/lib/api.server";

export function loader({ request }: Route.LoaderArgs) {
    return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${siteOrigin(request)}/sitemap.xml\n`, {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
}
