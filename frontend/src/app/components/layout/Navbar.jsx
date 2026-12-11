"use client";

import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { LogOut, Bell, Menu, ChevronDown, User, Search, Settings, Sun, Moon } from "lucide-react";

/* ── Breadcrumb label map ── */
const PAGE_LABELS = {
    "/dashboard/teacher":              "Dashboard",
    "/dashboard/teacher/courses":      "My Courses",
    "/dashboard/teacher/students":     "Students",
    "/dashboard/teacher/lessons":      "Lessons",
    "/dashboard/teacher/assignments":  "Assignments",
    "/dashboard/teacher/quizzes":      "Quizzes",
    "/dashboard/teacher/notifications":"Notifications",
    "/dashboard/teacher/messages":     "Messages",
    "/dashboard/teacher/analytics":    "Analytics & Reports",
    "/dashboard/teacher/profile":      "My Profile",
    "/dashboard/teacher/settings":     "Settings",
    "/dashboard/student":              "Dashboard",
    "/dashboard/student/my-courses":   "My Courses",
    "/dashboard/student/lessons":      "Lessons",
    "/dashboard/student/assignments":  "Assignments",
    "/dashboard/student/quizzes":      "Quizzes",
    "/dashboard/student/progress":     "Progress",
    "/dashboard/student/certificates": "Certificates",
    "/dashboard/student/notifications":"Notifications",
    "/dashboard/student/messages":     "Messages",
    "/dashboard/student/feedback":     "Feedback",
    "/dashboard/student/profile":      "Profile",
    "/dashboard/admin":                "Admin dashboard",
    "/dashboard/students":             "Students",
    "/dashboard/teachers":             "Teachers",
    "/dashboard/courses":              "Courses",
    "/dashboard/admin/categories":     "Categories",
    "/dashboard/admin/testimonials":   "Testimonials",
    "/dashboard/settings":             "Settings",
};

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;

function getPageLabel(pathname) {
    if (PAGE_LABELS[pathname]) return PAGE_LABELS[pathname];
    // Dynamic routes: drop record ids (never show a raw id as the title), then use the
    // longest known parent path, e.g. /dashboard/students/view/<id> -> "Students".
    const segments = pathname.split("/").filter(Boolean).filter((s) => !OBJECT_ID_PATTERN.test(s));
    for (let i = segments.length; i > 0; i--) {
        const parent = `/${segments.slice(0, i).join("/")}`;
        if (PAGE_LABELS[parent]) return PAGE_LABELS[parent];
    }
    const last = segments[segments.length - 1];
    return last ? last.charAt(0).toUpperCase() + last.slice(1) : "Dashboard";
}

// Small label above the page title. Each role gets its own wording.
const ROLE_EYEBROW = {
    admin: "Operations",
};

function getRoleBasePath(role) {
    if (role === "admin")   return "/dashboard/admin";
    if (role === "teacher") return "/dashboard/teacher";
    if (role === "student") return "/dashboard/student";
    return "/login";
}

// Shared look for square icon buttons in the navbar.
const iconButton =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

/* ── Theme toggle ── */
function ThemeToggle() {
    const [dark, setDark] = useState(false);

    useEffect(() => {
        const isDark = localStorage.getItem("theme") === "dark";
        // Read the saved theme once after mount. Reading it during render would
        // cause a hydration mismatch, since the server has no localStorage.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDark(isDark);
        document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    }, []);

    function toggle() {
        const next = !dark;
        setDark(next);
        document.documentElement.setAttribute("data-theme", next ? "dark" : "light");
        localStorage.setItem("theme", next ? "dark" : "light");
    }

    const label = dark ? "Switch to light mode" : "Switch to dark mode";

    return (
        <button
            type="button"
            onClick={toggle}
            aria-label={label}
            title={label}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${
                dark
                    ? "border-[#111A2E] bg-[#111A2E] text-white"
                    : "border-[var(--accent)]/25 bg-[var(--accent-light)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white"
            }`}
        >
            {dark ? <Sun size={16} strokeWidth={2} /> : <Moon size={16} strokeWidth={2} />}
        </button>
    );
}

/* ── Notifications with unread badge ── */
function NotificationBell({ user }) {
    const [count, setCount] = useState(0);

    useEffect(() => {
        if (!user?.role) return;

        async function fetchCount() {
            try {
                const res = await fetch("/api/notifications/unread-count", { cache: "no-store" });
                const data = await res.json();
                if (data.success) setCount(data.result?.count ?? 0);
            } catch {}
        }

        fetchCount();
        const interval = setInterval(fetchCount, 30000);
        return () => clearInterval(interval);
    }, [user?.role]);

    const href = user?.role ? `${getRoleBasePath(user.role)}/notifications` : "#";
    const label = count > 0 ? `Notifications, ${count} unread` : "Notifications";

    return (
        <Link href={href} className={`relative ${iconButton}`} aria-label={label} title="Notifications">
            <Bell size={16} strokeWidth={1.75} />
            {count > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-bold text-white ring-2 ring-[var(--surface)]">
                    {count > 9 ? "9+" : count}
                </span>
            )}
        </Link>
    );
}

/* ── User menu ── */
function UserDropdown({ user, onLogout, loading }) {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        function handlePointer(e) {
            if (ref.current && !ref.current.contains(e.target)) setOpen(false);
        }
        function handleKey(e) {
            if (e.key === "Escape") setOpen(false);
        }
        document.addEventListener("mousedown", handlePointer);
        document.addEventListener("keydown", handleKey);
        return () => {
            document.removeEventListener("mousedown", handlePointer);
            document.removeEventListener("keydown", handleKey);
        };
    }, []);

    const initial = user?.name?.charAt(0)?.toUpperCase() || "U";
    const basePath = getRoleBasePath(user?.role);
    const itemClass =
        "flex w-full items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--accent-light)] hover:text-[var(--accent)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]";

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={open}
                className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-1.5 pr-2.5 transition-colors hover:bg-[var(--surface-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
                {user?.image ? (
                    <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-[var(--border)]">
                        <Image
                            src={user.image}
                            alt=""
                            fill
                            sizes="32px"
                            className="object-cover"
                            unoptimized
                        />
                    </span>
                ) : (
                    <span
                        aria-hidden="true"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-semibold text-white"
                    >
                        {initial}
                    </span>
                )}

                <span className="hidden text-left sm:block">
                    <span className="block text-sm font-semibold leading-tight text-[var(--text-primary)]">{user?.name}</span>
                    <span className="block text-xs capitalize text-[var(--text-muted)]">{user?.role}</span>
                </span>

                <ChevronDown
                    size={14}
                    strokeWidth={2}
                    aria-hidden="true"
                    className={`text-[var(--text-muted)] transition-transform ${open ? "rotate-180" : ""}`}
                />
            </button>

            {open && (
                <div
                    role="menu"
                    className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-md)]"
                >
                    <div className="border-b border-[var(--border-subtle)] px-4 py-3">
                        <p className="text-sm font-semibold text-[var(--text-primary)]">{user?.name}</p>
                        <p className="mt-0.5 text-xs capitalize text-[var(--text-muted)]">{user?.role}</p>
                    </div>

                    <div className="p-1.5">
                        <Link role="menuitem" href={`${basePath}/profile`} onClick={() => setOpen(false)} className={itemClass}>
                            <User size={15} strokeWidth={1.75} aria-hidden="true" />
                            My profile
                        </Link>
                        <Link role="menuitem" href={`${basePath}/settings`} onClick={() => setOpen(false)} className={itemClass}>
                            <Settings size={15} strokeWidth={1.75} aria-hidden="true" />
                            Settings
                        </Link>
                    </div>

                    <div className="border-t border-[var(--border-subtle)] p-1.5">
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setOpen(false);
                                onLogout();
                            }}
                            disabled={loading}
                            className={`${itemClass} text-red-600 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60`}
                        >
                            <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
                            {loading ? "Signing out…" : "Sign out"}
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

/* ── Search ── */
function SearchBar({ user }) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const router = useRouter();
    const ref = useRef(null);

    useEffect(() => {
        function handlePointer(e) {
            if (ref.current && !ref.current.contains(e.target)) setIsOpen(false);
        }
        function handleKey(e) {
            if (e.key === "Escape") setIsOpen(false);
        }
        document.addEventListener("mousedown", handlePointer);
        document.addEventListener("keydown", handleKey);
        return () => {
            document.removeEventListener("mousedown", handlePointer);
            document.removeEventListener("keydown", handleKey);
        };
    }, []);

    const handleSearch = (e) => {
        e.preventDefault();
        const query = searchQuery.trim();
        if (!query) return;

        const role = user?.role;
        const q = encodeURIComponent(query);
        const lower = query.toLowerCase();

        if (role === "admin") {
            router.push("/dashboard/admin/search");
        } else if (role === "teacher") {
            if (lower.includes("student")) router.push(`/dashboard/teacher/students?search=${q}`);
            else if (lower.includes("grade")) router.push(`/dashboard/teacher/grade-book?search=${q}`);
            else if (lower.includes("announce")) router.push(`/dashboard/teacher/announcements?search=${q}`);
            else router.push(`/dashboard/teacher/courses?search=${q}`);
        }

        setSearchQuery("");
        setIsOpen(false);
    };

    const hints =
        user?.role === "admin"
            ? ["Students, teachers and courses", "Certificates and enrollments"]
            : ["\"student\" to find students", "\"grade\" to open the grade book", "\"announce\" for announcements", "A course name to find courses"];

    return (
        <div ref={ref} className="relative">
            <button
                type="button"
                onClick={() => setIsOpen((v) => !v)}
                aria-expanded={isOpen}
                className="hidden h-10 w-56 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] sm:flex"
            >
                <Search size={14} aria-hidden="true" />
                <span>Search</span>
            </button>

            {isOpen && (
                <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-80 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[var(--shadow-md)]">
                    <form onSubmit={handleSearch}>
                        <label className="sr-only" htmlFor="navbar-search">Search</label>
                        <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg-main)] px-3 py-2 focus-within:border-[var(--accent)]">
                            <Search size={14} aria-hidden="true" className="text-[var(--text-muted)]" />
                            <input
                                id="navbar-search"
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search…"
                                className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
                                autoFocus
                            />
                        </div>
                        <div className="mt-3 text-xs text-[var(--text-secondary)]">
                            <p className="font-medium text-[var(--text-primary)]">Try searching for</p>
                            <ul className="mt-1.5 space-y-1">
                                {hints.map((hint) => (
                                    <li key={hint}>• {hint}</li>
                                ))}
                            </ul>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}

/* ── Main navbar ── */
export default function Navbar({ user, onMenuClick }) {
    const router   = useRouter();
    const pathname = usePathname();
    const [loading, setLoading] = useState(false);

    const pageLabel = getPageLabel(pathname);
    const isTeacherDashboard = pathname === "/dashboard/teacher";
    const isStudentDashboard = pathname === "/dashboard/student";
    const eyebrow = isTeacherDashboard
        ? "Teaching workspace"
        : isStudentDashboard
            ? "Learning dashboard"
            : ROLE_EYEBROW[user?.role] || "Workspace";
    const pageTitle = isTeacherDashboard
        ? `Welcome back, ${user?.name || "teacher"}.`
        : isStudentDashboard
            ? `Welcome back, ${user?.name || "student"}.`
            : pageLabel;
    const pageSubtitle = isTeacherDashboard
        ? "Overview of your active courses, assignments to grade, and teaching metrics."
        : isStudentDashboard
            ? "Ready to jump back into your studies? Review your progress and continue where you left off."
            : "";

    async function handleLogout() {
        setLoading(true);
        try {
            await fetch("/api/auth/logout", { method: "POST" });
            router.push("/login");
            router.refresh();
        } finally {
            setLoading(false);
        }
    }

    return (
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
                <button
                    type="button"
                    onClick={onMenuClick}
                    className={`${iconButton} md:hidden`}
                    aria-label="Open sidebar"
                >
                    <Menu size={16} strokeWidth={2} />
                </button>

                <div className="min-w-0">
                    <p className="hidden truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] sm:block">{eyebrow}</p>
                    <h1 className="truncate text-sm font-semibold tracking-[-0.01em] text-[var(--text-primary)] sm:text-base">
                        {isTeacherDashboard || isStudentDashboard ? (
                            <>
                                <span className="sm:hidden">Dashboard</span>
                                <span className="hidden sm:inline">{pageTitle}</span>
                            </>
                        ) : (
                            pageTitle
                        )}
                    </h1>
                    {pageSubtitle && (
                        <p className="hidden truncate text-xs text-[var(--text-secondary)] lg:block">{pageSubtitle}</p>
                    )}
                </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
                <SearchBar user={user} />
                <ThemeToggle />
                <NotificationBell user={user} />
                <UserDropdown user={user} onLogout={handleLogout} loading={loading} />
            </div>
        </header>
    );
}
