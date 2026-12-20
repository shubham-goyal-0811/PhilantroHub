import type { Route } from "./+types/view-more";
import { useEffect, useState } from "react";
import { data, Link } from "react-router";
import SiteNav from "~/components/SiteNav";
import { causeLabel, formatAmount, amountValue } from "~/lib/causes";
import { founderOf, ownerOf, DARPAN_SEARCH_URL, type Ngo, type Ticket } from "~/lib/types";
import { serverApi } from "~/lib/api.server";
import { ngoPath, NOINDEX, pageMeta, summarise } from "~/lib/seo";
import { useAutoRetry } from "~/lib/useAutoRetry";
import "~/styles/landing.css";
import "~/styles/detail.css";

const fmtDate = (d?: string) =>
    d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "";

// Offers of help go to the PhilantroHub team first, who then connect the donor with the NGO.
function offerMailto(teamEmail: string, ngo: Ngo, ticket?: Ticket) {
    const subject = ticket
        ? `Offer to help ${ngo.name}: ${ticket.cause}`
        : `Offer to help ${ngo.name}`;
    const body = [
        "Hello PhilantroHub,",
        "",
        ticket
            ? `I would like to help ${ngo.name} with their fundraising ticket "${ticket.cause}" (${formatAmount(ticket.amount)}).`
            : `I would like to support ${ngo.name}.`,
        "",
        "How I'd like to help (amount, goods or time): ",
        "My name: ",
        "My phone number: ",
        "",
        ticket ? `Ticket reference: ${ticket._id}` : `NGO reference: ${ngo._id}`,
    ].join("\r\n");
    return `mailto:${teamEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function loader({ params }: Route.LoaderArgs) {
    const { name } = params;
    try {
        const matches = await serverApi<Ngo[]>(`/ngo/getNgos?keyword=${encodeURIComponent(name)}`);
        const ngo = matches.find((n) => n.name === name) ?? null;
        if (!ngo) return data({ ngo, tickets: [], failed: false }, { status: 404 });
        const tickets = await serverApi<Ticket[]>(`/ticket/${ngo._id}/getTickets`);
        return data({ ngo, tickets, failed: false });
    } catch (err) {
        console.error("NGO page unavailable:", err);
        return data({ ngo: null, tickets: [], failed: true }, { status: 503 });
    }
}

export function meta({ params, loaderData, matches }: Route.MetaArgs) {
    const ngo = loaderData?.ngo;
    if (!ngo) return [{ title: `${loaderData?.failed ? params.name : "Not listed"} · PhilantroHub` }, NOINDEX];

    const origin = matches[0].loaderData?.origin;
    const path = ngoPath(ngo.name);
    const owner = ownerOf(ngo);
    const verified = owner?.verification?.status === "verified";
    return [
        ...pageMeta({
            title: `${ngo.name} · PhilantroHub`,
            description: summarise(ngo.description || `${ngo.name} on PhilantroHub: who runs it and what it is raising money for.`),
            path,
            image: ngo.logo || undefined,
            origin,
        }),
        {
            "script:ld+json": {
                "@context": "https://schema.org",
                "@graph": [
                    {
                        "@type": "NGO",
                        name: ngo.name,
                        description: ngo.description,
                        address: ngo.address,
                        logo: ngo.logo || undefined,
                        mainEntityOfPage: `${origin}${path}`,
                        identifier: verified && owner?.darpanId
                            ? { "@type": "PropertyValue", propertyID: "NGO Darpan ID", value: owner.darpanId }
                            : undefined,
                    },
                    {
                        "@type": "BreadcrumbList",
                        itemListElement: [
                            { "@type": "ListItem", position: 1, name: "Directory", item: `${origin}/ngo` },
                            { "@type": "ListItem", position: 2, name: ngo.name, item: `${origin}${path}` },
                        ],
                    },
                ],
            },
        },
    ];
}

export default function ViewMore({ loaderData, params }: Route.ComponentProps) {
    const { name } = params;
    const { ngo, tickets, failed } = loaderData;
    const gaveUp = useAutoRetry(failed);
    // Null until loaded, or if no admin account exists yet; the offer buttons stay hidden.
    const [teamEmail, setTeamEmail] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;
        fetch("/api/v1/users/team-contact")
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((d) => alive && setTeamEmail(d?.data?.email || null))
            .catch(() => {});
        return () => {
            alive = false;
        };
    }, []);

    if (!ngo) {
        return (
            <div className="ph ph-ngo">
                <SiteNav />
                <main className="ph-ngo-missing">
                    <h1 className="ph-ngo-name">{!failed ? "Not listed" : gaveUp ? "Unavailable" : "Loading"}</h1>
                    <p className="ph-ngo-lead">
                        {!failed
                            ? `No NGO called “${name}” is in the directory.`
                            : gaveUp
                              ? "The directory can't be reached right now. Please try again in a few minutes."
                              : "Reading the directory…"}
                    </p>
                    {(!failed || gaveUp) && <Link to="/ngo" className="ph-btn">Back to the directory</Link>}
                </main>
            </div>
        );
    }

    const initials = String(ngo.name || "?").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
    const total = tickets.reduce((s, t) => s + amountValue(t.amount), 0);
    const founder = founderOf(ngo);
    const owner = ownerOf(ngo);
    const verified = owner?.verification?.status === "verified";
    const longName = String(ngo.name).length > 16;

    return (
        <div className="ph ph-ngo">
            <SiteNav />
            <main>
                <section className="ph-ngo-head" aria-labelledby="ph-ngo-title">
                    <div className="ph-ngo-intro">
                        <p className="ph-ngo-crumb">
                            <Link to="/ngo">Directory</Link>
                            {ngo.category ? (
                                <> / <Link to={`/ngo?cause=${encodeURIComponent(ngo.category)}`}>{causeLabel(ngo.category)}</Link></>
                            ) : null}
                        </p>
                        <h1 id="ph-ngo-title" className={`ph-ngo-name ${longName ? "is-long" : ""}`}>{ngo.name}</h1>
                        <p className="ph-ngo-meta">
                            {causeLabel(ngo.category)}
                            {ngo.address ? <> in {ngo.address}</> : null}
                            {founder ? <>. Founded by {founder}.</> : "."}
                        </p>
                        {verified && (
                            <p className="ph-ngo-verified">
                                Checked by PhilantroHub against NGO Darpan{owner?.darpanId ? <> · ID {owner.darpanId}</> : null}
                                {" · "}<Link to="/#how-we-check">How we check NGOs</Link>
                            </p>
                        )}
                        {ngo.description ? <p className="ph-ngo-lead">{ngo.description}</p> : null}
                        {teamEmail ? (
                            <>
                                <a className="ph-btn" href={offerMailto(teamEmail, ngo)}>Offer to help</a>
                                <p className="ph-ngo-offer-note">
                                    Your offer comes to PhilantroHub first. We'll then connect you with {ngo.name}.
                                </p>
                            </>
                        ) : null}
                    </div>
                    <figure className="ph-ngo-logo">
                        {ngo.logo ? (
                            <img src={ngo.logo} alt={`${ngo.name} logo`} width="640" height="640" />
                        ) : (
                            <span aria-hidden="true" data-initials={initials} />
                        )}
                    </figure>
                </section>

                <section className="ph-ngo-tickets" aria-labelledby="ph-ngo-tickets-title">
                    <div className="ph-ngo-tickets-head">
                        <h2 id="ph-ngo-tickets-title" className="ph-ngo-h2">What they're raising for</h2>
                        {tickets.length > 0 ? (
                            <p className="ph-ngo-total">
                                {total ? `${formatAmount(total)} asked` : `${tickets.length} open`}
                                <span> across {tickets.length} ticket{tickets.length === 1 ? "" : "s"}</span>
                            </p>
                        ) : null}
                    </div>
                    {tickets.length === 0 ? (
                        <p className="ph-ngo-empty">
                            No open fundraising tickets right now.
                            {teamEmail ? <> <a href={offerMailto(teamEmail, ngo)}>Write to us</a> if you'd still like to help.</> : null}
                        </p>
                    ) : (
                        <ul className="ph-ngo-list">
                            {tickets.map((t) => (
                                <li key={t._id} className="ph-ngo-ticket">
                                    <p className="ph-ngo-amount">{formatAmount(t.amount)}</p>
                                    <div>
                                        <h3 className="ph-ngo-cause">{t.cause}</h3>
                                        <p className="ph-ngo-date" suppressHydrationWarning>
                                            Posted {fmtDate(t.createdAt)}
                                            {t.donor?.length ? ` · ${t.donor.length} backer${t.donor.length === 1 ? "" : "s"}` : ""}
                                        </p>
                                    </div>
                                    {teamEmail ? (
                                        <a className="ph-btn ph-btn-alt" href={offerMailto(teamEmail, ngo, t)}>Offer to help</a>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className="ph-ngo-contact" aria-labelledby="ph-ngo-contact-title">
                    <h2 id="ph-ngo-contact-title" className="ph-ngo-h2">About this NGO</h2>
                    <dl className="ph-ngo-facts">
                        {ngo.address ? (
                            <div><dt>Address</dt><dd>{ngo.address}</dd></div>
                        ) : null}
                        {founder ? (
                            <div><dt>Founded by</dt><dd>{founder}</dd></div>
                        ) : null}
                        {owner?.darpanId ? (
                            <div>
                                <dt>NGO Darpan ID</dt>
                                <dd>
                                    {owner.darpanId}{" "}
                                    <a href={DARPAN_SEARCH_URL} target="_blank" rel="noreferrer" className="ph-ngo-darpan">Look it up on NGO Darpan</a>
                                </dd>
                            </div>
                        ) : null}
                    </dl>
                </section>
            </main>

            <footer className="ph-ngo-foot">
                <Link to={ngo.category ? `/ngo?cause=${encodeURIComponent(ngo.category)}` : "/ngo"} className="ph-ngo-next">
                    More in {causeLabel(ngo.category).toLowerCase()}
                </Link>
                <Link to="/ngo" className="ph-link">Back to the full directory</Link>
            </footer>
        </div>
    );
}
