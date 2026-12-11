import { backend } from "@/lib/backend";

export const getCategories = (search = "") => backend("/categories", { query: { search } });

export const getCategoryById = (id) => backend(`/categories/${id}`);

export const createCategory = (data) => backend("/categories", { method: "POST", body: data });

export const updateCategory = (id, data) => backend(`/categories/${id}`, { method: "PUT", body: data });

export const deleteCategory = (id) => backend(`/categories/${id}`, { method: "DELETE" });

export const getCategoryNames = () => backend("/data/category-names");
