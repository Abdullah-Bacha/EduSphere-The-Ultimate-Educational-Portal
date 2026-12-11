"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Navbar from "./Navbar";
import Sidebar from "./Sidebar";

const ROLE_HOME = {
    admin: "/dashboard/admin",
    teacher: "/dashboard/teacher",
    student: "/dashboard/student",
};

export default function DashboardLayout({ children, user }) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const pathname = usePathname();
    const homeHref = ROLE_HOME[user?.role];
    // Show the back link on every page except the role's home dashboard.
    const showBack = Boolean(homeHref) && pathname !== homeHref;

    return (
        <div className="dashboard-root">
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-30 bg-slate-950/55 backdrop-blur-[2px] md:hidden"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            <aside className={`sidebar-panel ${sidebarOpen ? "open" : ""}`}>
                <Sidebar user={user} onClose={() => setSidebarOpen(false)} />
            </aside>

            <div className="content-panel">
                <Navbar user={user} onMenuClick={() => setSidebarOpen(true)} />
                <main className="content-main">
                    <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
                        {showBack && (
                            <Link
                                href={homeHref}
                                className="mb-5 inline-flex h-9 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                            >
                                <ArrowLeft size={15} strokeWidth={1.75} aria-hidden="true" />
                                Back to dashboard
                            </Link>
                        )}
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
