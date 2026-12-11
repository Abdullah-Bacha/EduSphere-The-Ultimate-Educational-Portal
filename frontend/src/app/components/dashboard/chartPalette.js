// Chart colours for Recharts. SVG props can't reliably read CSS variables,
// so these hex values mirror the design tokens in globals.css.
export const chartColors = {
    students: "#0ea5e9", // sky
    teachers: "#8b5cf6", // violet
    users: "#10b981", // emerald
    courses: "#6366f1", // indigo (matches --accent)
    categories: "#f59e0b", // amber
    lessons: "#14b8a6", // teal
    assignments: "#f43f5e", // rose
    quizzes: "#a855f7", // purple
    certificates: "#22c55e", // green
    grid: "#e2e8f0", // matches --border
    axis: "#64748b", // matches --text-secondary
};

export const tooltipStyles = {
    contentStyle: {
        background: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: 10,
        color: "#0f172a",
        fontSize: 13,
        boxShadow: "0 8px 24px -8px rgba(15,23,42,0.18)",
    },
    cursor: { fill: "rgba(99,102,241,0.06)" },
};
