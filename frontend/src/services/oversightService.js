import { backend } from "@/lib/backend";

export const getAssessmentOverview = () => backend("/admin/oversight");
