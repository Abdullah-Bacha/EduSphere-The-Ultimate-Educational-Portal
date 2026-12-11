import Link from "next/link";

// Icon tints. Each pairs a light background with a readable foreground.
const tones = {
    indigo: "bg-[var(--accent-light)] text-[var(--accent)]",
    sky: "bg-sky-50 text-sky-600",
    violet: "bg-violet-50 text-violet-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
    rose: "bg-rose-50 text-rose-600",
    teal: "bg-teal-50 text-teal-600",
};

/**
 * A metric tile for dashboards.
 * Pass `href` to make the whole tile a link.
 */
export default function StatCard({ title, value, icon, hint, tone = "indigo", href }) {
    const body = (
        <div className="flex h-full flex-col gap-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-card)] transition-shadow duration-200 hover:shadow-[var(--shadow-card-hover)]">
            <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-[var(--text-secondary)]">{title}</p>
                <span
                    aria-hidden="true"
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] ${tones[tone] || tones.indigo}`}
                >
                    {icon}
                </span>
            </div>
            <div>
                <p className="text-3xl font-semibold tracking-tight text-[var(--text-primary)]">{value ?? "—"}</p>
                {hint ? <p className="mt-1 text-xs text-[var(--text-muted)]">{hint}</p> : null}
            </div>
        </div>
    );

    if (href) {
        return (
            <Link
                href={href}
                className="block rounded-[var(--radius-lg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
                {body}
            </Link>
        );
    }

    return body;
}
