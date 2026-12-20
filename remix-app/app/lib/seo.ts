import type { MetaDescriptor } from "react-router";

const SHARE_IMAGE = "/landing/a-children-school-in-dharamkot-himachal-pradesh.jpg";

export const NOINDEX: MetaDescriptor = { name: "robots", content: "noindex" };

export const ngoPath = (name: string) => `/view-more/${encodeURIComponent(name)}`;

export function summarise(text: string, max = 155) {
    const clean = text.replace(/\s+/g, " ").trim();
    if (clean.length <= max) return clean;
    return `${clean.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

interface PageMeta {
    title: string;
    description: string;
    path: string;
    image?: string;
    origin?: string;
}

export function pageMeta({ title, description, path, image = SHARE_IMAGE, origin = "" }: PageMeta): MetaDescriptor[] {
    const url = `${origin}${path}`;
    return [
        { title },
        { name: "description", content: description },
        { tagName: "link", rel: "canonical", href: url },
        { property: "og:site_name", content: "PhilantroHub" },
        { property: "og:type", content: "website" },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:image", content: image.startsWith("/") ? `${origin}${image}` : image },
        { name: "twitter:card", content: "summary_large_image" },
    ];
}
