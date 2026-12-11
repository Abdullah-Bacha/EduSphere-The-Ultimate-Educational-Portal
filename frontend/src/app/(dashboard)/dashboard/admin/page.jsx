import { requireAdmin } from "@/lib/auth";
import {
    Users,
    GraduationCap,
    BookOpen,
    FolderOpen,
    FileText,
    ClipboardList,
    HelpCircle,
    Award,
    TrendingUp,
} from "lucide-react";

import StatCard from "@/app/components/ui/StatCard";
import AnalyticsChart from "@/app/components/dashboard/AnalyticsChart";
import AdminTrendsChart from "@/app/components/dashboard/AdminTrendsChart";
import RecentUsers from "@/app/components/dashboard/RecentUsers";
import RecentCourses from "@/app/components/dashboard/RecentCourses";

import {
    getDashboardStats,
    getRecentUsers,
    getRecentCourses,
} from "@/services/dashboardService";

function SectionTitle({ children }) {
    return (
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            {children}
        </h2>
    );
}

export default async function AdminDashboard() {
    await requireAdmin();

    const [stats, recentUsers, recentCourses] = await Promise.all([
        getDashboardStats(),
        getRecentUsers(),
        getRecentCourses(),
    ]);

    return (
        <div className="space-y-8">
            <section aria-labelledby="people-heading" className="space-y-4">
                <SectionTitle>
                    <span id="people-heading">People and content</span>
                </SectionTitle>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    <StatCard title="Students" value={stats.totalStudents} icon={<GraduationCap size={18} />} tone="sky" href="/dashboard/students" />
                    <StatCard title="Teachers" value={stats.totalTeachers} icon={<Users size={18} />} tone="violet" href="/dashboard/teachers" />
                    <StatCard title="Total users" value={stats.totalUsers} icon={<Users size={18} />} tone="emerald" />
                    <StatCard title="Courses" value={stats.totalCourses} icon={<BookOpen size={18} />} tone="indigo" href="/dashboard/courses" />
                    <StatCard title="Categories" value={stats.totalCategories} icon={<FolderOpen size={18} />} tone="amber" href="/dashboard/admin/categories" />
                </div>
            </section>

            <section aria-labelledby="activity-heading" className="space-y-4">
                <SectionTitle>
                    <span id="activity-heading">Learning activity</span>
                </SectionTitle>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    <StatCard title="Lessons" value={stats.totalLessons} icon={<FileText size={18} />} tone="teal" />
                    <StatCard title="Assignments" value={stats.totalAssignments} icon={<ClipboardList size={18} />} tone="rose" href="/dashboard/admin/assessments" />
                    <StatCard title="Quizzes" value={stats.totalQuizzes} icon={<HelpCircle size={18} />} tone="violet" href="/dashboard/admin/assessments" />
                    <StatCard title="Certificates issued" value={stats.totalCertificates} icon={<Award size={18} />} tone="emerald" href="/dashboard/admin/certificates" />
                    <StatCard
                        title="Avg. completion"
                        value={`${stats.averageCompletionRate}%`}
                        icon={<TrendingUp size={18} />}
                        tone="indigo"
                        href="/dashboard/admin/progress"
                    />
                </div>
            </section>

            <section aria-labelledby="charts-heading" className="space-y-4">
                <SectionTitle>
                    <span id="charts-heading">Trends</span>
                </SectionTitle>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <AdminTrendsChart />
                    <AnalyticsChart
                        data={[
                            { name: "Students", value: stats.totalStudents, key: "students" },
                            { name: "Teachers", value: stats.totalTeachers, key: "teachers" },
                            { name: "Courses", value: stats.totalCourses, key: "courses" },
                            { name: "Categories", value: stats.totalCategories, key: "categories" },
                            { name: "Lessons", value: stats.totalLessons, key: "lessons" },
                            { name: "Assignments", value: stats.totalAssignments, key: "assignments" },
                            { name: "Quizzes", value: stats.totalQuizzes, key: "quizzes" },
                            { name: "Certificates", value: stats.totalCertificates, key: "certificates" },
                        ]}
                    />
                </div>
            </section>

            <section aria-labelledby="recent-heading" className="space-y-4">
                <SectionTitle>
                    <span id="recent-heading">Recent activity</span>
                </SectionTitle>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <RecentUsers users={recentUsers} />
                    <RecentCourses courses={recentCourses} />
                </div>
            </section>
        </div>
    );
}
