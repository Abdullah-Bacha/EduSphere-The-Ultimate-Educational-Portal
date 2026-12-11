import Badge from "@/app/components/ui/Badge";
import Panel from "@/app/components/ui/Panel";

const roleTone = { admin: "amber", teacher: "indigo", student: "emerald" };

export default function RecentUsers({ users }) {
    return (
        <Panel title="Recent users" description="Newest accounts across students, teachers and admins.">
            {users.length === 0 ? (
                <p className="py-10 text-center text-sm text-[var(--text-secondary)]">No users yet. Add a student or teacher to see them here.</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="ds-table">
                        <thead>
                            <tr>
                                <th scope="col">Name</th>
                                <th scope="col" className="hidden sm:table-cell">Email</th>
                                <th scope="col">Role</th>
                                <th scope="col" className="hidden md:table-cell">Joined</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((user) => (
                                <tr key={user._id}>
                                    <td className="font-medium text-[var(--text-primary)]">{user.name}</td>
                                    <td className="hidden text-[var(--text-secondary)] sm:table-cell">{user.email}</td>
                                    <td>
                                        <Badge tone={roleTone[user.role] || "slate"} className="capitalize">{user.role}</Badge>
                                    </td>
                                    <td className="hidden text-[var(--text-secondary)] md:table-cell">
                                        {new Date(user.createdAt).toLocaleDateString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </Panel>
    );
}
