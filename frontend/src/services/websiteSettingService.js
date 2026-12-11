import { cache } from "react";
import { backend } from "@/lib/backend";

// cache() dedupes this call within one server render, so several components on a page share one request.
export const getWebsiteSettings = cache(() => backend("/data/website-settings"));

export const updateWebsiteSettings = (data) =>
    backend("/admin/website-settings", { method: "PUT", body: data });
