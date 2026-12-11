// Formats a count for display, e.g. 1200 -> "1K+", 50 -> "50+".
export function formatCount(n) {
    const value = Number(n) || 0;
    if (value >= 1000) return `${Math.floor(value / 1000)}K+`;
    return `${value}+`;
}
