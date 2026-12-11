import { backend } from "@/lib/backend";

export const getLeaders = () => backend("/data/leaders");

export const createLeader = (data) => backend("/admin/leaders", { method: "POST", body: data });

export const updateLeader = (id, data) => backend(`/admin/leaders/${id}`, { method: "PUT", body: data });

export const deleteLeader = (id) => backend(`/admin/leaders/${id}`, { method: "DELETE" });
