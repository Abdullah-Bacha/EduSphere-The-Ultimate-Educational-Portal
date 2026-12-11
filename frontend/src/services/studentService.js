import { backend } from "@/lib/backend";

export const getStudents = (search = "") => backend("/students", { query: { search } });

export const getStudentById = (id) => backend(`/students/${id}`);

export const createStudent = (data) => backend("/students", { method: "POST", body: data });

export const updateStudent = (id, data) => backend(`/students/${id}`, { method: "PUT", body: data });

export const deleteStudent = (id) => backend(`/students/${id}`, { method: "DELETE" });

export const bulkStudentAction = (ids, action) =>
    backend("/students/bulk", { method: "POST", body: { ids, action } });

export const enrollCourses = (studentId, courseIds) =>
    backend(`/students/${studentId}/enroll`, { method: "PUT", body: { courseIds } });
