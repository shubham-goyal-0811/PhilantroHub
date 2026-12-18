import { Link } from "react-router";
import { useAuth } from "~/lib/auth";

/** "List your NGO": straight to the form for NGO accounts, to signup for everyone else. */
export default function ListNgoLink({ className }: { className?: string }) {
    const { isAuthenticated, role } = useAuth();
    return (
        <Link to={isAuthenticated && role === "NGO" ? "/users/listing" : "/login/signup"} className={className}>
            List your NGO
        </Link>
    );
}
