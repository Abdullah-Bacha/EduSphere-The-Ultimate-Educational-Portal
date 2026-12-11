import { backend } from "@/lib/backend";

export const getDashboardStats = () => backend("/dashboard");

export const getRecentUsers = () => backend("/data/recent-users");

export const getRecentCourses = () => backend("/data/recent-courses");
