import { useEffect, useState } from "react";
import { useRevalidator } from "react-router";

const TRIES = 10;
const WAIT_MS = 4000;

export function useAutoRetry(failed: boolean) {
    const { state, revalidate } = useRevalidator();
    const [tries, setTries] = useState(0);

    useEffect(() => {
        if (!failed || state !== "idle" || tries >= TRIES) return;
        const timer = setTimeout(() => {
            setTries((n) => n + 1);
            revalidate();
        }, WAIT_MS);
        return () => clearTimeout(timer);
    }, [failed, state, tries, revalidate]);

    return failed && tries >= TRIES && state === "idle";
}
