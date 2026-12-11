import { cookies } from "next/headers";
import { backend } from "@/lib/backend";

// The backend verifies the token cookie and returns the sanitized user.
// A missing or invalid session yields null, matching the old behaviour.
export async function getAuthUser() {
    // Read cookies outside the try: Next uses a special error here to mark the
    // page as dynamic, and it must not be swallowed as "logged out".
    const jar = await cookies();
    if (!jar.get("token")) return null;

    try {
        return await backend("/auth/me");
    } catch {
        return null;
    }
}

export async function requireAuth() {
    const user = await getAuthUser();

    if (!user) {
        throw new Error("Unauthorized");
    }

    return user;
}

export async function requireRoles(roles = []) {
    const user = await requireAuth();

    if (!roles.includes(user.role)) {
        throw new Error("Forbidden");
    }

    return user;
}

export function requireAdmin() {
    return requireRoles(["admin"]);
}

export function requireTeacher() {
    return requireRoles(["teacher"]);
}

export function requireStudent() {
    return requireRoles(["student"]);
}

export function requireRole(role) {
    return requireRoles([role]);
}
