import { backend } from "@/lib/backend";

export const getAllCourses = () => backend("/data/courses");

export const getCourseById = (id) => backend(`/courses/${id}`);

export const createCourse = (data) => backend("/courses", { method: "POST", body: data });

export const updateCourse = (id, data) => backend(`/courses/${id}`, { method: "PUT", body: data });

export const deleteCourse = (id) => backend(`/courses/${id}`, { method: "DELETE" });

export const getCourseEnrollment = (courseId) => backend(`/courses/${courseId}/students`);

export const setCourseEnrollment = (courseId, studentIds = []) =>
    backend(`/courses/${courseId}/students`, { method: "PUT", body: { studentIds } });

export const getFeaturedCourses = (limit = 6) => backend("/data/featured-courses", { query: { limit } });

export const getPublishedCourses = ({ search = "", category = "", level = "", page = 1, limit = 9 } = {}) =>
    backend("/courses", { query: { search, category, level, page, limit } });
