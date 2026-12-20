import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import SiteNav from "~/components/SiteNav";
import { api } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import { causeLabel } from "~/lib/causes";
import type { Ngo, Profile } from "~/lib/types";
import "~/styles/landing.css";
import "~/styles/auth.css";
import "~/styles/profile.css";
import TeamLink from "~/components/TeamLink";
import { NOINDEX } from "~/lib/seo";

export function meta() {
    return [{ title: "Your profile · PhilantroHub" }, NOINDEX];
}

type Mode = "view" | "edit" | "password";
type Notice = { kind: "ok" | "error"; text: string } | null;

const ROLE_LABEL: Record<string, string> = { User: "Donor", NGO: "NGO account", Admin: "Administrator" };

export default function ProfilePage() {
    const { ready, login, logout } = useAuth();
    const navigate = useNavigate();
    const [profile, setProfile] = useState<Profile | null>(null);
    const [signedOut, setSignedOut] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [mode, setMode] = useState<Mode>("view");
    const [notice, setNotice] = useState<Notice>(null);

    useEffect(() => {
        if (!ready) return;
        api<Profile>("/users/profile")
            .then(setProfile)
            .catch((e) => {
                if (e.status === 401) {
                    logout(); // the session cookie is gone; drop the stale local flag
                    setSignedOut(true);
                } else setLoadError(true);
            });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready]);

    const handleLogout = async () => {
        try {
            await api("/users/logout", { method: "POST" });
        } catch {
            // even if the server call fails, forget the session locally
        }
        logout();
        navigate("/");
    };

    if (signedOut || loadError || !profile) {
        return (
            <div className="ph ph-me">
                <SiteNav />
                <main className="ph-me-gate">
                    <h1 className="ph-me-name">{signedOut ? "Log in first" : loadError ? "Can't load" : "Loading"}</h1>
                    <p className="ph-me-lead">
                        {signedOut
                            ? "Your profile is only visible to you. Log in to see and edit it."
                            : loadError
                              ? "We couldn't reach your profile just now. Check your connection and try again."
                              : "Reading your profile…"}
                    </p>
                    {signedOut && <Link to="/login" className="ph-btn">Log in</Link>}
                    {loadError && <button type="button" className="ph-btn" onClick={() => window.location.reload()}>Try again</button>}
                </main>
            </div>
        );
    }

    const since = profile.createdAt
        ? new Date(profile.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" })
        : null;

    return (
        <div className="ph ph-me">
            <SiteNav />
            <main>
                <section className="ph-me-head" aria-labelledby="ph-me-title">
                    <div className="ph-me-intro">
                        <h1 id="ph-me-title" className={`ph-me-name ${(profile.fullName || "").length > 16 ? "is-long" : ""}`}>
                            {profile.fullName || profile.username}
                        </h1>
                        <p className="ph-me-meta">
                            @{profile.username} · {ROLE_LABEL[profile.role] || profile.role}
                            {since ? <> · on PhilantroHub since {since}</> : null}
                        </p>
                        <div className="ph-me-actions">
                            <button type="button" className="ph-btn" aria-pressed={mode === "edit"}
                                onClick={() => { setMode(mode === "edit" ? "view" : "edit"); setNotice(null); }}>
                                {mode === "edit" ? "Stop editing" : "Edit details"}
                            </button>
                            <button type="button" className="ph-btn ph-btn-alt" aria-pressed={mode === "password"}
                                onClick={() => { setMode(mode === "password" ? "view" : "password"); setNotice(null); }}>
                                {mode === "password" ? "Keep my password" : "Change password"}
                            </button>
                            <button type="button" className="ph-me-logout" onClick={handleLogout}>Log out</button>
                        </div>
                        {profile.role === "NGO" && <VerificationStatus profile={profile} />}
                        {notice && (
                            <p className={`ph-me-notice is-${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
                                {notice.text}
                            </p>
                        )}
                    </div>
                    <Avatar profile={profile} onChange={(url) => setProfile({ ...profile, avatar: url })} onNotice={setNotice} />
                </section>

                <section className="ph-me-panel" aria-labelledby="ph-me-panel-title">
                    {mode === "edit" ? (
                        <EditForm
                            profile={profile}
                            onCancel={() => setMode("view")}
                            onSaved={(p) => {
                                setProfile({ ...profile, ...p });
                                login({ username: p.username, role: profile.role });
                                setMode("view");
                                setNotice({ kind: "ok", text: "Your details are saved." });
                            }}
                        />
                    ) : mode === "password" ? (
                        <PasswordForm
                            onCancel={() => setMode("view")}
                            onSaved={() => {
                                setMode("view");
                                setNotice({ kind: "ok", text: "Your password is changed. Use the new one next time you log in." });
                            }}
                        />
                    ) : (
                        <>
                            <h2 id="ph-me-panel-title" className="ph-me-h2">Your details</h2>
                            <dl className="ph-me-facts">
                                <div><dt>Full name</dt><dd>{profile.fullName || "Not set"}</dd></div>
                                <div><dt>Username</dt><dd>{profile.username}</dd></div>
                                <div><dt>Email</dt><dd>{profile.email}</dd></div>
                                <div><dt>Mobile</dt><dd>{profile.mobileNo || "Not set"}</dd></div>
                                {profile.role === "NGO" && (
                                    <div><dt>NGO Darpan ID</dt><dd>{profile.darpanId || "Not given"}</dd></div>
                                )}
                            </dl>
                        </>
                    )}
                </section>

                {profile.role === "NGO" ? <MyNgos /> : <NextStep role={profile.role} />}
            </main>
        </div>
    );
}

function VerificationStatus({ profile }: { profile: Profile }) {
    const status = profile.verification?.status;
    if (!status) return null; // accounts from before verification existed
    const when = profile.verification?.reviewedAt
        ? new Date(profile.verification.reviewedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
        : null;
    return (
        <div className={`ph-me-verify is-${status}`} role="status">
            <p className="ph-me-verify-title">
                {status === "pending" ? "Waiting for verification" : status === "verified" ? "Checked against NGO Darpan" : "Verification didn't go through"}
            </p>
            <p>
                {status === "pending" &&
                    `An admin will match your Darpan ID${profile.darpanId ? ` (${profile.darpanId})` : ""} with the NGO Darpan registry and look over your documents. Your NGO stays out of the public directory until then.`}
                {status === "verified" && `Your NGO is listed publicly${when ? ` · checked ${when}` : ""}.`}
                {status === "rejected" && (
                    <>
                        {profile.verification?.note ? `${profile.verification.note} Once it's fixed, ` : "To find out what needs fixing, "}
                        <TeamLink subject={`Verification for ${profile.username}`} />
                        {profile.verification?.note ? " and we'll check again." : "."}
                    </>
                )}
            </p>
        </div>
    );
}

function Avatar({ profile, onChange, onNotice }: {
    profile: Profile;
    onChange: (url: string) => void;
    onNotice: (n: Notice) => void;
}) {
    const [busy, setBusy] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const initials = String(profile.fullName || profile.username || "?")
        .split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

    const upload = async (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            onNotice({ kind: "error", text: "Choose an image file (JPG or PNG) for your photo." });
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            onNotice({ kind: "error", text: "That photo is over 5 MB. Choose a smaller one." });
            return;
        }
        setBusy(true);
        const body = new FormData();
        body.append("avatar", file);
        try {
            const res = await api<{ url?: string; secure_url?: string }>("/users/profile/update-avatar", { method: "PATCH", body });
            const url = res?.secure_url || res?.url;
            if (url) onChange(url);
            onNotice({ kind: "ok", text: "Your photo is updated." });
        } catch (err) {
            onNotice({ kind: "error", text: `We couldn't upload that photo. ${(err as Error).message}` });
        } finally {
            setBusy(false);
        }
    };

    return (
        <figure className="ph-me-avatar">
            <div className="ph-me-avatar-frame" aria-busy={busy}>
                {profile.avatar ? (
                    <img src={profile.avatar} alt={`${profile.fullName || profile.username}'s photo`} width="480" height="480" />
                ) : (
                    <span aria-hidden="true" data-initials={initials} />
                )}
            </div>
            <figcaption>
                <button type="button" className="ph-link ph-me-photo" onClick={() => input.current?.click()} disabled={busy}>
                    {busy ? "Uploading…" : profile.avatar ? "Change photo" : "Add a photo"}
                </button>
                <input ref={input} type="file" accept="image/*" hidden onChange={upload} />
            </figcaption>
        </figure>
    );
}

function EditForm({ profile, onCancel, onSaved }: {
    profile: Profile;
    onCancel: () => void;
    onSaved: (p: Profile) => void;
}) {
    const [form, setForm] = useState({
        fullName: profile.fullName || "",
        username: profile.username || "",
        email: profile.email || "",
        mobileNo: profile.mobileNo || "",
    });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const set = (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [e.target.name]: e.target.value });

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!form.username.trim() || !form.email.trim()) {
            setError("Username and email can't be empty.");
            return;
        }
        if (form.mobileNo && !/^\+?[\d\s-]{7,15}$/.test(form.mobileNo)) {
            setError("Enter the mobile number as digits, for example 9876543210.");
            return;
        }
        setError("");
        setBusy(true);
        try {
            const saved = await api<Profile>("/users/profile/update", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...form, mobileNo: form.mobileNo.replace(/[\s-]/g, "") }),
            });
            onSaved(saved);
        } catch (err) {
            const { message: msg, status } = err as Error & { status?: number };
            setError(status === 409
                ? "That username, email or mobile number is already taken by another account."
                : `We couldn't save your details. ${msg}`);
            setBusy(false);
        }
    };

    return (
        <form className="ph-me-form" onSubmit={submit} noValidate>
            <h2 id="ph-me-panel-title" className="ph-me-h2">Edit your details</h2>
            <div className="ph-me-fields">
                <Field label="Full name" name="fullName" value={form.fullName} onChange={set} autoComplete="name" />
                <Field label="Username" name="username" value={form.username} onChange={set} autoComplete="username" />
                <Field label="Email" name="email" type="email" value={form.email} onChange={set} autoComplete="email" />
                <Field label="Mobile" name="mobileNo" type="tel" value={form.mobileNo} onChange={set} autoComplete="tel" />
            </div>
            {error && <p className="ph-auth-error" role="alert">{error}</p>}
            <div className="ph-me-formactions">
                <button type="submit" className="ph-btn" disabled={busy}>{busy ? "Saving…" : "Save details"}</button>
                <button type="button" className="ph-link ph-me-cancel" onClick={onCancel}>Cancel</button>
            </div>
        </form>
    );
}

function PasswordForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
    const [form, setForm] = useState({ oldPassword: "", newPassword: "", confirm: "" });
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const set = (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [e.target.name]: e.target.value });

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        if (!form.oldPassword) return setError("Enter your current password.");
        if (form.newPassword.length < 4 || form.newPassword.length > 20)
            return setError("The new password needs 4 to 20 characters.");
        if (form.newPassword !== form.confirm) return setError("The two new passwords don't match.");
        if (form.newPassword === form.oldPassword) return setError("Choose a password different from the current one.");
        setError("");
        setBusy(true);
        try {
            await api("/users/change-password", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ oldPassword: form.oldPassword, newPassword: form.newPassword }),
            });
            onSaved();
        } catch (err) {
            setError((err as Error & { status?: number }).status === 400
                ? "Your current password is not right."
                : `We couldn't change your password. ${(err as Error).message}`);
            setBusy(false);
        }
    };

    return (
        <form className="ph-me-form" onSubmit={submit} noValidate>
            <h2 id="ph-me-panel-title" className="ph-me-h2">Change your password</h2>
            <div className="ph-me-fields">
                <Field label="Current password" name="oldPassword" type="password" value={form.oldPassword} onChange={set} autoComplete="current-password" />
                <Field label="New password" name="newPassword" type="password" value={form.newPassword} onChange={set} autoComplete="new-password" hint="4 to 20 characters" />
                <Field label="New password again" name="confirm" type="password" value={form.confirm} onChange={set} autoComplete="new-password" />
            </div>
            {error && <p className="ph-auth-error" role="alert">{error}</p>}
            <div className="ph-me-formactions">
                <button type="submit" className="ph-btn" disabled={busy}>{busy ? "Changing…" : "Change password"}</button>
                <button type="button" className="ph-link ph-me-cancel" onClick={onCancel}>Cancel</button>
            </div>
        </form>
    );
}

function Field({ label, hint, ...props }: { label: string; hint?: string; name: string; value: string; type?: string;
    autoComplete?: string; onChange: (e: ChangeEvent<HTMLInputElement>) => void }) {
    const id = `ph-me-${props.name}`;
    return (
        <div className="ph-auth-row">
            <label htmlFor={id}>{label}{hint ? <span className="ph-me-hint"> · {hint}</span> : null}</label>
            <input id={id} type="text" {...props} />
        </div>
    );
}

function MyNgos() {
    const [ngos, setNgos] = useState<Ngo[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        api<Ngo[]>("/ngo/getUserNgo")
            .then((d) => setNgos(Array.isArray(d) ? d : []))
            .catch(() => { setFailed(true); setNgos([]); });
    }, []);

    return (
        <section className="ph-me-ngos" aria-labelledby="ph-me-ngos-title">
            <h2 id="ph-me-ngos-title" className="ph-me-h2">Your NGO{ngos && ngos.length > 1 ? "s" : ""}</h2>
            {ngos === null ? (
                <p className="ph-me-empty">Reading your listings…</p>
            ) : failed ? (
                <p className="ph-me-empty">We couldn't load your listings just now.</p>
            ) : ngos.length === 0 ? (
                <p className="ph-me-empty">Your NGO isn't in the directory yet. Add its details, then post what you're raising money for.</p>
            ) : (
                <ul className="ph-me-ngolist">
                    {ngos.map((n) => (
                        <li key={n._id}>
                            <Link to={`/users/listing/${n._id}`}>
                                <span className="ph-me-ngoname">{n.name}</span>
                                <span className="ph-me-ngometa">
                                    {causeLabel(n.category)}{n.address ? ` · ${n.address}` : ""}
                                </span>
                                <span className="ph-me-ngogo">Edit and post tickets</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            {ngos !== null && !failed && (
                <Link to="/users/listing" className="ph-btn ph-me-addngo">
                    {ngos.length ? "List another NGO" : "List your NGO"}
                </Link>
            )}
        </section>
    );
}

function NextStep({ role }: { role: string }) {
    return (
        <section className="ph-me-next" aria-labelledby="ph-me-next-title">
            <h2 id="ph-me-next-title" className="ph-me-next-title">
                {role === "Admin" ? "Look after the directory" : "Find the next NGO to back"}
            </h2>
            <div>
                <p>
                    {role === "Admin"
                        ? "Review users, NGOs and fundraising tickets, and take down anything that doesn't hold up."
                        : "Browse by cause, read what each NGO is raising money for, and offer to help the ones you believe in."}
                </p>
                <Link to={role === "Admin" ? "/admin" : "/ngo"} className="ph-btn ph-btn-dark">
                    {role === "Admin" ? "Open the dashboard" : "Browse NGOs"}
                </Link>
            </div>
        </section>
    );
}
