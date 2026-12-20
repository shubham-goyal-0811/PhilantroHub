// The 14 categories an NGO must choose from when it registers (ngo.model.js),
// paired with the short label shown to visitors.
export const CAUSES: [string, string][] = [
    ["Disaster Relief NGOs", "Disaster relief"],
    ["Educational NGOs", "Education"],
    ["Healthcare NGOs", "Healthcare"],
    ["Women Empowerment NGOs", "Women's empowerment"],
    ["Rural Development NGOs", "Rural development"],
    ["Environmental NGOs", "Environment"],
    ["Social Welfare Organizations", "Social welfare"],
    ["Charitable Organizations", "Charity"],
    ["Advocacy NGOs", "Advocacy"],
    ["Youth and Sports NGOs", "Youth and sport"],
    ["Microfinance NGOs", "Microfinance"],
    ["Cultural NGOs", "Culture"],
    ["Research and Policy NGOs", "Research and policy"],
    ["Religious NGOs", "Faith-based"],
];

export const causeLabel = (value?: string) => CAUSES.find((c) => c[0] === value)?.[1] || value || "Uncategorised";

// Ticket amounts are stored as free text ("45000", "2,50,000"). Show plain numbers
// as rupees in Indian grouping; leave anything else exactly as the NGO wrote it.
export function formatAmount(amount: unknown) {
    const raw = String(amount ?? "").trim();
    const digits = raw.replace(/[,\s₹]/g, "");
    if (/^\d+(\.\d+)?$/.test(digits)) return `₹${Number(digits).toLocaleString("en-IN")}`;
    return raw;
}

export function amountValue(amount: unknown) {
    const digits = String(amount ?? "").replace(/[,\s₹]/g, "");
    return /^\d+(\.\d+)?$/.test(digits) ? Number(digits) : 0;
}
