import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import FileField from "~/components/FileField";
import ProtectedRoute from "~/components/ProtectedRoute";
import SiteNav from "~/components/SiteNav";
import { api } from "~/lib/api";
import { CAUSES, amountValue, formatAmount } from "~/lib/causes";
import type { Ngo, OwnNgo, Profile, Ticket } from "~/lib/types";
import "~/styles/landing.css";
import "~/styles/auth.css";
import "~/styles/signup.css";
import "~/styles/profile.css";
import "~/styles/listing.css";
import TeamLink from "~/components/TeamLink";
import { NOINDEX } from "~/lib/seo";

export function meta() {
    return [{ title: "Your listing · PhilantroHub" }, NOINDEX];
}

const MAX_MB = 5;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^[6-9]\d{9}$/;
const cleanMobile = (v: string) => v.replace(/[\s-]/g, "").replace(/^(\+91|0)/, "");
const messageOf = (err: unknown) => (err as Error).message.replace(/\.?$/, ".");

export default function ListingPage() {
    return (
        <ProtectedRoute allowedRoles={["NGO"]}>
            <Listing />
        </ProtectedRoute>
    );
}

function Listing() {
    const { id } = useParams();
    const navigate = useNavigate();
    const justListed = Boolean(useLocation().state?.justListed);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [ngo, setNgo] = useState<OwnNgo | null>(null);
    const [problem, setProblem] = useState<"" | "signed-out" | "missing" | "failed">("");

    useEffect(() => {
        let alive = true;
        setProblem("");
        Promise.all([api<Profile>("/users/profile"), id ? api<OwnNgo[]>("/ngo/getUserNgo") : null])
            .then(([me, mine]) => {
                if (!alive) return;
                const found = mine?.find((n) => n._id === id) || null;
                setProfile(me);
                setNgo(found);
                if (id && !found) setProblem("missing");
            })
            .catch((e) => alive && setProblem(e.status === 401 ? "signed-out" : "failed"));
        return () => {
            alive = false;
        };
    }, [id]);

    if (problem || !profile || (id && !ngo)) {
        return (
            <div className="ph ph-me">
                <SiteNav />
                <main className="ph-me-gate">
                    <h1 className="ph-me-name">
                        {problem === "signed-out" ? "Log in first" : problem === "missing" ? "Not found" : problem ? "Can't load" : "Loading"}
                    </h1>
                    <p className="ph-me-lead">
                        {problem === "signed-out"
                            ? "Your session has ended. Log in again to manage your listing."
                            : problem === "missing"
                              ? "This listing isn't one of yours, or it has been removed."
                              : problem
                                ? "We couldn't reach your listing just now. Check your connection and try again."
                                : "Reading your listing…"}
                    </p>
                    {problem === "signed-out" && <Link to="/login" className="ph-btn">Log in</Link>}
                    {problem === "missing" && <Link to="/users/profile" className="ph-btn">Back to your profile</Link>}
                    {problem === "failed" && <button type="button" className="ph-btn" onClick={() => window.location.reload()}>Try again</button>}
                </main>
            </div>
        );
    }

    const status = profile.verification?.status;
    const isPublic = status !== "pending" && status !== "rejected";

    return (
        <div className="ph ph-me ph-su ph-ls">
            <SiteNav />
            <main>
                <section className="ph-ls-head">
                    <p className="ph-ls-crumb"><Link to="/users/profile">Your profile</Link></p>
                    <h1 className={`ph-me-name ${(ngo?.name || "").length > 16 ? "is-long" : ""}`}>{ngo ? ngo.name : "List your NGO"}</h1>
                    <p className="ph-me-lead">
                        {ngo
                            ? "Keep the details current and post what you're raising money for."
                            : "This is what donors read in the directory. You can post fundraising tickets right after."}
                    </p>
                    {!isPublic && (
                        <p className="ph-me-notice" role="status">
                            {status === "pending"
                                ? "Your account is waiting for verification. You can set everything up now; it goes public once an admin approves it."
                                : "Your account didn't pass verification, so this stays out of the directory. Your profile says why."}
                        </p>
                    )}
                    {ngo && justListed && (
                        <p className="ph-me-notice" role="status">{ngo.name} is saved. Next, post your first fundraising ticket below.</p>
                    )}
                    {ngo && isPublic && (
                        <Link to={`/view-more/${encodeURIComponent(ngo.name)}`} className="ph-link">See the public page</Link>
                    )}
                </section>

                {ngo && <Tickets key={`t-${ngo._id}`} ngo={ngo} />}

                <section className="ph-me-ngos" aria-labelledby="ph-ls-details">
                    <h2 id="ph-ls-details" className="ph-me-h2">{ngo ? "Listing details" : "About the NGO"}</h2>
                    <DetailsForm
                        key={ngo?._id || "new"}
                        ngo={ngo}
                        needsProof={!ngo && !profile.ngoDocument}
                        onCreated={(n) => navigate(`/users/listing/${n._id}`, { replace: true, state: { justListed: true } })}
                    />
                </section>
            </main>
        </div>
    );
}

type TextField = "name" | "category" | "description" | "address" | "email" | "contactNo";
type FileName = "logo" | "idProof";
type DetailErrors = Partial<Record<TextField | FileName, string>>;

function DetailsForm({ ngo, needsProof, onCreated }: {
    ngo: OwnNgo | null;
    needsProof: boolean;
    onCreated: (n: Ngo) => void;
}) {
    const [form, setForm] = useState<Record<TextField, string>>({
        name: ngo?.name || "",
        category: ngo?.category || "",
        description: ngo?.description || "",
        address: ngo?.address || "",
        email: ngo?.email || "",
        contactNo: ngo?.contactNo || "",
    });
    const [files, setFiles] = useState<Record<FileName, File | null>>({ logo: null, idProof: null });
    const [errors, setErrors] = useState<DetailErrors>({});
    const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
    const [busy, setBusy] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);

    const set = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const name = e.target.name as TextField;
        setForm((f) => ({ ...f, [name]: e.target.value }));
        setErrors((x) => ({ ...x, [name]: undefined }));
        setMessage(null);
    };

    const setFile = (name: FileName, file: File | null) => {
        const error = !file
            ? undefined
            : file.size > MAX_MB * 1024 * 1024
              ? `That file is over ${MAX_MB} MB. Choose a smaller one.`
              : name === "logo" && !/^image\/(?!svg)/.test(file.type)
                ? "The logo needs to be a JPG, PNG or WebP image."
                : undefined;
        setErrors((x) => ({ ...x, [name]: error }));
        if (!error) setFiles((f) => ({ ...f, [name]: file }));
        setMessage(null);
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        const found: DetailErrors = {};
        if (!form.name.trim()) found.name = "Enter the NGO's name.";
        if (!form.category) found.category = "Choose the cause that fits best.";
        if (!form.description.trim()) found.description = "Say in a few sentences what the NGO does.";
        if (!form.address.trim()) found.address = "Enter the town or city, and state.";
        if (!EMAIL.test(form.email.trim())) found.email = "Enter an email address like name@example.com.";
        if (!MOBILE.test(cleanMobile(form.contactNo))) found.contactNo = "Enter a 10-digit Indian mobile number.";
        if (needsProof && !files.idProof) found.idProof = "Upload your NGO's registration certificate.";
        setErrors(found);
        const first = Object.keys(found)[0];
        if (first) {
            setMessage({ kind: "error", text: "Some details need another look. They're marked above." });
            requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`#ls-${first}, #su-${first}`)?.focus());
            return;
        }

        const body = new FormData();
        // The API doesn't allow a listing's name or email to change.
        const fields: TextField[] = ngo
            ? ["category", "description", "address"]
            : ["name", "email", "category", "description", "address"];
        fields.forEach((f) => body.append(f, form[f].trim()));
        body.append("contactNo", cleanMobile(form.contactNo));
        if (files.logo) body.append("logo", files.logo);
        if (files.idProof) body.append("idProof", files.idProof);

        setBusy(true);
        setMessage(null);
        try {
            if (ngo) {
                await api<Ngo>(`/ngo/getNgo/${ngo._id}/update`, { method: "PATCH", body });
                setFiles({ logo: null, idProof: null });
                setMessage({ kind: "ok", text: "Your changes are saved." });
                setBusy(false);
            } else {
                onCreated(await api<Ngo>("/ngo/register", { method: "POST", body }));
            }
        } catch (err) {
            setMessage({ kind: "error", text: `We couldn't save the listing. ${messageOf(err)}` });
            setBusy(false);
        }
    };

    const props = (name: TextField) => ({
        id: `ls-${name}`,
        name,
        value: form[name],
        onChange: set,
        "aria-invalid": errors[name] ? true : undefined,
        "aria-describedby": errors[name] ? `ls-${name}-err` : undefined,
    });
    const err = (name: TextField) => errors[name] && <p className="ph-su-err" id={`ls-${name}-err`}>{errors[name]}</p>;

    return (
        <form ref={formRef} className="ph-me-form ph-ls-form" onSubmit={submit} noValidate>
            <div className="ph-su-grid">
                <div className="ph-auth-row">
                    <label htmlFor="ls-name">NGO name</label>
                    <input type="text" {...props("name")} autoComplete="organization" disabled={Boolean(ngo)} />
                    {err("name")}
                </div>
                <div className="ph-auth-row">
                    <label htmlFor="ls-category">Cause</label>
                    <select {...props("category")}>
                        <option value="" disabled>Choose a cause</option>
                        {CAUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    {err("category")}
                </div>
                <div className="ph-auth-row ph-su-wide">
                    <label htmlFor="ls-description">What you do</label>
                    <textarea rows={5} {...props("description")} />
                    {err("description")}
                </div>
                <div className="ph-auth-row ph-su-wide">
                    <label htmlFor="ls-address">Address</label>
                    <input type="text" {...props("address")} autoComplete="street-address" />
                    {err("address")}
                </div>
                <div className="ph-auth-row">
                    <label htmlFor="ls-email">NGO email</label>
                    <input type="email" {...props("email")} autoComplete="email" disabled={Boolean(ngo)} />
                    {err("email")}
                </div>
                <div className="ph-auth-row">
                    <label htmlFor="ls-contactNo">NGO mobile number</label>
                    <input type="tel" {...props("contactNo")} autoComplete="tel" />
                    {err("contactNo")}
                </div>
            </div>
            <p className="ph-su-hint">
                The email and mobile number aren't shown to the public. PhilantroHub uses them to put donors in touch with you.
                {ngo ? <> To change the name or email, <TeamLink subject={`Change details for ${ngo.name}`} />.</> : null}
            </p>
            <FileField
                name="logo" label="Logo" accept="image/png,image/jpeg,image/webp" file={files.logo} error={errors.logo} onPick={setFile}
                note={ngo?.logo ? "Choose a file to replace the current logo." : "Shown in the directory. A square image works best."}
            />
            {needsProof && (
                <FileField
                    name="idProof" label="NGO registration certificate" required
                    note="Trust deed, society registration or Section 8 certificate. Only admins see it."
                    accept="image/*,application/pdf" file={files.idProof} error={errors.idProof} onPick={setFile}
                />
            )}
            {message && (
                <p className={message.kind === "ok" ? "ph-auth-ok ph-ls-msg" : "ph-auth-error"} role={message.kind === "ok" ? "status" : "alert"}>
                    {message.text}
                </p>
            )}
            <div className="ph-me-formactions">
                <button type="submit" className="ph-btn" disabled={busy}>
                    {busy ? "Saving…" : ngo ? "Save changes" : "List this NGO"}
                </button>
            </div>
        </form>
    );
}

function Tickets({ ngo }: { ngo: OwnNgo }) {
    const [tickets, setTickets] = useState<Ticket[]>(ngo.raise || []);
    const [editing, setEditing] = useState<string | null>(null);
    const [notice, setNotice] = useState("");

    return (
        <section className="ph-me-panel" aria-labelledby="ph-ls-tickets">
            <h2 id="ph-ls-tickets" className="ph-me-h2">Fundraising tickets</h2>
            {tickets.length === 0 ? (
                <p className="ph-ls-none">No tickets yet. Each one says what the money is for and how much you need.</p>
            ) : (
                <ul className="ph-ls-tickets">
                    {tickets.map((t) => (
                        <li key={t._id}>
                            {editing === t._id ? (
                                <TicketForm
                                    ticket={t}
                                    ngoId={ngo._id}
                                    onCancel={() => setEditing(null)}
                                    onSaved={(saved) => {
                                        setTickets((all) => all.map((x) => (x._id === saved._id ? { ...x, ...saved } : x)));
                                        setEditing(null);
                                        setNotice("The ticket is updated.");
                                    }}
                                />
                            ) : (
                                <div className="ph-ls-ticket">
                                    <span className="ph-ls-amount">{formatAmount(t.amount)}</span>
                                    <span className="ph-ls-cause">{t.cause}</span>
                                    <button type="button" className="ph-me-cancel" aria-label={`Edit ticket: ${t.cause}`}
                                        onClick={() => { setEditing(t._id); setNotice(""); }}>
                                        Edit
                                    </button>
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}
            {notice && <p className="ph-auth-ok ph-ls-msg" role="status">{notice}</p>}
            <h3 className="ph-su-h2 ph-ls-new">Post a ticket</h3>
            <TicketForm
                key={tickets.length} // a fresh, empty form after each ticket is posted
                ngoId={ngo._id}
                onSaved={(t) => {
                    setTickets((all) => [t, ...all]);
                    setNotice("Your ticket is posted.");
                }}
            />
        </section>
    );
}

function TicketForm({ ticket, ngoId, onSaved, onCancel }: {
    ticket?: Ticket;
    ngoId: string;
    onSaved: (t: Ticket) => void;
    onCancel?: () => void;
}) {
    const [amount, setAmount] = useState(ticket?.amount || "");
    const [cause, setCause] = useState(ticket?.cause || "");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const id = ticket?._id || "new";

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!cause.trim()) return setError("Say what the money is for.");
        if (amountValue(amount) <= 0) return setError("Enter the amount in rupees, for example 45000.");
        setBusy(true);
        setError("");
        try {
            onSaved(
                await api<Ticket>(ticket ? `/ticket/updateTicket/${ticket._id}` : `/ticket/${ngoId}/post`, {
                    method: ticket ? "PATCH" : "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ amount: String(amountValue(amount)), cause: cause.trim() }),
                })
            );
        } catch (err) {
            setError(`We couldn't save the ticket. ${messageOf(err)}`);
            setBusy(false);
        }
    };

    return (
        <form className="ph-ls-ticketform" onSubmit={submit} noValidate>
            <div className="ph-auth-row">
                <label htmlFor={`tk-cause-${id}`}>What it's for</label>
                <input id={`tk-cause-${id}`} type="text" value={cause} onChange={(e) => setCause(e.target.value)} />
            </div>
            <div className="ph-auth-row">
                <label htmlFor={`tk-amount-${id}`}>Amount in ₹</label>
                <input id={`tk-amount-${id}`} type="text" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="ph-ls-ticketactions">
                <button type="submit" className="ph-btn" disabled={busy}>{busy ? "Saving…" : ticket ? "Save ticket" : "Post ticket"}</button>
                {onCancel && <button type="button" className="ph-me-cancel" onClick={onCancel}>Cancel</button>}
            </div>
            {error && <p className="ph-auth-error" role="alert">{error}</p>}
        </form>
    );
}
