import { backend } from "@/lib/backend";

export const getEnrollmentOverview = () => backend("/admin/enrollments");

export const getRevenueReport = () => backend("/data/revenue");
