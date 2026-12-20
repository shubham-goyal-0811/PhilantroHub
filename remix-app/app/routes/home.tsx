import type { Route } from "./+types/home";
import { useEffect, useMemo, useState } from "react";
import Lenis from "lenis";
import { Link } from "react-router";
import { useAuth } from "~/lib/auth";
import { CAUSES } from "~/lib/causes";
import { DARPAN_SEARCH_URL, type Ngo } from "~/lib/types";
import { serverApi } from "~/lib/api.server";
import { ngoPath, pageMeta } from "~/lib/seo";
import { useAutoRetry } from "~/lib/useAutoRetry";
import ListNgoLink from "~/components/ListNgoLink";
import "~/styles/landing.css";


const IMG = {
    portrait: "/landing/women-in-tribal-village-umaria-district-india.jpg",
    school: "/landing/a-children-school-in-dharamkot-himachal-pradesh.jpg",
    meeting: "/landing/women-self-help-group-foundation.jpg",
    langar: "/landing/a-group-of-volunteers-helping-with-daily.jpg",
};

const FIELDS = [
    {
        phrase: ["Checked", "before listed"],
        text: "Every NGO gives its NGO Darpan ID, an ID proof and its registration certificate. We check them before its listing goes public.",
    },
    {
        phrase: ["Every ask", "has a number"],
        text: "NGOs post fundraising tickets: one cause, one amount. You know what your money is for before you part with it.",
    },
    {
        phrase: ["14 causes", "one directory"],
        text: "From disaster relief to rural development, each NGO sits under the cause it serves, so you can start with what you care about.",
    },
];

const STEPS = [
    {
        verb: "Find",
        img: IMG.school,
        alt: "Children playing football in front of a school in Dharamkot, Himachal Pradesh",
        text: "Browse the directory by cause or search by name. Every listing carries the NGO's address, cause and what it does.",
    },
    {
        verb: "Check",
        img: IMG.meeting,
        alt: "A women's self-help group meeting in a village in Cuddalore, Tamil Nadu",
        text: "Read its open fundraising tickets: what the money is for and how much the NGO is asking for.",
    },
    {
        verb: "Give",
        img: IMG.langar,
        alt: "Volunteers preparing vegetables for the langar at the Golden Temple, Amritsar",
        text: "Offer to help with the ticket you believe in, and we'll connect you with the NGO. Then come back and find the next one.",
    },
];

const CREDITS = [
    ["Women in tribal village, Umaria district", "Yann", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Women_in_tribal_village,_Umaria_district,_India.jpg"],
    ["A children school in Dharamkot", "Anne-Mette Jensen", "CC BY-SA 2.0", "https://commons.wikimedia.org/wiki/File:A_children_school_in_Dharamkot_Himachal_Pradesh_India.jpg"],
    ["Women self help group foundation", "Pondicherry17", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Women_self_help_group_foundation.jpg"],
    ["Volunteers preparing langar, Golden Temple", "Kulveer Virk", "CC BY 2.0", "https://commons.wikimedia.org/wiki/File:A_group_of_volunteers_helping_with_daily_food_preparation_for_Langar_at_the_Golden_Temple.jpg"],
];

/* Adds .is-in to [data-reveal] elements once they enter the viewport. Content is
   visible by default; the hidden start state only applies once html.ph-js is set. */
function useReveal() {
    useEffect(() => {
        const root = document.documentElement;
        root.classList.add("ph-js");
        const els = document.querySelectorAll(".ph [data-reveal]");
        if (!("IntersectionObserver" in window)) {
            els.forEach((el) => el.classList.add("is-in"));
            return;
        }
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((e) => {
                    if (e.isIntersecting) {
                        e.target.classList.add("is-in");
                        io.unobserve(e.target);
                    }
                });
            },
            { rootMargin: "0px 0px -10% 0px", threshold: 0.12 }
        );
        els.forEach((el) => io.observe(el));
        return () => {
            io.disconnect();
            root.classList.remove("ph-js");
        };
    }, []);
}

/* Inertia smooth scrolling (Lenis) for the landing page. Native scroll is kept
   for people who ask for reduced motion; in-page anchor links glide too. */
function useSmoothScroll() {
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const lenis = new Lenis({ duration: 1.15, smoothWheel: true, anchors: { offset: -16 } });
        let raf = requestAnimationFrame(function loop(t) {
            lenis.raf(t);
            raf = requestAnimationFrame(loop);
        });
        return () => {
            cancelAnimationFrame(raf);
            lenis.destroy();
        };
    }, []);
}

function Nav() {
    const { isAuthenticated, role } = useAuth();
    return (
        <header className="ph-nav">
            <Link to="/" className="ph-wordmark">PhilantroHub</Link>
            <nav aria-label="Main">
                <a href="#causes">Causes</a>
                <a href="#how">How it works</a>
                <Link to="/ngo">Directory</Link>
                {isAuthenticated ? (
                    <Link className="ph-nav-action" to={role === "Admin" ? "/admin" : "/users/profile"}>
                        {role === "Admin" ? "Dashboard" : "Profile"}
                    </Link>
                ) : (
                    <Link className="ph-nav-action" to="/login">Log in</Link>
                )}
            </nav>
        </header>
    );
}

function Hero() {
    return (
        <section className="ph-hero" aria-labelledby="ph-title">
            <h1 id="ph-title" className="ph-name">
                <span>Philantro</span>
                <span className="ph-slot shutter" aria-hidden="true">
                    <img src={IMG.portrait} alt="" width="1584" height="1892" fetchPriority="high" />
                </span>
                <span>Hub</span>
            </h1>
            <div className="ph-hero-foot">
                <p className="ph-lead">
                    A directory of verified NGOs in India, each checked against NGO Darpan before it is
                    listed. Find one you believe in, read what it is raising money for, and give.
                </p>
                <div className="ph-hero-actions">
                    <Link to="/ngo" className="ph-btn">Browse NGOs</Link>
                    <ListNgoLink className="ph-link" />
                </div>
            </div>
        </section>
    );
}

function Fields() {
    return (
        <section className="ph-fields" aria-label="Why PhilantroHub">
            {FIELDS.map((f, i) => (
                <div key={f.phrase[0]} className={`ph-field ph-field-${i}`} data-reveal>
                    <p className="ph-field-text">{f.text}</p>
                    <h2 className="ph-field-phrase">
                        <span>{f.phrase[0]}</span>
                        <span>{f.phrase[1]}</span>
                    </h2>
                </div>
            ))}
        </section>
    );
}

function Causes({ ngos }: { ngos: Ngo[] | null }) {
    const failed = useAutoRetry(ngos === null);
    const [active, setActive] = useState(CAUSES[0][0]);

    const counts = useMemo(() => {
        const c: Record<string, number> = {};
        (ngos || []).forEach((n) => (c[n.category || ""] = (c[n.category || ""] || 0) + 1));
        return c;
    }, [ngos]);

    const label = CAUSES.find((c) => c[0] === active)?.[1] || "";
    const list = (ngos || []).filter((n) => n.category === active);

    let result;
    if (ngos === null && !failed) {
        result = <p className="ph-result-note">Reading the directory…</p>;
    } else if (failed) {
        result = (
            <p className="ph-result-note">
                The directory can't be reached right now. <Link to="/ngo">Open the full directory</Link> to try again.
            </p>
        );
    } else if (list.length === 0) {
        result = (
            <p className="ph-result-note">
                No NGO is listed under {label.toLowerCase()} yet.{" "}
                <Link to="/login/signup">Be the first to list yours.</Link>
            </p>
        );
    } else {
        result = (
            <ul className="ph-result-list">
                {list.slice(0, 5).map((n) => (
                    <li key={n._id}>
                        <Link to={ngoPath(n.name)}>
                            <span className="ph-result-name">{n.name}</span>
                            <span className="ph-result-where">{n.address}</span>
                        </Link>
                    </li>
                ))}
                {list.length > 5 && (
                    <li><Link to={`/ngo?cause=${encodeURIComponent(active)}`}>and {list.length - 5} more in the directory</Link></li>
                )}
            </ul>
        );
    }

    return (
        <section id="causes" className="ph-causes" aria-labelledby="ph-causes-title">
            <div className="ph-causes-head" data-reveal>
                <h2 id="ph-causes-title" className="ph-h2">Start with a cause</h2>
                <p className="ph-body">
                    Pick what you care about. The NGOs below come straight from the directory, as listed today.
                </p>
                <div className="ph-result" aria-live="polite">
                    <p className="ph-result-count">
                        {ngos === null || failed ? label : `${list.length} listed under ${label.toLowerCase()}`}
                    </p>
                    {result}
                </div>
            </div>
            <ul className="ph-cause-list" data-reveal>
                {CAUSES.map(([value, name], i) => (
                    <li key={value} style={{ transitionDelay: `${i * 45}ms` }}>
                        <button
                            type="button"
                            className={value === active ? "is-active" : ""}
                            aria-pressed={value === active}
                            onClick={() => setActive(value)}
                        >
                            {name}
                            {counts[value] ? <span className="ph-cause-count">{counts[value]}</span> : null}
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Steps() {
    return (
        <section id="how" className="ph-steps" aria-label="How it works">
            {STEPS.map((s, i) => (
                <article key={s.verb} className={`ph-step ${i % 2 ? "ph-step-flip" : ""}`}>
                    <div className="ph-step-copy" data-reveal>
                        <h2 className="ph-step-verb">{s.verb}</h2>
                        <p className="ph-step-text">{s.text}</p>
                    </div>
                    <figure className="ph-step-fig">
                        <img className="ph-step-img" src={s.img} alt={s.alt} width="1600" height="1200" loading="lazy" decoding="async" />
                    </figure>
                </article>
            ))}
        </section>
    );
}

function HowWeCheck() {
    return (
        <section id="how-we-check" className="ph-check" aria-labelledby="ph-check-title">
            <h2 id="ph-check-title" className="ph-h2">How we check NGOs</h2>
            <div className="ph-check-copy" data-reveal>
                <p>
                    <a href={DARPAN_SEARCH_URL} target="_blank" rel="noreferrer">NGO Darpan</a> is the Government
                    of India's portal where NGOs register and get a unique ID.
                </p>
                <p>
                    Before a listing goes public, our team looks up that ID and reviews the NGO's ID proof and
                    registration certificate. You can look up the ID yourself from the NGO's page.
                </p>
                <p>Our check confirms who the NGO is; it doesn't guarantee how donations are used.</p>
            </div>
        </section>
    );
}

function Choice() {
    return (
        <section className="ph-choice" aria-labelledby="ph-choice-title">
            <h2 id="ph-choice-title" className="ph-choice-q">
                <span>Giving</span>
                <span>or raising?</span>
            </h2>
            <div className="ph-choice-mid" data-reveal>
                <div className="ph-choice-row">
                    <Link to="/ngo" className="ph-btn">Find an NGO</Link>
                    <span className="ph-or">or</span>
                    <ListNgoLink className="ph-btn ph-btn-alt" />
                </div>
                <p className="ph-choice-note">You don't need an account to offer help. Listing your NGO is free.</p>
            </div>
        </section>
    );
}

function Footer() {
    return (
        <footer className="ph-footer">
            <div className="ph-footer-top">
                <div data-reveal>
                    <h2 className="ph-footer-inv">Find the cause you'll stand behind</h2>
                    <Link to="/ngo" className="ph-btn ph-btn-dark">Browse NGOs</Link>
                </div>
                <ul className="ph-footer-links" data-reveal>
                    <li><Link to="/ngo">NGO directory</Link></li>
                    <li><Link to="/login">Log in</Link></li>
                    <li><Link to="/login/signup">Create an account</Link></li>
                    <li><a href="#ph-title">Back to top</a></li>
                </ul>
            </div>
            <div className="ph-footer-legal">
                <p>© {new Date().getFullYear()} PhilantroHub</p>
                <p className="ph-credits">
                    Photographs via Wikimedia Commons:{" "}
                    {CREDITS.map(([t, by, lic, url], i) => (
                        <span key={url}>
                            <a href={url} target="_blank" rel="noreferrer">{t}</a> by {by}, {lic}
                            {i < CREDITS.length - 1 ? "; " : "."}
                        </span>
                    ))}
                </p>
            </div>
            <p className="ph-footer-mark" aria-hidden="true">PhilantroHub</p>
        </footer>
    );
}

export async function loader() {
    const ngos = await serverApi<Ngo[]>("/ngo/getNgos", 2500).catch((err) => {
        console.error("Homepage NGOs unavailable:", err);
        return null;
    });
    return { ngos };
}

export function meta({ matches }: Route.MetaArgs) {
    const origin = matches[0].loaderData?.origin;
    return [
        ...pageMeta({
            title: "PhilantroHub · Verified NGOs in India, by cause",
            description: "Find verified NGOs in India across fourteen causes, each checked against NGO Darpan before listing. See what they are raising money for and offer to help.",
            path: "/",
            origin,
        }),
        {
            "script:ld+json": {
                "@context": "https://schema.org",
                "@graph": [
                    { "@type": "Organization", "@id": `${origin}/#organization`, name: "PhilantroHub", url: `${origin}/` },
                    { "@type": "WebSite", name: "PhilantroHub", url: `${origin}/`, publisher: { "@id": `${origin}/#organization` } },
                ],
            },
        },
    ];
}

export default function Frontpage({ loaderData }: Route.ComponentProps) {
    useReveal();
    useSmoothScroll();
    return (
        <div className="ph">
            <Nav />
            <main>
                <Hero />
                <Fields />
                <Causes ngos={loaderData.ngos} />
                <Steps />
                <HowWeCheck />
                <Choice />
            </main>
            <Footer />
        </div>
    );
}
