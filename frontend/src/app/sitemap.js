import { backend } from "@/lib/backend";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://lms-nextjs-rho.vercel.app";

export default async function sitemap() {
    const [{ courses }, teachers] = await Promise.all([
        backend("/courses", { query: { limit: 1000 } }),
        backend("/data/public-teachers"),
    ]);

    const staticRoutes = [
        "",
        "/about",
        "/courses",
        "/teachers",
        "/contact",
        "/login",
        "/register",
        "/privacy-policy",
        "/terms-of-service",
    ].map(
        (route) => ({
            url: `${siteUrl}${route}`,
            lastModified: new Date(),
            changeFrequency: route === "" ? "weekly" : "monthly",
            priority: route === "" ? 1 : 0.7,
        })
    );

    const courseRoutes = courses.map((c) => ({
        url: `${siteUrl}/courses/${c._id}`,
        lastModified: c.updatedAt || new Date(),
        changeFrequency: "weekly",
        priority: 0.6,
    }));

    const teacherRoutes = teachers.map((t) => ({
        url: `${siteUrl}/teachers/${t._id}`,
        lastModified: t.updatedAt || new Date(),
        changeFrequency: "monthly",
        priority: 0.5,
    }));

    return [...staticRoutes, ...courseRoutes, ...teacherRoutes];
}
