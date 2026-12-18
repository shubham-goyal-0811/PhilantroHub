import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router";
import SiteNav from "~/components/SiteNav";
import { CAUSES, causeLabel, formatAmount, amountValue } from "~/lib/causes";
import { ngoIdOf, ownerOf, type Ngo, type Ticket } from "~/lib/types";
import "~/styles/landing.css";
import "~/styles/directory.css";

// The NGO directory: every listed NGO, filterable by cause and searchable, with
// each NGO's open fundraising tickets summarised beside it.
export function meta() {
    return [{ title: "NGO directory · PhilantroHub" }];
}

export default function Part1() {
    const [params, setParams] = useSearchParams();
    const cause = params.get("cause") || "";
    const query = params.get("q") || "";

    const [ngos, setNgos] = useState<Ngo[] | null>(null); // null = loading
    const [failed, setFailed] = useState(false);
    const [tickets, setTickets] = useState<Ticket[] | null>(null); // null = loading or unavailable

    useEffect(() => {
        let alive = true;
        fetch("/api/v1/ngo/getNgos", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((d) => alive && setNgos(Array.isArray(d?.data) ? d.data : []))
            .catch(() => {
                if (!alive) return;
                setFailed(true);
                setNgos([]);
            });
        fetch("/api/v1/ticket/getTickets", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((d) => alive && setTickets(Array.isArray(d?.data) ? d.data : []))
            .catch(() => {}); // the directory still works without ticket totals
        return () => {
            alive = false;
        };
    }, []);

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
    if (ngos === null) {
        body = <p className="ph-dir-state">Reading the directory…</p>;
    } else if (failed) {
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
                <Link to="/login/signup" className="ph-btn">List the first one</Link>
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
                    <p>Register with your identity proof, choose your cause, and post your first fundraising ticket.</p>
                    <Link to="/login/signup" className="ph-btn ph-btn-dark">List your NGO</Link>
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
                    <Link to={`/view-more/${encodeURIComponent(ngo.name)}`} state={{ ngo }}>{ngo.name}</Link>
                </h2>
                <p className="ph-dir-meta">
                    {causeLabel(ngo.category)}
                    {ngo.address ? <> · {ngo.address}</> : null}
                    {ownerOf(ngo)?.verification?.status === "verified" ? (
                        <span className="ph-dir-verified"> · Verified on NGO Darpan</span>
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
                <Link className="ph-link" to={`/view-more/${encodeURIComponent(ngo.name)}`} state={{ ngo }}>
                    View NGO
                </Link>
            </div>
        </li>
    );
}
