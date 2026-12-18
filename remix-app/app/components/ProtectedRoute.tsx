import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { useAuth } from "~/lib/auth";
import type { Role } from "~/lib/types";

/** Client-side UX guard only; the server still enforces RBAC on every request. */
export default function ProtectedRoute({ children, allowedRoles }: { children: ReactNode; allowedRoles?: Role[] }) {
    const { ready, isAuthenticated, role } = useAuth();
    if (!ready) return null; // wait for localStorage before deciding
    if (!isAuthenticated) return <Navigate to="/login" replace />;
    if (allowedRoles?.length && !allowedRoles.includes(role)) return <Navigate to="/" replace />;
    return <>{children}</>;
}
