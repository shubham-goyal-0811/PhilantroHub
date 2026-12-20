import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import { causeLabel, formatAmount } from "~/lib/causes";
import { DARPAN_SEARCH_URL, type Role, type VerificationStatus } from "~/lib/types";
import "~/styles/auth.css";
import "~/styles/profile.css";
import "~/styles/admin.css";

interface Stats {
    users: { total: number; donors: number; ngo: number; admins: number };
    ngos: number;
    tickets: number;
    pendingVerifications: number;
}

interface Account {
    _id: string;
    fullName: string;
    username: string;
    email: string;
    mobileNo?: string;
    darpanId?: string;
    idProof?: string;
    ngoDocument?: string;
    createdAt?: string;
    ngos?: string[];
    verification?: { status: VerificationStatus; note?: string; reviewedAt?: string; reviewedBy?: { username?: string } };
}

interface UserRow { _id: string; username: string; fullName?: string; email: string; mobileNo?: string; role: Exclude<Role, ""> }
interface NgoRow { _id: string; name: string; category: string; email: string; createdBy?: { username?: string } }
interface TicketRow { _id: string; cause: string; amount: string; createdAt?: string; ngo?: { name?: string } }

type Notice = { kind: "ok" | "error"; text: string } | null;
interface PanelProps {
    notify: (n: Notice) => void;
    onChanged: () => void;
}

const TABS = [
    ["overview", "Overview"],
    ["verification", "Verification"],
    ["users", "Users"],
    ["ngos", "NGOs"],
    ["tickets", "Tickets"],
] as const;

const STATUSES: [VerificationStatus, string][] = [
    ["pending", "Pending"],
    ["verified", "Verified"],
    ["rejected", "Rejected"],
];

const ROLE_LABEL: Record<UserRow["role"], string> = { User: "Donor", NGO: "NGO", Admin: "Admin" };

const formatDate = (d?: string) =>
    d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Not recorded";

const failure = (err: unknown): Notice => {
    const { status, message } = err as Error & { status?: number };
    return {
        kind: "error",
        text: status === 401 || status === 403
            ? "Your admin session has ended. Log out, then log in again."
            : message || "Something went wrong. Try again.",
    };
};

export default function AdminDashboard() {
    const [params, setParams] = useSearchParams();
    const tab = TABS.find(([key]) => key === params.get("tab"))?.[0] ?? "overview";
    const [stats, setStats] = useState<Stats | null>(null);
    const [notice, setNotice] = useState<Notice>(null);
    const navigate = useNavigate();
    const { logout } = useAuth();

    const loadStats = useCallback(() => {
        api<Stats>("/admin/stats").then(setStats).catch((e) => setNotice(failure(e)));
    }, []);
    useEffect(loadStats, [loadStats]);

    const open = (key: string) => {
        setNotice(null);
        setParams(key === "overview" ? {} : { tab: key });
    };

    const handleLogout = async () => {
        await api("/users/logout", { method: "POST" }).catch(() => {});
        logout();
        navigate("/login");
    };

    const panel: PanelProps = { notify: setNotice, onChanged: loadStats };

    return (
        <div className="ph ph-ad">
            <header className="ph-nav ph-nav-static">
                <Link to="/" className="ph-wordmark">PhilantroHub</Link>
                <div className="ph-ad-account">
                    <Link to="/">View site</Link>
                    <button type="button" className="ph-ad-text" onClick={handleLogout}>Log out</button>
                </div>
            </header>

            <main>
                <h1 className="ph-ad-title">Admin</h1>

                <nav className="ph-ad-tabs" aria-label="Admin sections">
                    {TABS.map(([key, label]) => (
                        <button key={key} type="button" aria-current={tab === key ? "page" : undefined} onClick={() => open(key)}>
                            {label}
                            {key === "verification" && stats?.pendingVerifications ? (
                                <span className="ph-ad-count">{stats.pendingVerifications}</span>
                            ) : null}
                        </button>
                    ))}
                </nav>

                <section className="ph-ad-panel" aria-label={TABS.find(([key]) => key === tab)?.[1]}>
                    <div aria-live="polite">
                        {notice && (
                            <p className={`ph-me-notice ph-ad-notice ${notice.kind === "error" ? "is-error" : ""}`}>{notice.text}</p>
                        )}
                    </div>
                    {tab === "overview" && <Overview stats={stats} onReview={() => open("verification")} />}
                    {tab === "verification" && <Verification {...panel} />}
                    {tab === "users" && <Users {...panel} />}
                    {tab === "ngos" && <Ngos {...panel} />}
                    {tab === "tickets" && <Tickets {...panel} />}
                </section>
            </main>
        </div>
    );
}

function Overview({ stats, onReview }: { stats: Stats | null; onReview: () => void }) {
    if (!stats) return <p className="ph-ad-state">Loading the numbers…</p>;
    const waiting = stats.pendingVerifications;
    return (
        <>
            <div className="ph-ad-waiting">
                <p>
                    {waiting
                        ? `${waiting} NGO account${waiting === 1 ? " is" : "s are"} waiting to be checked.`
                        : "Nothing is waiting. Every NGO account has been reviewed."}
                </p>
                {waiting ? <button type="button" className="ph-btn" onClick={onReview}>Review now</button> : null}
            </div>
            <dl className="ph-me-facts ph-ad-facts">
                <div><dt>Donors</dt><dd>{stats.users.donors}</dd></div>
                <div><dt>NGO accounts</dt><dd>{stats.users.ngo}</dd></div>
                <div><dt>Admins</dt><dd>{stats.users.admins}</dd></div>
                <div><dt>All accounts</dt><dd>{stats.users.total}</dd></div>
                <div><dt>NGO listings</dt><dd>{stats.ngos}</dd></div>
                <div><dt>Fundraising tickets</dt><dd>{stats.tickets}</dd></div>
            </dl>
        </>
    );
}

function Verification({ notify, onChanged }: PanelProps) {
    const [status, setStatus] = useState<VerificationStatus>("pending");
    const [queue, setQueue] = useState<Account[] | null>(null);

    useEffect(() => {
        let alive = true;
        setQueue(null);
        api<Account[]>(`/admin/verifications?status=${status}`)
            .then((d) => alive && setQueue(d))
            .catch((e) => {
                if (!alive) return;
                setQueue([]);
                notify(failure(e));
            });
        return () => {
            alive = false;
        };
    }, [status, notify]);

    const decide = async (account: Account, next: "verified" | "rejected", note: string) => {
        notify(null);
        try {
            await api(`/admin/users/${account._id}/verification`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: next, note }),
            });
            setQueue((q) => q?.filter((a) => a._id !== account._id) ?? null);
            notify({
                kind: "ok",
                text: next === "verified"
                    ? `${account.fullName} is verified. Anything they list now shows in the directory.`
                    : `${account.fullName} is rejected. They can read your note on their profile.`,
            });
            onChanged();
        } catch (e) {
            notify(failure(e));
        }
    };

    return (
        <>
            <div className="ph-ad-filter" role="group" aria-label="Filter by status">
                {STATUSES.map(([value, label]) => (
                    <button key={value} type="button" aria-pressed={status === value} onClick={() => { notify(null); setStatus(value); }}>
                        {label}
                    </button>
                ))}
            </div>
            <p className="ph-ad-help">
                Look up each Darpan ID on NGO Darpan and check both documents before verifying. Until then the NGO stays out of the directory.
            </p>
            {queue === null ? (
                <p className="ph-ad-state">Loading accounts…</p>
            ) : queue.length === 0 ? (
                <p className="ph-ad-state">
                    {status === "pending" ? "Nothing is waiting. Every NGO account has been reviewed." : `No ${status} accounts.`}
                </p>
            ) : (
                <ul className="ph-ad-queue">
                    {queue.map((a) => <Review key={a._id} account={a} onDecide={decide} />)}
                </ul>
            )}
        </>
    );
}

function Review({ account: a, onDecide }: {
    account: Account;
    onDecide: (account: Account, next: "verified" | "rejected", note: string) => Promise<void>;
}) {
    const [note, setNote] = useState("");
    const [noteError, setNoteError] = useState(false);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const noteRef = useRef<HTMLTextAreaElement>(null);
    const status = a.verification?.status;

    const decide = async (next: "verified" | "rejected") => {
        if (next === "rejected" && !note.trim()) {
            setNoteError(true);
            noteRef.current?.focus();
            return;
        }
        setBusy(true);
        await onDecide(a, next, note.trim());
        setBusy(false);
    };

    const copy = () => {
        navigator.clipboard?.writeText(a.darpanId || "").then(() => setCopied(true)).catch(() => {});
    };

    return (
        <li className="ph-ad-review">
            <div>
                <h2 className="ph-ad-name">{a.fullName}</h2>
                <p className="ph-ad-muted">@{a.username}, signed up {formatDate(a.createdAt)}</p>
                <p className="ph-ad-muted">{a.email}</p>
                <p className="ph-ad-muted">{a.mobileNo}</p>
                <p className="ph-ad-listings">{a.ngos?.length ? `Listings: ${a.ngos.join(", ")}` : "No NGO listing yet."}</p>
            </div>

            <div className="ph-ad-evidence">
                <p className="ph-ad-darpan">
                    <span className="ph-ad-muted">NGO Darpan ID</span>
                    <strong>{a.darpanId || "Not given"}</strong>
                    {a.darpanId && <button type="button" className="ph-ad-text" onClick={copy}>{copied ? "Copied" : "Copy"}</button>}
                </p>
                <ul>
                    <li><a href={DARPAN_SEARCH_URL} target="_blank" rel="noreferrer">Look it up on NGO Darpan</a></li>
                    <li>{a.idProof ? <a href={a.idProof} target="_blank" rel="noreferrer">Open ID proof</a> : "No ID proof uploaded"}</li>
                    <li>{a.ngoDocument ? <a href={a.ngoDocument} target="_blank" rel="noreferrer">Open registration certificate</a> : "No certificate uploaded"}</li>
                </ul>
            </div>

            {status === "pending" ? (
                <div className="ph-auth-row ph-ad-decide">
                    <label htmlFor={`note-${a._id}`}>Note to the NGO</label>
                    <textarea
                        id={`note-${a._id}`}
                        ref={noteRef}
                        rows={2}
                        maxLength={500}
                        value={note}
                        onChange={(e) => { setNote(e.target.value); setNoteError(false); }}
                        aria-invalid={noteError}
                        aria-describedby={`hint-${a._id}`}
                    />
                    <p id={`hint-${a._id}`} className={noteError ? "ph-ad-problem" : "ph-ad-muted"} role={noteError ? "alert" : undefined}>
                        {noteError ? "Say what needs fixing before you reject." : "Needed only if you reject."}
                    </p>
                    <div className="ph-ad-buttons">
                        <button type="button" className="ph-btn" disabled={busy} onClick={() => decide("verified")}>Verify</button>
                        <button type="button" className="ph-btn ph-btn-alt" disabled={busy} onClick={() => decide("rejected")}>Reject</button>
                    </div>
                </div>
            ) : (
                <div>
                    <p>
                        {status === "verified" ? "Verified" : "Rejected"} by {a.verification?.reviewedBy?.username || "an admin"}
                        {a.verification?.reviewedAt ? ` on ${formatDate(a.verification.reviewedAt)}` : ""}
                    </p>
                    {a.verification?.note && <p className="ph-ad-muted">Note: {a.verification.note}</p>}
                    {status === "rejected" && (
                        <div className="ph-ad-buttons">
                            <button type="button" className="ph-btn" disabled={busy} onClick={() => decide("verified")}>Verify now</button>
                        </div>
                    )}
                </div>
            )}
        </li>
    );
}

function useRecords<T>(path: string, notify: PanelProps["notify"]) {
    const [rows, setRows] = useState<T[] | null>(null);
    const [keyword, setKeyword] = useState("");
    const latest = useRef(0);

    const load = useCallback(async () => {
        const request = ++latest.current;
        try {
            const found = await api<T[]>(`/admin/${path}?keyword=${encodeURIComponent(keyword)}`);
            if (request === latest.current) setRows(found);
        } catch (e) {
            if (request !== latest.current) return;
            setRows((r) => r ?? []);
            notify(failure(e));
        }
    }, [path, keyword, notify]);

    useEffect(() => {
        load();
        return () => {
            latest.current++;
        };
    }, [load]);

    return { rows, keyword, search: setKeyword, load };
}

async function change(run: () => Promise<unknown>, done: string, after: () => void, notify: PanelProps["notify"]) {
    notify(null);
    try {
        await run();
        notify({ kind: "ok", text: done });
        after();
    } catch (e) {
        notify(failure(e));
    }
}

function Users({ notify, onChanged }: PanelProps) {
    const { username } = useAuth();
    const list = useRecords<UserRow>("users", notify);
    const refresh = () => { list.load(); onChanged(); };

    const changeRole = (u: UserRow, role: UserRow["role"]) => {
        if (!window.confirm(`Change ${u.username} from ${ROLE_LABEL[u.role]} to ${ROLE_LABEL[role]}?`)) return;
        change(
            () => api(`/admin/users/${u._id}/role`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ role }),
            }),
            `${u.username} is now ${ROLE_LABEL[role]}.`, refresh, notify,
        );
    };
    const remove = (u: UserRow) => {
        if (!window.confirm(`Delete ${u.username}? Their NGO listings and tickets are deleted too. This cannot be undone.`)) return;
        change(() => api(`/admin/users/${u._id}`, { method: "DELETE" }), `${u.username} was deleted.`, refresh, notify);
    };

    return (
        <Records list={list} noun="users" columns={["Username", "Email", "Mobile", "Role", "Action"]}>
            {list.rows?.map((u) => {
                const self = u.username === username;
                return (
                    <Row key={u._id} cells={[
                        ["Username", <strong>{u.username}</strong>],
                        ["Email", u.email],
                        ["Mobile", u.mobileNo || "Not set"],
                        ["Role", self ? `${ROLE_LABEL[u.role]} (you)` : (
                            <select value={u.role} aria-label={`Role for ${u.username}`} onChange={(e) => changeRole(u, e.target.value as UserRow["role"])}>
                                {Object.entries(ROLE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        )],
                        ["Action", self ? null : <Delete label={u.username} onClick={() => remove(u)} />],
                    ]} />
                );
            })}
        </Records>
    );
}

function Ngos({ notify, onChanged }: PanelProps) {
    const list = useRecords<NgoRow>("ngos", notify);
    const remove = (n: NgoRow) => {
        if (!window.confirm(`Delete ${n.name}? Its tickets are deleted too. This cannot be undone.`)) return;
        change(() => api(`/admin/ngos/${n._id}`, { method: "DELETE" }), `${n.name} was deleted.`, () => { list.load(); onChanged(); }, notify);
    };
    return (
        <Records list={list} noun="NGOs" columns={["Name", "Cause", "Email", "Owner", "Action"]}>
            {list.rows?.map((n) => (
                <Row key={n._id} cells={[
                    ["Name", <strong>{n.name}</strong>],
                    ["Cause", causeLabel(n.category)],
                    ["Email", n.email],
                    ["Owner", n.createdBy?.username || "No owner"],
                    ["Action", <Delete label={n.name} onClick={() => remove(n)} />],
                ]} />
            ))}
        </Records>
    );
}

function Tickets({ notify, onChanged }: PanelProps) {
    const list = useRecords<TicketRow>("tickets", notify);
    const remove = (t: TicketRow) => {
        if (!window.confirm(`Delete the ticket "${t.cause}"? This cannot be undone.`)) return;
        change(() => api(`/admin/tickets/${t._id}`, { method: "DELETE" }), "The ticket was deleted.", () => { list.load(); onChanged(); }, notify);
    };
    return (
        <Records list={list} noun="tickets" columns={["For", "Amount", "NGO", "Posted", "Action"]}>
            {list.rows?.map((t) => (
                <Row key={t._id} cells={[
                    ["For", <strong>{t.cause}</strong>],
                    ["Amount", formatAmount(t.amount)],
                    ["NGO", t.ngo?.name || "No NGO"],
                    ["Posted", formatDate(t.createdAt)],
                    ["Action", <Delete label={t.cause} onClick={() => remove(t)} />],
                ]} />
            ))}
        </Records>
    );
}

function Delete({ label, onClick }: { label: string; onClick: () => void }) {
    return <button type="button" className="ph-ad-text ph-ad-delete" aria-label={`Delete ${label}`} onClick={onClick}>Delete</button>;
}

function Row({ cells }: { cells: [string, ReactNode][] }) {
    return (
        <tr role="row">
            {cells.map(([label, content]) => content === null
                ? <td key={label} role="cell" className="is-empty" />
                : <td key={label} role="cell" data-label={label}>{content}</td>)}
        </tr>
    );
}

function Records({ list, noun, columns, children }: {
    list: { rows: unknown[] | null; keyword: string; search: (keyword: string) => void };
    noun: string;
    columns: string[];
    children: ReactNode;
}) {
    const [draft, setDraft] = useState("");
    const onSearch = (e: FormEvent) => {
        e.preventDefault();
        list.search(draft.trim());
    };
    return (
        <>
            <form className="ph-ad-search" role="search" onSubmit={onSearch}>
                <div className="ph-auth-row">
                    <label htmlFor="ad-search">Search {noun}</label>
                    <input id="ad-search" type="search" value={draft} onChange={(e) => setDraft(e.target.value)} />
                </div>
                <button type="submit" className="ph-btn ph-btn-alt">Search</button>
            </form>
            {list.rows === null ? (
                <p className="ph-ad-state">Loading {noun}…</p>
            ) : list.rows.length === 0 ? (
                <div className="ph-ad-state">
                    <p>{list.keyword ? `No ${noun} match “${list.keyword}”.` : `No ${noun} yet.`}</p>
                    {list.keyword && (
                        <button type="button" className="ph-ad-text" onClick={() => { setDraft(""); list.search(""); }}>Show all {noun}</button>
                    )}
                </div>
            ) : (
                <table className="ph-ad-table" role="table">
                    <thead role="rowgroup">
                        <tr role="row">{columns.map((c) => <th key={c} role="columnheader" scope="col">{c}</th>)}</tr>
                    </thead>
                    <tbody role="rowgroup">{children}</tbody>
                </table>
            )}
        </>
    );
}
