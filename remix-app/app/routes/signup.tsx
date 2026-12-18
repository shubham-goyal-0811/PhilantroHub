import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { DARPAN_ID, normaliseDarpan } from "~/lib/types";
import "~/styles/landing.css";
import "~/styles/auth.css";
import "~/styles/signup.css";

export function meta() {
    return [{ title: "Create an account · PhilantroHub" }];
}

type Role = "User" | "NGO";
type FieldName = "fullName" | "username" | "email" | "mobileNo" | "password" | "confirmpassword" | "darpanId" | "idProof" | "avatar" | "NGODOC";
type Errors = Partial<Record<FieldName, string>>;

const MAX_MB = 5;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE = /^[6-9]\d{9}$/; // Indian mobile numbers, as the backend checks them
const USERNAME = /^[a-z0-9._]{3,30}$/;

function validate(f: Form, role: Role): Errors {
    const e: Errors = {};
    if (!f.fullName.trim()) e.fullName = "Enter your full name.";
    if (!USERNAME.test(f.username.trim().toLowerCase()))
        e.username = "3 to 30 characters: letters, numbers, dots or underscores.";
    if (!EMAIL.test(f.email.trim())) e.email = "Enter an email address like name@example.com.";
    if (!MOBILE.test(f.mobileNo.replace(/[\s-]/g, "").replace(/^(\+91|0)/, "")))
        e.mobileNo = "Enter a 10-digit Indian mobile number.";
    if (f.password.length < 4 || f.password.length > 20) e.password = "Use 4 to 20 characters.";
    if (f.confirmpassword !== f.password) e.confirmpassword = "The two passwords don't match.";
    if (role === "NGO") {
        if (!DARPAN_ID.test(normaliseDarpan(f.darpanId)))
            e.darpanId = "Enter the ID exactly as NGO Darpan shows it, like DL/2017/0123456.";
        if (!f.idProof) e.idProof = "Upload a photo or scan of your identity document.";
        if (!f.NGODOC) e.NGODOC = "Upload your NGO's registration certificate.";
    }
    return e;
}

interface Form {
    fullName: string;
    username: string;
    email: string;
    mobileNo: string;
    password: string;
    confirmpassword: string;
    darpanId: string;
    idProof: File | null;
    avatar: File | null;
    NGODOC: File | null;
}

const EMPTY: Form = {
    fullName: "", username: "", email: "", mobileNo: "", password: "", confirmpassword: "", darpanId: "",
    idProof: null, avatar: null, NGODOC: null,
};

export default function Signup() {
    const navigate = useNavigate();
    const [role, setRole] = useState<Role>("User");
    const [form, setForm] = useState<Form>(EMPTY);
    const [errors, setErrors] = useState<Errors>({});
    const [formError, setFormError] = useState("");
    const [busy, setBusy] = useState(false);
    const [showPass, setShowPass] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);

    const setText = (e: ChangeEvent<HTMLInputElement>) => {
        const name = e.target.name as FieldName;
        setForm((f) => ({ ...f, [name]: e.target.value }));
        if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
        if (formError) setFormError("");
    };

    const setFile = (name: "idProof" | "avatar" | "NGODOC", file: File | null) => {
        if (file && file.size > MAX_MB * 1024 * 1024) {
            setErrors((x) => ({ ...x, [name]: `That file is over ${MAX_MB} MB. Choose a smaller one.` }));
            return;
        }
        if (file && name === "avatar" && !file.type.startsWith("image/")) {
            setErrors((x) => ({ ...x, avatar: "Your photo needs to be an image (JPG or PNG)." }));
            return;
        }
        setForm((f) => ({ ...f, [name]: file }));
        setErrors((x) => ({ ...x, [name]: undefined }));
        setFormError("");
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        const found = validate(form, role);
        setErrors(found);
        if (Object.keys(found).length) {
            setFormError("Some details need another look. They're marked below.");
            // move focus to the first field with a problem
            const first = Object.keys(found)[0];
            requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`#su-${first}`)?.focus());
            return;
        }
        setFormError("");
        setBusy(true);

        const username = form.username.trim().toLowerCase();
        const body = new FormData();
        body.append("fullName", form.fullName.trim());
        body.append("username", username);
        body.append("email", form.email.trim());
        body.append("mobileNo", form.mobileNo.replace(/[\s-]/g, "").replace(/^(\+91|0)/, ""));
        body.append("password", form.password);
        body.append("confirmpassword", form.confirmpassword);
        body.append("role", role);
        if (role === "NGO") body.append("darpanId", normaliseDarpan(form.darpanId));
        if (role === "NGO" && form.idProof) body.append("idProof", form.idProof);
        if (form.avatar) body.append("avatar", form.avatar);
        if (role === "NGO" && form.NGODOC) body.append("NGODOC", form.NGODOC);

        try {
            const res = await fetch("/api/v1/users/register", { method: "POST", body, credentials: "include" });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setFormError(
                    res.status === 409
                        ? data?.message?.includes("Darpan")
                        ? "An account with this NGO Darpan ID already exists. If it's yours, log in instead."
                        : "An account with this email, username or mobile number already exists."
                        : data?.message && res.status < 500
                          ? `${data.message}.`
                          : "We couldn't create your account just now. Please try again in a moment."
                );
                setBusy(false);
                return;
            }
            navigate("/login", { state: { registered: true, username, role } });
        } catch {
            setFormError("We couldn't reach PhilantroHub. Check your connection and try again.");
            setBusy(false);
        }
    };

    const err = (name: FieldName) =>
        errors[name] ? <p className="ph-su-err" id={`su-${name}-err`}>{errors[name]}</p> : null;
    const aria = (name: FieldName) => ({
        "aria-invalid": !!errors[name],
        "aria-describedby": errors[name] ? `su-${name}-err` : undefined,
    });

    return (
        <div className="ph ph-auth ph-su">
            <figure className="ph-auth-fig">
                <img
                    src="/landing/a-group-of-volunteers-helping-with-daily.jpg"
                    alt="Volunteers preparing vegetables for the langar at the Golden Temple, Amritsar"
                    width="1600"
                    height="1200"
                />
                <figcaption>Volunteers at the langar, Golden Temple, Amritsar</figcaption>
            </figure>

            <div className="ph-auth-side">
                <header className="ph-auth-nav">
                    <Link to="/" className="ph-wordmark">PhilantroHub</Link>
                    <Link to="/login" className="ph-link">Log in</Link>
                </header>

                <main className="ph-auth-main ph-su-main">
                    <h1 className="ph-auth-title">Join PhilantroHub</h1>
                    <p className="ph-auth-lead">
                        One account to back the NGOs you believe in, or to list your own and raise money for its work.
                    </p>

                    <form ref={formRef} className="ph-auth-form" onSubmit={submit} noValidate>
                        <fieldset className="ph-su-role">
                            <legend>I'm joining as</legend>
                            <label className={role === "User" ? "is-on" : ""}>
                                <input type="radio" name="role" value="User" checked={role === "User"} onChange={() => setRole("User")} />
                                <span className="ph-su-role-name">A donor</span>
                                <span className="ph-su-role-note">Find NGOs and back their fundraising tickets.</span>
                            </label>
                            <label className={role === "NGO" ? "is-on" : ""}>
                                <input type="radio" name="role" value="NGO" checked={role === "NGO"} onChange={() => setRole("NGO")} />
                                <span className="ph-su-role-name">An NGO</span>
                                <span className="ph-su-role-note">List your organisation and post what you're raising for.</span>
                            </label>
                        </fieldset>

                        <section className="ph-su-group" aria-labelledby="su-about">
                            <h2 id="su-about" className="ph-su-h2">About you</h2>
                            <div className="ph-su-grid">
                                <div className="ph-auth-row ph-su-wide">
                                    <label htmlFor="su-fullName">Full name</label>
                                    <input id="su-fullName" name="fullName" autoComplete="name" value={form.fullName} onChange={setText} {...aria("fullName")} />
                                    {err("fullName")}
                                </div>
                                <div className="ph-auth-row">
                                    <label htmlFor="su-username">Username</label>
                                    <input id="su-username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false}
                                        value={form.username} onChange={setText} {...aria("username")} />
                                    {err("username")}
                                </div>
                                <div className="ph-auth-row">
                                    <label htmlFor="su-mobileNo">Mobile number</label>
                                    <input id="su-mobileNo" name="mobileNo" type="tel" inputMode="numeric" autoComplete="tel-national"
                                        placeholder="98765 43210" value={form.mobileNo} onChange={setText} {...aria("mobileNo")} />
                                    {err("mobileNo")}
                                </div>
                                <div className="ph-auth-row ph-su-wide">
                                    <label htmlFor="su-email">Email</label>
                                    <input id="su-email" name="email" type="email" autoComplete="email" value={form.email} onChange={setText} {...aria("email")} />
                                    {err("email")}
                                </div>
                                <div className="ph-auth-row">
                                    <label htmlFor="su-password">Password</label>
                                    <div className="ph-auth-pass">
                                        <input id="su-password" name="password" type={showPass ? "text" : "password"} autoComplete="new-password"
                                            value={form.password} onChange={setText} {...aria("password")} />
                                        <button type="button" className="ph-auth-toggle" onClick={() => setShowPass((s) => !s)} aria-pressed={showPass}>
                                            {showPass ? "Hide" : "Show"}
                                        </button>
                                    </div>
                                    {err("password") || <p className="ph-su-hint">4 to 20 characters.</p>}
                                </div>
                                <div className="ph-auth-row">
                                    <label htmlFor="su-confirmpassword">Password again</label>
                                    <input id="su-confirmpassword" name="confirmpassword" type={showPass ? "text" : "password"} autoComplete="new-password"
                                        value={form.confirmpassword} onChange={setText} {...aria("confirmpassword")} />
                                    {err("confirmpassword")}
                                </div>
                            </div>
                        </section>

                        <section className="ph-su-group" aria-labelledby="su-docs">
                            <h2 id="su-docs" className="ph-su-h2">{role === "NGO" ? "Verification" : "Your photo"}</h2>
                            {role === "NGO" ? (
                                <>
                                    <p className="ph-su-intro">
                                        Every NGO is checked before it appears in the directory. An admin matches your Darpan ID
                                        against NITI Aayog's NGO Darpan registry and looks over your documents; only admins see them.
                                    </p>
                                    <div className="ph-auth-row">
                                        <label htmlFor="su-darpanId">NGO Darpan ID</label>
                                        <input id="su-darpanId" name="darpanId" autoCapitalize="characters" spellCheck={false}
                                            placeholder="DL/2017/0123456" value={form.darpanId} onChange={setText} {...aria("darpanId")} />
                                        {err("darpanId") || (
                                            <p className="ph-su-hint">
                                                The unique ID on your NGO Darpan page. No ID yet?{" "}
                                                <a href="https://ngodarpan.gov.in/" target="_blank" rel="noreferrer">Sign up on NGO Darpan</a> first; it's free.
                                            </p>
                                        )}
                                    </div>
                                    <FileField
                                        name="idProof" label="Your identity document" required
                                        note="For the person running this account: PAN card, voter ID, passport or driving licence. If you use Aadhaar, upload the masked copy from UIDAI or DigiLocker."
                                        accept="image/*,application/pdf" file={form.idProof} error={errors.idProof} onPick={setFile}
                                    />
                                    <FileField
                                        name="NGODOC" label="NGO registration certificate" required
                                        note="Trust deed, society registration or Section 8 certificate."
                                        accept="image/*,application/pdf" file={form.NGODOC} error={errors.NGODOC} onPick={setFile}
                                    />
                                </>
                            ) : (
                                <p className="ph-su-intro">
                                    Donors don't need to upload any ID. Add a photo if you like; you can also do it later from your profile.
                                </p>
                            )}
                            <FileField
                                name="avatar" label="Profile photo"
                                note="Optional. Shown on your profile."
                                accept="image/*" file={form.avatar} error={errors.avatar} onPick={setFile}
                            />
                        </section>

                        {formError && <p className="ph-auth-error" role="alert">{formError}</p>}

                        <button type="submit" className="ph-btn ph-auth-submit" disabled={busy}>
                            {busy ? "Creating your account…" : role === "NGO" ? "Create NGO account" : "Create account"}
                        </button>
                    </form>

                    <p className="ph-auth-alt">
                        Already have an account? <Link to="/login">Log in</Link>.
                    </p>
                </main>
            </div>
        </div>
    );
}

function FileField({ name, label, note, accept, file, error, required, onPick }: {
    name: "idProof" | "avatar" | "NGODOC";
    label: string;
    note: string;
    accept: string;
    file: File | null;
    error?: string;
    required?: boolean;
    onPick: (name: "idProof" | "avatar" | "NGODOC", file: File | null) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    const id = `su-${name}`;
    // One object URL per chosen file, released when the file changes or the field unmounts.
    const preview = useMemo(() => (file && file.type.startsWith("image/") ? URL.createObjectURL(file) : null), [file]);
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
    const size = file ? `${(file.size / 1024 / 1024).toFixed(file.size > 1024 * 1024 ? 1 : 2)} MB` : "";

    return (
        <div className={`ph-su-file ${file ? "has-file" : ""} ${error ? "has-error" : ""}`}>
            <div className="ph-su-file-text">
                <p className="ph-su-file-label" id={`${id}-label`}>
                    {label}{required ? "" : <span className="ph-su-optional"> (optional)</span>}
                </p>
                <p className="ph-su-file-note" id={`${id}-note`}>{note}</p>
                {file && (
                    <p className="ph-su-file-chosen">
                        {file.name} · {size}{" "}
                        <button type="button" className="ph-su-file-remove" onClick={() => onPick(name, null)}>Remove</button>
                    </p>
                )}
                {error && <p className="ph-su-err" id={`${id}-err`}>{error}</p>}
            </div>
            <div className="ph-su-file-pick">
                {preview && <img src={preview} alt="" />}
                <button
                    type="button"
                    id={id}
                    className="ph-btn ph-btn-alt"
                    aria-labelledby={`${id}-label`}
                    aria-describedby={`${id}-note${error ? ` ${id}-err` : ""}`}
                    onClick={() => input.current?.click()}
                >
                    {file ? "Replace" : "Choose file"}
                </button>
                <input
                    ref={input}
                    type="file"
                    accept={accept}
                    hidden
                    onChange={(e) => {
                        onPick(name, e.target.files?.[0] || null);
                        e.target.value = "";
                    }}
                />
            </div>
        </div>
    );
}
