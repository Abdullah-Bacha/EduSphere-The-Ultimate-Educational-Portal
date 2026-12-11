import { cookies } from "next/headers";

// Base URL of the Express API (see ../../../backend). Set BACKEND_URL in the frontend env.
const BASE_URL = (process.env.BACKEND_URL || "http://localhost:5000").replace(/\/$/, "");

/**
 * Call the Express backend from a server component or server action.
 * Forwards the logged-in user's `token` cookie so the backend can authorize the request.
 * Returns the response's `result` (or `data`) payload, and throws on error.
 */
export async function backend(path, { method = "GET", body, query } = {}) {
    const url = new URL(`/api${path}`, BASE_URL);
    if (query) {
        for (const [key, value] of Object.entries(query)) {
            if (value !== undefined && value !== null && value !== "") {
                url.searchParams.set(key, String(value));
            }
        }
    }

    const jar = await cookies();
    const token = jar.get("token")?.value;

    const headers = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Cookie = `token=${token}`;

    const res = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: "no-store",
    });

    const json = await res.json().catch(() => ({}));

    if (!res.ok) {
        throw new Error(json.message || `Request failed (${res.status})`);
    }

    return json.result ?? json.data ?? json;
}
