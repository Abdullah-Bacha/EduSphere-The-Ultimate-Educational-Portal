"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, ClipboardList, Brain, Plus, Sparkles, Users, BarChart3, Play, CheckCircle2, Clock, AlertTriangle, RotateCw } from "lucide-react";
import SearchBar from "@/app/components/teacher/SearchBar";
import NotificationsDropdown from "@/app/components/teacher/NotificationsDropdown";
import CourseAnalytics from "@/app/components/teacher/CourseAnalytics";
import ExportButton from "@/app/components/teacher/ExportButton";
import FilterBar from "@/app/components/teacher/FilterBar";
import ActivityIcon from "@/app/components/teacher/ActivityIcon";
import GradeActions from "@/app/components/teacher/GradeActions";

/* ── Small shared pieces for this page ── */

function Section({ title, subtitle, action, children }) {
    return (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
            <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-base font-semibold tracking-[-0.01em] text-slate-900">{title}</h2>
                    {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
                </div>
                {action}
            </header>
            {children}
        </section>
    );
}

function EmptyState({ icon: Icon, title, text }) {
    return (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-500 shadow-sm">
                <Icon size={20} />
            </div>
            <h3 className="font-semibold text-slate-800">{title}</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{text}</p>
        </div>
    );
}

function StatusPill({ children }) {
    return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/10">
            <CheckCircle2 size={13} /> {children}
        </span>
    );
}

const TABLE_HEAD = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-500";

/* ── Page ── */

export default function TeacherDashboard() {
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [filters, setFilters] = useState({});

    const [reloadKey, setReloadKey] = useState(0);
    const reload = useCallback(() => setReloadKey((k) => k + 1), []);

    useEffect(() => {
    let cancelled = false;
    async function load() {
        try {
            const res = await fetch("/api/teacher/dashboard", {
                cache: "no-store",
                headers: { "Cache-Control": "no-cache" },
            });

            if (!res.ok) {
                console.error(`API error: ${res.status} ${res.statusText}`);
                setDashboard(null);
                setError(`The dashboard could not be loaded (error ${res.status}).`);
                return;
            }

            const data = await res.json();
            if (data.success) {
                setDashboard(data.data);
                setError("");
            } else {
                console.error("API returned failure:", data.message);
                setDashboard(null);
                setError(data.message || "The dashboard could not be loaded.");
            }
        } catch (err) {
            console.error("Error loading dashboard data:", err);
            setDashboard(null);
            setError("Network problem. Check your connection and try again.");
        } finally {
            if (!cancelled) setLoading(false);
        }
    }
    load();
    return () => {
        cancelled = true;
    };
    }, [reloadKey]);

    // Derived list: computed during render instead of copying into state via an effect.
    const filteredCourses = useMemo(() => {
        if (!dashboard) return [];

        // Copy first: .sort() below must not reorder dashboard data in place.
        let filtered = [...(dashboard.allCourses || [])];

        if (searchQuery) {
            filtered = filtered.filter((course) =>
                course.title.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        if (filters.status) {
            filtered = filtered.filter((course) => {
                if (filters.status === "active") return course.completion > 0;
                if (filters.status === "draft") return course.completion === 0;
                return true;
            });
        }

        if (filters.completion) {
            filtered = filtered.filter((course) => {
                const [min, max] = filters.completion.split("-").map(Number);
                return course.completion >= min && course.completion <= max;
            });
        }

        if (filters.sortBy) {
            const [field, order] = filters.sortBy.split("-");
            filtered.sort((a, b) => {
                let aVal, bVal;
                if (field === "name") {
                    aVal = a.title;
                    bVal = b.title;
                } else if (field === "students") {
                    aVal = a.studentCount;
                    bVal = b.studentCount;
                } else if (field === "completion") {
                    aVal = a.completion;
                    bVal = b.completion;
                }
                return order === "asc" ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1);
            });
        }

        return filtered;
    }, [searchQuery, filters, dashboard]);

    const formatDate = (date) =>
        new Date(date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

    const formatTime = (date) =>
        new Date(date).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

    /* Loading: skeleton with the same shape as the loaded page. */
    if (loading) {
        return (
            <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading dashboard">
                <div className="h-12 w-full max-w-xl rounded-xl bg-slate-200" />
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-32 rounded-2xl bg-slate-200" />
                    ))}
                </div>
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    <div className="h-72 rounded-2xl bg-slate-200" />
                    <div className="h-72 rounded-2xl bg-slate-200" />
                </div>
            </div>
        );
    }

    /* Error: say what broke and how to recover. */
    if (!dashboard && error) {
        return (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 sm:p-8">
                <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-rose-600 shadow-sm">
                        <AlertTriangle size={18} />
                    </div>
                    <div className="min-w-0">
                        <h2 className="font-semibold text-rose-900">Something went wrong</h2>
                        <p className="mt-1 text-sm text-rose-800">{error}</p>
                        <button
                            type="button"
                            onClick={() => {
                                setLoading(true);
                                setError("");
                                reload();
                            }}
                            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                        >
                            <RotateCw size={14} /> Try again
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    /* Empty: no courses assigned yet. */
    if (!dashboard) {
        return (
            <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
                    <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-700">
                        <Sparkles size={12} />
                        Getting started
                    </div>
                    <h2 className="text-2xl font-semibold tracking-[-0.02em] text-slate-900">Welcome to your dashboard</h2>
                    <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                        You don&apos;t have any courses assigned yet. Start by creating your first course.
                    </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {[
                        { title: "Create a course", text: "Add lessons, assignments and quizzes to your first course.", href: "/dashboard/teacher/courses", cta: "Create course", icon: BookOpen, tone: "bg-indigo-50 text-indigo-600" },
                        { title: "Manage students", text: "See who is enrolled and send them announcements.", href: "/dashboard/teacher/students", cta: "View students", icon: Users, tone: "bg-emerald-50 text-emerald-600" },
                        { title: "View analytics", text: "Track performance and grades as students progress.", href: "/dashboard/teacher/students-performance", cta: "Open analytics", icon: BarChart3, tone: "bg-violet-50 text-violet-600" },
                    ].map((item) => {
                        const Icon = item.icon;
                        return (
                            <div key={item.title} className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[var(--shadow-card)]">
                                <div className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl ${item.tone}`}>
                                    <Icon size={20} />
                                </div>
                                <h3 className="font-semibold text-slate-900">{item.title}</h3>
                                <p className="mt-1 text-sm text-slate-500">{item.text}</p>
                                <Link href={item.href} className="mt-4 inline-block text-sm font-semibold text-indigo-600 transition hover:text-indigo-700">
                                    {item.cta} →
                                </Link>
                            </div>
                        );
                    })}
                </div>

                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
                    <h3 className="font-semibold text-blue-900">Need help?</h3>
                    <p className="mt-1 text-sm text-blue-800">
                        Once a course is assigned to you, it will appear here. You can then add students, create assignments and monitor their progress.
                    </p>
                </div>
            </div>
        );
    }

    const stats = [
        { title: "Assigned courses", value: dashboard.assignedCourses, icon: BookOpen, href: "/dashboard/teacher/courses", tone: "bg-indigo-50 text-indigo-600" },
        { title: "Total students", value: dashboard.totalStudents, icon: Users, href: "/dashboard/teacher/students", tone: "bg-emerald-50 text-emerald-600" },
        { title: "Ungraded assignments", value: dashboard.pendingAssignments, icon: ClipboardList, href: "/dashboard/teacher/assignments", tone: "bg-amber-50 text-amber-600" },
        { title: "Quizzes created", value: dashboard.totalQuizzes, icon: Brain, href: "/dashboard/teacher/quizzes", tone: "bg-violet-50 text-violet-600" },
    ];

    const quickActions = [
        { name: "Create lesson", href: "/dashboard/teacher/lessons", icon: Play },
        { name: "Create assignment", href: "/dashboard/teacher/assignments", icon: ClipboardList },
        { name: "Create quiz", href: "/dashboard/teacher/quizzes", icon: Brain },
    ];

    const pendingSubmissions = (dashboard.pendingSubmissions || []).slice(0, 5);
    const recentActivities = (dashboard.recentActivities || []).slice(0, 5);

    return (
        <div className="space-y-6">
            {/* Toolbar: search on the left, tools on the right */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1 sm:max-w-md">
                    <SearchBar onSearch={setSearchQuery} placeholder="Search courses, assignments..." />
                </div>
                <div className="flex items-center gap-2 sm:gap-3">
                    <NotificationsDropdown />
                    <ExportButton data={dashboard} filename="teacher-dashboard" />
                    <FilterBar onFilterChange={setFilters} />
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map((item) => {
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.title}
                            href={item.href}
                            className="group block rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                        >
                            <div className="flex items-start justify-between">
                                <p className="text-sm font-medium text-slate-500">{item.title}</p>
                                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${item.tone}`}>
                                    <Icon size={18} />
                                </div>
                            </div>
                            <p className="mt-3 text-3xl font-semibold tabular-nums tracking-[-0.02em] text-slate-900">{item.value}</p>
                        </Link>
                    );
                })}
            </div>

            {/* Course analytics */}
            <CourseAnalytics courses={dashboard.allCourses || []} />

            {/* My courses and quick actions */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
                <Section
                    title="My courses"
                    subtitle={`${filteredCourses.length} course${filteredCourses.length !== 1 ? "s" : ""} found`}
                    action={
                        <Link href="/dashboard/teacher/courses" className="text-sm font-semibold text-indigo-600 transition hover:text-indigo-700">
                            View all →
                        </Link>
                    }
                >
                    {filteredCourses.length === 0 ? (
                        <EmptyState
                            icon={BookOpen}
                            title="No courses match"
                            text="Try a different search or clear the filters. If you have no courses yet, ask an administrator to assign one."
                        />
                    ) : (
                        <ul className="space-y-3">
                            {filteredCourses.slice(0, 5).map((course) => (
                                <li
                                    key={course._id}
                                    className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="flex min-w-0 items-center gap-4">
                                        {course.thumbnail && (
                                            <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
                                                <img src={course.thumbnail} alt="" className="h-full w-full object-cover" />
                                            </div>
                                        )}
                                        <div className="min-w-0">
                                            <h3 className="truncate font-semibold text-slate-900">{course.title}</h3>
                                            <p className="mt-0.5 text-sm text-slate-500">
                                                {course.lessonCount} lessons · {course.studentCount} students
                                            </p>
                                            <div className="mt-2 flex items-center gap-2">
                                                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuenow={course.completion} aria-valuemin={0} aria-valuemax={100} aria-label={`${course.title} completion`}>
                                                    <div className="h-full rounded-full bg-indigo-600" style={{ width: `${course.completion}%` }} />
                                                </div>
                                                <span className="text-xs font-semibold tabular-nums text-slate-600">{course.completion}%</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                                        <div className="text-left sm:text-right">
                                            <div className="text-sm font-semibold tabular-nums text-slate-900">{course.assignmentCount}</div>
                                            <div className="text-[11px] font-medium uppercase tracking-[0.12em] text-slate-400">Assignments</div>
                                        </div>
                                        <Link
                                            href={`/dashboard/teacher/courses/${course._id}`}
                                            className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
                                        >
                                            Manage
                                        </Link>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>

                <Section title="Quick actions" subtitle="Jump straight into a teaching task.">
                    <div className="space-y-2">
                        {quickActions.map((action) => {
                            const Icon = action.icon;
                            return (
                                <Link
                                    key={action.name}
                                    href={action.href}
                                    className="group flex min-h-[52px] items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 transition hover:border-indigo-200 hover:bg-indigo-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                                >
                                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600 transition group-hover:bg-white group-hover:text-indigo-600">
                                        <Icon size={16} />
                                    </div>
                                    <span className="text-sm font-semibold text-slate-800">{action.name}</span>
                                    <Plus size={16} className="ml-auto text-slate-400 transition group-hover:text-indigo-600" />
                                </Link>
                            );
                        })}
                    </div>
                </Section>
            </div>

            {/* Pending submissions */}
            <Section
                title="Pending submissions"
                subtitle="Assignments waiting for your review."
                action={
                    <Link href="/dashboard/teacher/assignments" className="text-sm font-semibold text-indigo-600 transition hover:text-indigo-700">
                        View all →
                    </Link>
                }
            >
                {pendingSubmissions.length > 0 ? (
                    <>
                        {/* Desktop: table */}
                        <div className="hidden overflow-hidden rounded-xl border border-slate-200 xl:block">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50">
                                    <tr className="border-b border-slate-200">
                                        <th className={TABLE_HEAD}>Assignment</th>
                                        <th className={TABLE_HEAD}>Course</th>
                                        <th className={TABLE_HEAD}>Due date</th>
                                        <th className={TABLE_HEAD}>Student</th>
                                        <th className={TABLE_HEAD}>Status</th>
                                        <th className={TABLE_HEAD}>Grade</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {pendingSubmissions.map((submission) => (
                                        <tr key={submission._id} className="transition hover:bg-slate-50/70">
                                            <td className="px-4 py-3 font-medium text-slate-900">
                                                <div className="flex items-center gap-2">
                                                    <ActivityIcon type="pending" />
                                                    {submission.assignmentTitle}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{submission.courseName}</td>
                                            <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(submission.dueDate)}</td>
                                            <td className="px-4 py-3 font-medium text-slate-700">{submission.studentName || "Student"}</td>
                                            <td className="px-4 py-3"><StatusPill>Active</StatusPill></td>
                                            <td className="px-4 py-3">
                                                <GradeActions
                                                    submissionId={submission._id}
                                                    assignmentId={submission.assignment?._id}
                                                    studentId={submission.student?._id}
                                                    totalMarks={submission.assignment?.totalMarks || 100}
                                                    onGraded={reload}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile: one card per submission */}
                        <ul className="space-y-3 xl:hidden">
                            {pendingSubmissions.map((submission) => (
                                <li key={submission._id} className="rounded-xl border border-slate-200 bg-white p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-2">
                                            <ActivityIcon type="pending" />
                                            <h3 className="truncate font-semibold text-slate-900">{submission.assignmentTitle}</h3>
                                        </div>
                                        <StatusPill>Active</StatusPill>
                                    </div>
                                    <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                                        <div>
                                            <dt className="text-xs text-slate-500">Course</dt>
                                            <dd className="truncate text-slate-700">{submission.courseName}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-slate-500">Student</dt>
                                            <dd className="truncate font-medium text-slate-700">{submission.studentName || "Student"}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-xs text-slate-500">Due date</dt>
                                            <dd className="text-slate-700">{formatDate(submission.dueDate)}</dd>
                                        </div>
                                    </dl>
                                    <div className="mt-4">
                                        <GradeActions
                                            submissionId={submission._id}
                                            assignmentId={submission.assignment?._id}
                                            studentId={submission.student?._id}
                                            totalMarks={submission.assignment?.totalMarks || 100}
                                            onGraded={reload}
                                        />
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <EmptyState
                        icon={CheckCircle2}
                        title="No pending submissions"
                        text="You are all caught up. New student submissions will appear here."
                    />
                )}
            </Section>

            {/* Recent activity */}
            <Section title="Recent activity" subtitle="Latest updates from your courses.">
                {recentActivities.length > 0 ? (
                    <>
                        <div className="hidden overflow-hidden rounded-xl border border-slate-200 xl:block">
                            <table className="w-full text-sm">
                                <thead className="bg-slate-50">
                                    <tr className="border-b border-slate-200">
                                        <th className={TABLE_HEAD}>Activity</th>
                                        <th className={TABLE_HEAD}>Course</th>
                                        <th className={TABLE_HEAD}>Date and time</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {recentActivities.map((activity) => (
                                        <tr key={activity._id} className="transition hover:bg-slate-50/70">
                                            <td className="px-4 py-3 font-medium text-slate-900">
                                                <div className="flex items-center gap-2">
                                                    <ActivityIcon type={activity.type || "submission"} />
                                                    {activity.activity}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-slate-600">{activity.courseName}</td>
                                            <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                                                {formatDate(activity.timestamp)}, {formatTime(activity.timestamp)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <ul className="divide-y divide-slate-100 xl:hidden">
                            {recentActivities.map((activity) => (
                                <li key={activity._id} className="flex items-start gap-3 py-3">
                                    <ActivityIcon type={activity.type || "submission"} />
                                    <div className="min-w-0">
                                        <p className="font-medium text-slate-900">{activity.activity}</p>
                                        <p className="mt-0.5 text-xs text-slate-500">
                                            {activity.courseName} · {formatDate(activity.timestamp)}, {formatTime(activity.timestamp)}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <EmptyState
                        icon={Clock}
                        title="No recent activity"
                        text="Activity will appear here as students submit assignments and complete lessons."
                    />
                )}
            </Section>
        </div>
    );
}
