"use client";

import TeacherActions from "./TeacherActions";

const AVATAR_COLORS = [
    "bg-blue-500",
    "bg-emerald-500",
    "bg-violet-500",
    "bg-amber-500",
    "bg-rose-500",
    "bg-cyan-600",
    "bg-indigo-500",
    "bg-teal-600",
];

function getInitials(name = "") {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getAvatarColor(name = "") {
    let hash = 0;
    for (const ch of String(name)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function TeacherAvatar({ name, image }) {
    if (image) {
        return (
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                <img src={image} alt={name} className="h-full w-full object-cover" />
            </div>
        );
    }

    return (
        <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm ${getAvatarColor(name)}`}
            aria-label={name}
        >
            {getInitials(name)}
        </div>
    );
}

export default function TeacherTable({ teachers, onDelete }) {
    return (
        <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[640px]">
                <thead>
                    <tr className="border-b border-slate-200/70 bg-slate-50/95">
                        <th className="px-4 py-4 text-left text-sm font-semibold text-slate-900 md:px-6">Name</th>
                        <th className="hidden px-4 py-4 text-left text-sm font-semibold text-slate-900 md:table-cell md:px-6">Email</th>
                        <th className="hidden px-4 py-4 text-left text-sm font-semibold text-slate-900 lg:table-cell lg:px-6">Phone</th>
                        <th className="px-4 py-4 text-left text-sm font-semibold text-slate-900 md:px-6">Status</th>
                        <th className="px-4 py-4 text-right text-sm font-semibold text-slate-900 md:px-6">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {teachers.length > 0 ? (
                        teachers.map((teacher) => (
                            <tr
                                key={teacher._id}
                                className="border-b border-slate-100 transition-colors hover:bg-slate-50/50"
                            >
                                <td className="px-4 py-4 md:px-6">
                                    <div className="flex items-center gap-3">
                                        <TeacherAvatar name={teacher.name} image={teacher.image} />
                                        <div className="min-w-0">
                                            <span className="block truncate text-sm font-semibold text-slate-900">{teacher.name}</span>
                                            <span className="block truncate text-xs text-slate-500 md:hidden">{teacher.email}</span>
                                        </div>
                                    </div>
                                </td>
                                <td className="hidden px-4 py-4 text-sm text-slate-600 md:table-cell md:px-6">
                                    <span className="block max-w-[220px] truncate">{teacher.email}</span>
                                </td>
                                <td className="hidden whitespace-nowrap px-4 py-4 text-sm text-slate-600 lg:table-cell lg:px-6">
                                    {teacher.phone || "—"}
                                </td>
                                <td className="whitespace-nowrap px-4 py-4 md:px-6">
                                    <span
                                        className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
                                            teacher.status === "Active" || !teacher.status
                                                ? "bg-emerald-50 text-emerald-700 ring-emerald-600/10"
                                                : "bg-slate-50 text-slate-600 ring-slate-500/10"
                                        }`}
                                    >
                                        {teacher.status || "Active"}
                                    </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-4 text-right md:px-6">
                                    <TeacherActions teacher={teacher} onDelete={onDelete} />
                                </td>
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td colSpan="5" className="px-6 py-12 text-center text-slate-400">
                                No teachers found
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}
