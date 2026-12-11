import Badge from "@/app/components/ui/Badge";
import Panel from "@/app/components/ui/Panel";

export default function RecentCourses({ courses }) {
    return (
        <Panel title="Recent courses" description="Latest courses added to the platform.">
            {courses.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--text-secondary)]">No courses yet. Create a course to see it here.</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="ds-table">
                        <thead>
                            <tr>
                                <th scope="col">Title</th>
                                <th scope="col" className="hidden sm:table-cell">Instructor</th>
                                <th scope="col">Category</th>
                                <th scope="col" className="hidden md:table-cell">Level</th>
                            </tr>
                        </thead>
                        <tbody>
                            {courses.map((course) => (
                                <tr key={course._id}>
                                    <td className="font-medium text-[var(--text-primary)]">{course.title}</td>
                                    <td className="hidden text-[var(--text-secondary)] sm:table-cell">{course.instructor}</td>
                                    <td>
                                        <Badge tone="indigo">{course.category}</Badge>
                                    </td>
                                    <td className="hidden text-[var(--text-secondary)] md:table-cell">{course.level}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Panel>
    );
}
