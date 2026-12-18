// Escape search text so characters like "(" or "+" are matched literally
// instead of being read as a (possibly invalid) regular expression.
export const escapeRegex = (text) => String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
