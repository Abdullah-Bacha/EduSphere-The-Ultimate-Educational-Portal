import { backend } from "@/lib/backend";

export const getTeachers = (search = "") => backend("/teachers", { query: { search } });

export const getTeacherById = (id) => backend(`/teachers/${id}`);

export const createTeacher = (data) => backend("/teachers", { method: "POST", body: data });

export const updateTeacher = (id, data) => backend(`/teachers/${id}`, { method: "PUT", body: data });

export const deleteTeacher = (id) => backend(`/teachers/${id}`, { method: "DELETE" });

export const getTeacherNames = () => backend("/data/teacher-names");

export const getTeachersWithStats = (search = "") =>
    backend("/data/teachers-with-stats", { query: { search } });

export const getFeaturedTeachers = (limit = 4) => backend("/data/featured-teachers", { query: { limit } });
