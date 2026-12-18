import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Role } from "./types";

interface AuthState {
    isAuthenticated: boolean;
    username: string;
    role: Role;
    /** false until localStorage has been read in the browser; guards wait on it. */
    ready: boolean;
    login: (user: { username: string; role?: Role }) => void;
    logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

// Auth state lives in localStorage, which only exists in the browser. The server
// render always starts signed out; the real state is read after hydration.
export function AuthProvider({ children }: { children: ReactNode }) {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [username, setUsername] = useState("");
    const [role, setRole] = useState<Role>("");
    const [ready, setReady] = useState(false);

    useEffect(() => {
        setIsAuthenticated(localStorage.getItem("isAuthenticated") === "true");
        setUsername(localStorage.getItem("username") || "");
        setRole((localStorage.getItem("role") as Role) || "");
        setReady(true);
    }, []);

    const login: AuthState["login"] = (user) => {
        setIsAuthenticated(true);
        setUsername(user.username);
        setRole(user.role || "");
        localStorage.setItem("isAuthenticated", "true");
        localStorage.setItem("username", user.username);
        localStorage.setItem("role", user.role || "");
    };

    const logout = () => {
        setIsAuthenticated(false);
        setUsername("");
        setRole("");
        localStorage.removeItem("isAuthenticated");
        localStorage.removeItem("username");
        localStorage.removeItem("role");
    };

    return (
        <AuthContext.Provider value={{ isAuthenticated, username, role, ready, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
    return ctx;
}
