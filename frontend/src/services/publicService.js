import { cache } from "react";
import { backend } from "@/lib/backend";

// cache() dedupes this call within one server render (home hero, about section and about page share it).
export const getPublicStats = cache(() => backend("/data/public-stats"));

export const getPublicTeachers = (search = "") => backend("/data/public-teachers", { query: { search } });

export const getPublicCategories = (limit = 8) => backend("/data/public-categories", { query: { limit } });

export const getHomePageData = () => backend("/data/home");
