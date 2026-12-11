"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    X,
    ShieldCheck,
    ChevronRight,
} from "lucide-react";
import {
    adminNavigation,
    teacherNavigation,
    studentNavigation,
} from "@/app/constants/navigation";

const menuItems = {
    admin: adminNavigation,
    teacher: teacherNavigation,
    student: studentNavigation,
};

const roleGradient = {
    admin: "from-amber-400 via-orange-500 to-rose-500",
    teacher: "from-indigo-500 via-violet-500 to-fuchsia-500",
    student: "from-emerald-500 via-cyan-500 to-sky-500",
};

export default function Sidebar({ user, onClose }) {
    const pathname = usePathname();
    const menus = menuItems[user?.role] || [];
    const gradient = roleGradient[user?.role] || roleGradient.student;
    const initial = user?.name?.charAt(0)?.toUpperCase() || "U";

    return (
        <div className="flex h-full flex-col overflow-hidden border-r border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500">
                        <ShieldCheck size={15} className="text-white" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold tracking-[-0.01em] text-[var(--text-primary)]">LMS Portal</p>
                </div>

                <div className="flex items-center gap-2">
                    <div
                        aria-hidden="true"
                        className={`flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br ${gradient} text-sm font-semibold text-white md:hidden`}
                    >
                        {initial}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] md:hidden"
                        aria-label="Close sidebar"
                    >
                        <X size={16} aria-hidden="true" />
                    </button>
                </div>
            </div>

            <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2" aria-label="Main navigation">
                {menus.map((menu) => {
                    const Icon = menu.icon;
                    const isActive =
                        pathname === menu.href ||
                        (menu.href !== "/dashboard/teacher" &&
                            menu.href !== "/dashboard/student" &&
                            menu.href !== "/dashboard/admin" &&
                            pathname.startsWith(menu.href));

                    return (
                        <Link
                            key={menu.href}
                            href={menu.href}
                            aria-current={isActive ? "page" : undefined}
                            className={`group flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
                                isActive
                                    ? "bg-[var(--accent-light)] font-medium text-[var(--accent)] shadow-[inset_2px_0_0_var(--accent)]"
                                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]"
                            }`}
                        >
                            <span className="flex items-center gap-2.5">
                                <span
                                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] ${
                                        isActive
                                            ? "bg-[var(--surface)] text-[var(--accent)]"
                                            : "bg-[var(--bg-main)] text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                                    }`}
                                >
                                    <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
                                </span>
                                <span>{menu.name}</span>
                            </span>
                            {isActive ? <ChevronRight size={14} className="text-[var(--accent)]" aria-hidden="true" /> : null}
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
