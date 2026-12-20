import type { Route } from "./+types/ngo";
import { useMemo, type CSSProperties } from "react";
import { data, Link, useSearchParams, type ShouldRevalidateFunctionArgs } from "react-router";
import SiteNav from "~/components/SiteNav";
import { CAUSES, causeLabel, formatAmount, amountValue } from "~/lib/causes";
import { ngoIdOf, ownerOf, type Ngo, type Ticket } from "~/lib/types";
import { serverApi } from "~/lib/api.server";
import { ngoPath, pageMeta } from "~/lib/seo";
import { useAutoRetry } from "~/lib/useAutoRetry";
import ListNgoLink from "~/components/ListNgoLink";
import "~/styles/landing.css";
import "~/styles/directory.css";

// The NGO directory: every listed NGO, filterable by cause and searchable, with
// each NGO's open fundraising tickets summarised beside it.
export async function loader() {
    const [ngos, tickets] = await Promise.all([
        serverApi<Ngo[]>("/ngo/getNgos").catch((err) => {
            console.error("Directory unavailable:", err);
            return null;
        }),
        serverApi<Ticket[]>("/ticket/getTickets").catch(() => null),
    ]);
    return data(
        {
            ngos,
            tickets: tickets?.map((t): Ticket => ({ _id: t._id, ngo: ngoIdOf(t), amount: t.amount, cause: t.cause })) ?? null,
        },
        { status: ngos ? 200 : 503 }
    );
}

export function shouldRevalidate({ currentUrl, nextUrl, defaultShouldRevalidate }: ShouldRevalidateFunctionArgs) {
    return currentUrl.search === nextUrl.search && defaultShouldRevalidate;
}

export function meta({ matches }: Route.MetaArgs) {
    return pageMeta({
        title: "NGO directory · PhilantroHub",
        description: "Browse every NGO on PhilantroHub by cause, name or place. See who runs each one, where it works and what it is raising money for.",
        path: "/ngo",
        origin: matches[0].loaderData?.origin,
    });
}

export default function Part1({ loaderData }: Route.ComponentProps) {
    const { ngos, tickets } = loaderData;
    const failed = useAutoRetry(ngos === null);
    const [params, setParams] = useSearchParams();
    const cause = params.get("cause") || "";
    const query = params.get("q") || "";

    const ticketsByNgo = useMemo(() => {
        const map: Record<string, Ticket[]> = {};
        (tickets || []).forEach((t) => {
            const id = ngoIdOf(t);
            if (!id) return;
            (map[id] = map[id] || []).push(t);
        });
        return map;
    }, [tickets]);

    const counts = useMemo(() => {
        const c: Record<string, number> = {};
        (ngos || []).forEach((n) => (c[n.category || ""] = (c[n.category || ""] || 0) + 1));
        return c;
    }, [ngos]);

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (ngos || []).filter((n) => {
            if (cause && n.category !== cause) return false;
            if (!q) return true;
            return [n.name, n.description, n.address, causeLabel(n.category)]
                .some((f) => String(f || "").toLowerCase().includes(q));
        });
    }, [ngos, cause, query]);

    const update = (key: string, value: string) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next, { replace: true });
    };

    const openTickets = tickets ? tickets.length : null;

    let body;
    if (ngos === null && !failed) {
        body = <p className="ph-dir-state">Reading the directory…</p>;
    } else if (ngos === null) {
        body = (
            <div className="ph-dir-state">
                <p>The directory can't be reached right now.</p>
                <button type="button" className="ph-btn" onClick={() => window.location.reload()}>Try again</button>
            </div>
        );
    } else if (ngos.length === 0) {
        body = (
            <div className="ph-dir-state">
                <p>No NGO has listed itself yet.</p>
                <ListNgoLink className="ph-btn" />
            </div>
        );
    } else if (shown.length === 0) {
        body = (
            <div className="ph-dir-state">
                <p>
                    Nothing matches
                    {query ? <> “{query}”</> : null}
                    {cause ? <> under {causeLabel(cause).toLowerCase()}</> : null}.
                </p>
                <button type="button" className="ph-btn ph-btn-alt" onClick={() => setParams({}, { replace: true })}>
                    Show every NGO
                </button>
            </div>
        );
    } else {
        body = (
            <ul className="ph-dir-list">
                {shown.map((n, i) => (
                    <NgoRow key={n._id} ngo={n} tickets={tickets ? ticketsByNgo[n._id] || [] : null} index={i} />
                ))}
            </ul>
        );
    }

    return (
        <div className="ph ph-dir">
            <SiteNav />
            <main>
                <section className="ph-dir-head" aria-labelledby="ph-dir-title">
                    <div className="ph-dir-intro">
                        <h1 id="ph-dir-title" className="ph-dir-title">The directory</h1>
                        <p className="ph-dir-lead">
                            Every NGO on PhilantroHub, newest first. Pick a cause, search by name or place,
                            and open one to see who runs it and what it is raising money for.
                        </p>
                    </div>
                    <div className="ph-dir-search">
                        <label htmlFor="ph-dir-q">Search the directory</label>
                        <input
                            id="ph-dir-q"
                            type="search"
                            placeholder="Name, town or what they do"
                            value={query}
                            onChange={(e) => update("q", e.target.value)}
                        />
                        <p className="ph-dir-count" aria-live="polite">
                            {ngos === null
                                ? "Counting…"
                                : `${shown.length} of ${ngos.length} NGO${ngos.length === 1 ? "" : "s"}`}
                            {openTickets !== null && ngos?.length ? ` · ${openTickets} open ticket${openTickets === 1 ? "" : "s"}` : ""}
                        </p>
                    </div>
                </section>

                <div className="ph-dir-causes" role="group" aria-label="Filter by cause">
                    <button type="button" aria-pressed={!cause} onClick={() => update("cause", "")}>
                        All causes{ngos ? <span>{ngos.length}</span> : null}
                    </button>
                    {CAUSES.map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            aria-pressed={cause === value}
                            className={counts[value] ? "" : "is-empty"}
                            onClick={() => update("cause", cause === value ? "" : value)}
                        >
                            {label}
                            {counts[value] ? <span>{counts[value]}</span> : null}
                        </button>
                    ))}
                </div>

                <section className="ph-dir-results" aria-label="NGOs">{body}</section>
            </main>

            <footer className="ph-dir-foot">
                <h2 className="ph-dir-foot-title">Run an NGO? List it here</h2>
                <div>
                    <p>Register with your NGO Darpan ID and documents, choose your cause, and post your first fundraising ticket.</p>
                    <ListNgoLink className="ph-btn ph-btn-dark" />
                </div>
            </footer>
        </div>
    );
}

function NgoRow({ ngo, tickets, index }: { ngo: Ngo; tickets: Ticket[] | null; index: number }) {
    const initials = String(ngo.name || "?")
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase();
    const total = (tickets || []).reduce((s: number, t) => s + amountValue(t.amount), 0);
    const latest = tickets?.[0];

    return (
        <li className="ph-dir-row" style={{ "--i": Math.min(index, 8) } as CSSProperties}>
            <figure className="ph-dir-logo">
                {ngo.logo ? (
                    <img src={ngo.logo} alt={`${ngo.name} logo`} loading="lazy" decoding="async" width="160" height="160" />
                ) : (
                    <span aria-hidden="true" data-initials={initials} />
                )}
            </figure>
            <div className="ph-dir-main">
                <h2 className="ph-dir-name">
                    <Link to={ngoPath(ngo.name)}>{ngo.name}</Link>
                </h2>
                <p className="ph-dir-meta">
                    {causeLabel(ngo.category)}
                    {ngo.address ? <> · {ngo.address}</> : null}
                    {ownerOf(ngo)?.verification?.status === "verified" ? (
                        <span className="ph-dir-verified"> · Checked against NGO Darpan</span>
                    ) : null}
                </p>
                {ngo.description ? <p className="ph-dir-desc">{ngo.description}</p> : null}
            </div>
            <div className="ph-dir-ask">
                {tickets === null ? null : tickets.length === 0 ? (
                    <p className="ph-dir-none">No open tickets</p>
                ) : (
                    <>
                        <p className="ph-dir-total">{total ? formatAmount(total) : `${tickets.length} open`}</p>
                        <p className="ph-dir-asknote">
                            asked across {tickets.length} ticket{tickets.length === 1 ? "" : "s"}
                            {latest?.cause ? <>, latest: {latest.cause}</> : null}
                        </p>
                    </>
                )}
                <Link className="ph-link" to={ngoPath(ngo.name)}>
                    View NGO
                </Link>
            </div>
        </li>
    );
}
