import { backend } from "@/lib/backend";

export const getCoursesForApproval = () => backend("/admin/course-approvals");

export const setCourseApproval = (id, status) =>
    backend(`/admin/course-approvals/${id}`, { method: "PATCH", body: { status } });
