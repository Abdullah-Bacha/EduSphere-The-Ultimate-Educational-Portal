import { backend } from "@/lib/backend";

export const getProgressOverview = () => backend("/admin/progress");
