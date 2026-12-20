import type { Route } from "./+types/login";
import { pageMeta } from "~/lib/seo";
import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from "~/lib/auth";
import "~/styles/landing.css";
import "~/styles/auth.css";

// The backend looks a user up by username, email OR mobile number. One field takes
// any of them; we work out which it is and send the other two empty, as before.
function toCredentials(id: string) {
    const v = id.trim();
    if (v.includes('@')) return { username: '', email: v, mobileNo: '' };
    if (/^\+?[\d\s-]{7,}$/.test(v)) return { username: '', email: '', mobileNo: v.replace(/[\s-]/g, '').replace(/^(\+91|0)/, '') };
    // signup stores usernames in lowercase
    return { username: v.toLowerCase(), email: '', mobileNo: '' };
}

export function meta({ matches }: Route.MetaArgs) {
    return pageMeta({
        title: "Log in · PhilantroHub",
        description: "Log in to PhilantroHub to follow the NGOs you back, or to manage your NGO's listing and fundraising tickets.",
        path: "/login",
        origin: matches[0].loaderData?.origin,
    });
}

export default function Login() {
    const location = useLocation();
    const justRegistered = location.state?.registered === true;
    const [identifier, setIdentifier] = useState<string>(location.state?.username || '');
    const [password, setPassword] = useState('');
    const [showPass, setShowPass] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const navigate = useNavigate();
    const { login } = useAuth();

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!identifier.trim()) {
            setError('Enter your username, email or mobile number.');
            return;
        }
        if (!password) {
            setError('Enter your password.');
            return;
        }
        setError('');
        setBusy(true);

        const creds = toCredentials(identifier);
        axios.post('/api/v1/users/login', { ...creds, password }, { withCredentials: true })
            .then((response) => {
                const user = response.data?.data?.user || {};
                login({ username: user.username || creds.username, role: user.role });
                navigate(user.role === 'Admin' ? '/admin' : '/');
            })
            .catch((err) => {
                const status = err.response?.status;
                if (status === 404) setError('No account matches that username, email or mobile number.');
                else if (status === 401) setError('That password is not right. Try again.');
                else if (status === 429) setError('Too many failed attempts. Try again in 15 minutes.');
                else setError('We could not log you in just now. Check your connection and try again.');
                setBusy(false);
            });
    };

    return (
        <div className="ph ph-auth">
            <figure className="ph-auth-fig">
                <img
                    src="/landing/women-self-help-group-foundation.jpg"
                    alt="A women's self-help group meeting in a village in Cuddalore, Tamil Nadu"
                    width="1600"
                    height="1200"
                />
                <figcaption>Women's self-help group, Cuddalore, Tamil Nadu</figcaption>
            </figure>

            <div className="ph-auth-side">
                <header className="ph-auth-nav">
                    <Link to="/" className="ph-wordmark">PhilantroHub</Link>
                    <Link to="/ngo" className="ph-link">Browse NGOs</Link>
                </header>

                <main className="ph-auth-main">
                    <h1 className="ph-auth-title">Welcome back</h1>
                    <p className="ph-auth-lead">
                        Log in to follow the NGOs you back, or to post a fundraising ticket for your own.
                    </p>

                    {justRegistered && !error && (
                        <p className="ph-auth-ok" role="status">
                            {location.state?.role === "NGO"
                                ? "Your NGO account is ready. Log in now; your listing goes public once an admin has checked your Darpan ID."
                                : "Your account is ready. Log in with the password you just chose."}
                        </p>
                    )}

                    <form className="ph-auth-form" onSubmit={handleSubmit} noValidate>
                        <div className="ph-auth-row">
                            <label htmlFor="identifier">Username, email or mobile</label>
                            <input
                                id="identifier"
                                name="identifier"
                                type="text"
                                autoComplete="username"
                                autoCapitalize="none"
                                spellCheck="false"
                                value={identifier}
                                onChange={(e) => setIdentifier(e.target.value)}
                                aria-invalid={!!error && !identifier.trim()}
                                required
                            />
                        </div>

                        <div className="ph-auth-row">
                            <label htmlFor="password">Password</label>
                            <div className="ph-auth-pass">
                                <input
                                    id="password"
                                    name="password"
                                    type={showPass ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    minLength={4}
                                    maxLength={20}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    aria-invalid={!!error && !!identifier.trim() && !password}
                                    required
                                />
                                <button
                                    type="button"
                                    className="ph-auth-toggle"
                                    onClick={() => setShowPass((s) => !s)}
                                    aria-pressed={showPass}
                                >
                                    {showPass ? 'Hide' : 'Show'}
                                </button>
                            </div>
                        </div>

                        {error && <p className="ph-auth-error" role="alert">{error}</p>}

                        <button type="submit" className="ph-btn ph-auth-submit" disabled={busy}>
                            {busy ? 'Logging in…' : 'Log in'}
                        </button>
                    </form>

                    <p className="ph-auth-alt">
                        New to PhilantroHub? <Link to="/login/signup">Create an account</Link>, as a donor or for your NGO.
                    </p>
                </main>
            </div>
        </div>
    );
}
