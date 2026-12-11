"use client";

import { useState } from "react";
import { User as UserIcon, Upload, X } from "lucide-react";

const MAX_AVATAR_SIZE = 10 * 1024 * 1024; // 10 MB, matches the upload API limit

// Picks an image from the computer, uploads it, and reports the Cloudinary URL.
// The parent saves the profile, so the URL only sticks after "Save" is clicked.
export default function AvatarUploader({ value, onChange, onStatus, onUploadingChange }) {
    const [uploading, setUploading] = useState(false);

    function setBusy(next) {
        setUploading(next);
        onUploadingChange?.(next);
    }

    async function handleFile(e) {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            onStatus?.({ text: "Please choose an image file (JPG, PNG, GIF or WebP).", type: "error" });
            return;
        }
        if (file.size > MAX_AVATAR_SIZE) {
            onStatus?.({ text: "Image must be 10 MB or smaller.", type: "error" });
            return;
        }

        setBusy(true);
        try {
            const body = new FormData();
            body.append("file", file);

            const res = await fetch("/api/upload", { method: "POST", body });
            const data = await res.json().catch(() => null);

            if (!res.ok || !data?.success) {
                onStatus?.({ text: data?.message || "Image upload failed", type: "error" });
                return;
            }

            onChange(data.result.url);
            onStatus?.({ text: "Picture uploaded. Save your changes to keep it.", type: "success" });
        } catch {
            onStatus?.({ text: "Image upload failed. Please try again.", type: "error" });
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="flex flex-col gap-6 rounded-xl border border-slate-200 bg-slate-50/50 p-5 sm:flex-row sm:items-center">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-slate-200 bg-slate-100">
                {value ? (
                    // Cloudinary URLs are already optimized, so skip the Next.js image pipeline.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={value} alt="Profile picture preview" className="h-full w-full object-cover" />
                ) : (
                    <UserIcon size={48} className="text-slate-400" />
                )}
            </div>

            <div className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <label
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 focus-within:ring-2 focus-within:ring-blue-400 ${
                            uploading ? "pointer-events-none opacity-60" : ""
                        }`}
                    >
                        <Upload className="h-4 w-4" aria-hidden="true" />
                        {uploading ? "Uploading..." : value ? "Change picture" : "Choose from computer"}
                        <input
                            type="file"
                            accept="image/*"
                            onChange={handleFile}
                            disabled={uploading}
                            className="sr-only"
                        />
                    </label>

                    {value && !uploading && (
                        <button
                            type="button"
                            onClick={() => onChange("")}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-rose-300 hover:text-rose-600"
                        >
                            <X className="h-4 w-4" aria-hidden="true" /> Remove
                        </button>
                    )}
                </div>
                <p className="text-xs text-slate-500">
                    {value ? "Save your profile to keep the change." : "No picture yet. JPG, PNG, GIF or WebP, up to 10 MB."}
                </p>
            </div>
        </div>
    );
}
