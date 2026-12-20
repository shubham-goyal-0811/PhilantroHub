import { useEffect, useState } from "react";
import { api } from "~/lib/api";

export default function TeamLink({ subject }: { subject: string }) {
    const [email, setEmail] = useState<string | null>(null);

    useEffect(() => {
        api<{ email: string | null }>("/users/team-contact")
            .then((d) => setEmail(d.email))
            .catch(() => {});
    }, []);

    if (!email) return <>write to the PhilantroHub team</>;
    return <a href={`mailto:${email}?subject=${encodeURIComponent(subject)}`}>write to the PhilantroHub team</a>;
}
