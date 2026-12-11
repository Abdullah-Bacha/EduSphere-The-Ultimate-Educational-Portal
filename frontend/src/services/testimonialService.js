import { backend } from "@/lib/backend";

export const getTestimonials = () => backend("/data/testimonials");

export const getAllTestimonials = () => backend("/admin/testimonials");

export const createTestimonial = (data) => backend("/admin/testimonials", { method: "POST", body: data });

export const updateTestimonial = (id, data) =>
    backend(`/admin/testimonials/${id}`, { method: "PUT", body: data });

export const deleteTestimonial = (id) => backend(`/admin/testimonials/${id}`, { method: "DELETE" });
