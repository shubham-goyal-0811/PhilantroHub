import { useEffect, useState } from "react";
import { useLocation, useParams, Link } from "react-router";
import SiteNav from "~/components/SiteNav";
import { causeLabel, formatAmount, amountValue } from "~/lib/causes";
import { founderOf, ownerOf, DARPAN_SEARCH_URL, type Ngo, type Ticket } from "~/lib/types";
import "~/styles/landing.css";
import "~/styles/detail.css";

const fmtDate = (d?: string) =>
    d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";

function mailto(ngo: Ngo, ticket?: Ticket) {
    const subject = ticket
        ? `About your ticket: ${ticket.cause}`
        : `Supporting ${ngo.name}`;
    const body = ticket
        ? `Hello ${ngo.name},\n\nI found your fundraising ticket "${ticket.cause}" (${formatAmount(ticket.amount)}) on PhilantroHub and would like to help. How can I contribute?\n\nThank you,\n`
        : `Hello ${ngo.name},\n\nI found you on PhilantroHub and would like to support your work. How can I help?\n\nThank you,\n`;
    return `mailto:${ngo.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function meta({ params }: { params: { name?: string } }) {
    return [{ title: `${params.name || "NGO"} · PhilantroHub` }];
}

export default function ViewMore() {
    const location = useLocation();
    const { name } = useParams();
    // Router state is lost on refresh or when the link is shared, so fall back to
    // looking the NGO up by the name in the URL.
    const [ngo, setNgo] = useState<Ngo | null>(location.state?.ngo || null);
    const [missing, setMissing] = useState(false);
    const [tickets, setTickets] = useState<Ticket[] | null>(null);

    useEffect(() => {
        if (ngo) return;
        let alive = true;
        fetch(`/api/v1/ngo/getNgos?keyword=${encodeURIComponent(name || "")}`, { credentials: "include" })
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((d) => {
                if (!alive) return;
                const found = (d?.data || []).find((n: Ngo) => n.name === name);
                found ? setNgo(found) : setMissing(true);
            })
            .catch(() => alive && setMissing(true));
        return () => {
            alive = false;
        };
    }, [ngo, name]);

    useEffect(() => {
        if (!ngo?._id) return;
        let alive = true;
        fetch(`/api/v1/ticket/${ngo._id}/getTickets`, { credentials: "include" })
            .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
            .then((d) => alive && setTickets(Array.isArray(d?.data) ? d.data : []))
            .catch(() => alive && setTickets([]));
        return () => {
            alive = false;
        };
    }, [ngo?._id]);

    useEffect(() => {
        if (ngo) document.title = `${ngo.name} · PhilantroHub`;
    }, [ngo]);

    if (!ngo) {
        return (
            <div className="ph ph-ngo">
                <SiteNav />
                <main className="ph-ngo-missing">
                    <h1 className="ph-ngo-name">{missing ? "Not listed" : "Loading"}</h1>
                    <p className="ph-ngo-lead">
                        {missing ? `No NGO called “${name}” is in the directory.` : "Reading the directory…"}
                    </p>
                    {missing && <Link to="/ngo" className="ph-btn">Back to the directory</Link>}
                </main>
            </div>
        );
    }

    const initials = String(ngo.name || "?").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
    const total = (tickets || []).reduce((s, t) => s + amountValue(t.amount), 0);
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
                                Verified by PhilantroHub against NGO Darpan{owner?.darpanId ? <> · ID {owner.darpanId}</> : null}
                            </p>
                        )}
                        {ngo.description ? <p className="ph-ngo-lead">{ngo.description}</p> : null}
                        {ngo.email ? (
                            <a className="ph-btn" href={mailto(ngo)}>Email {ngo.name}</a>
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
                        {tickets && tickets.length > 0 ? (
                            <p className="ph-ngo-total">
                                {total ? `${formatAmount(total)} asked` : `${tickets.length} open`}
                                <span> across {tickets.length} ticket{tickets.length === 1 ? "" : "s"}</span>
                            </p>
                        ) : null}
                    </div>
                    {tickets === null ? (
                        <p className="ph-ngo-empty">Reading their tickets…</p>
                    ) : tickets.length === 0 ? (
                        <p className="ph-ngo-empty">
                            No open fundraising tickets right now.
                            {ngo.email ? <> <a href={mailto(ngo)}>Write to them</a> to ask how you can help.</> : null}
                        </p>
                    ) : (
                        <ul className="ph-ngo-list">
                            {tickets.map((t) => (
                                <li key={t._id} className="ph-ngo-ticket">
                                    <p className="ph-ngo-amount">{formatAmount(t.amount)}</p>
                                    <div>
                                        <h3 className="ph-ngo-cause">{t.cause}</h3>
                                        <p className="ph-ngo-date">
                                            Posted {fmtDate(t.createdAt)}
                                            {t.donor?.length ? ` · ${t.donor.length} backer${t.donor.length === 1 ? "" : "s"}` : ""}
                                        </p>
                                    </div>
                                    {ngo.email ? (
                                        <a className="ph-btn ph-btn-alt" href={mailto(ngo, t)}>Offer to help</a>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className="ph-ngo-contact" aria-labelledby="ph-ngo-contact-title">
                    <h2 id="ph-ngo-contact-title" className="ph-ngo-h2">Get in touch</h2>
                    <dl className="ph-ngo-facts">
                        {ngo.email ? (
                            <div><dt>Email</dt><dd><a href={mailto(ngo)}>{ngo.email}</a></dd></div>
                        ) : null}
                        {ngo.contactNo ? (
                            <div><dt>Phone</dt><dd><a href={`tel:${String(ngo.contactNo).replace(/\s/g, "")}`}>{ngo.contactNo}</a></dd></div>
                        ) : null}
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
