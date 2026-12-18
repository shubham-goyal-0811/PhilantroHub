import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "./AuthContext";

// The plain bar used on inner pages: wordmark, a few links, one account action.
export default function SiteNav() {
    const { isAuthenticated, role } = useAuth();
    return (
        <header className="ph-nav ph-nav-static">
            <Link to="/" className="ph-wordmark">PhilantroHub</Link>
            <nav aria-label="Main">
                <Link to="/">Home</Link>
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
