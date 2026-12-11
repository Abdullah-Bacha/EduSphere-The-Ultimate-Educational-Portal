"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { User, Mail, Lock, Phone, UserCheck, Calendar, MapPin, CheckCircle, FileText, Link as LinkIcon, ImageIcon, Upload, X } from 'lucide-react';
import { useToast } from "@/app/components/ui/ToastProvider";

const MAX_AVATAR_SIZE = 10 * 1024 * 1024; // 10 MB, matches the upload API limit

const defaultValues = {
    name: "",
    email: "",
    password: "",
    phone: "",
    gender: "Male",
    dateOfBirth: "",
    address: "",
    bio: "",
    link: "",
    status: "Active",
    image: "",
};

export default function StudentForm({
    initialData = null,
    isEdit = false,
}) {
    const router = useRouter();
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [formData, setFormData] = useState(getInitialValues(initialData));

    function handleChange(e) {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
    }

    async function handleAvatarUpload(e) {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        if (!file.type.startsWith("image/")) {
            showToast("Please choose an image file (JPG, PNG, GIF or WebP).", "error");
            return;
        }
        if (file.size > MAX_AVATAR_SIZE) {
            showToast("Image must be 10 MB or smaller.", "error");
            return;
        }

        setUploading(true);
        try {
            const body = new FormData();
            body.append("file", file);

            const res = await fetch("/api/upload", { method: "POST", body });
            const data = await res.json().catch(() => null);

            if (!res.ok || !data?.success) {
                showToast(data?.message || "Image upload failed", "error");
                return;
            }

            setFormData((prev) => ({ ...prev, image: data.result.url }));
            showToast("Profile picture uploaded.", "success");
        } catch (error) {
            showToast(error.message || "Image upload failed", "error");
        } finally {
            setUploading(false);
        }
    }

    async function handleSubmit(e) {
        e.preventDefault();

        if (!isEdit && !formData.password) {
            showToast("Password is required", "error");
            return;
        }

        setLoading(true);

        try {
            const url = isEdit
                ? `/api/students/${initialData._id}`
                : "/api/students";

            const method = isEdit ? "PUT" : "POST";

            const payload = { ...formData };

            if (isEdit && !payload.password) {
                delete payload.password;
            }

            const res = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = await res.json();

            if (!res.ok) {
                showToast(data.message, "error");
                return;
            }

            showToast(isEdit ? "Student updated successfully." : "Student created successfully.", "success");
            router.push("/dashboard/students");
            router.refresh();
        } catch (error) {
            showToast(error.message, "error");
        } finally {
            setLoading(false);
        }
    }


return (
    <form
        onSubmit={handleSubmit}
        className="w-full max-w-3xl rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-6"
    >
        {/* Form Grid Area */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* Name Input */}
            <div>
                <label className="block mb-1.5 text-sm font-semibold text-slate-700">Name</label>
                <div className="relative group">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500" />
                    <input
                        type="text"
                        className="w-full pl-10 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 placeholder-slate-400"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        required
                        placeholder="Enter full name"
                    />
                </div>
            </div>

            {/* Email Input */}
            <div>
                <label className="block mb-1.5 text-sm font-semibold text-slate-700">Email</label>
                <div className="relative group">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500" />
                    <input
                        type="email"
                        className="w-full pl-10 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 placeholder-slate-400"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        required
                        placeholder="name@gmail.com"
                    />
                </div>
            </div>

            {/* Password Input */}
            <div>
                <label className="block mb-1.5 text-sm font-semibold text-slate-700">
                    {isEdit ? "New Password (optional)" : "Password"}
                </label>
                <div className="relative group">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500" />
                    <input
                        type="password"
                        className="w-full pl-10 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 placeholder-slate-400"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        required={!isEdit}
                        placeholder="••••••••"
                    />
                </div>
            </div>

            {/* Phone Input */}
            <div>
                <label className="block mb-1.5 text-sm font-semibold text-slate-700">Phone</label>
                <div className="relative group">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500" />
                    <input
                        type="tel"
                        className="w-full pl-10 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 placeholder-slate-400"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="03101773357"
                    />
                </div>
            </div>

            {/* Gender Select */}
            <div>
                <label className="block mb-1.5 text-sm font-semibold text-slate-700">Gender</label>
                <div className="relative group">
                    <UserCheck className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500 pointer-events-none" />
                    <select
                        className="w-full pl-10 pr-10 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 appearance-none cursor-pointer"
                        name="gender"
                        value={formData.gender}
                        onChange={handleChange}
                    >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none border-l-4 border-r-4 border-t-4 border-transparent border-t-slate-400 group-hover:border-t-blue-500 group-focus-within:border-t-blue-500" />
                </div>
            </div>

            {/* Date of Birth Input */}
            <div>
                <label className="block mb-1.5 text-sm font-semibold text-slate-700">Date of Birth</label>
                <div className="relative group">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500 pointer-events-none" />
                    <input
                        type="date"
                        className="w-full pl-10 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 cursor-pointer"
                        name="dateOfBirth"
                        value={formData.dateOfBirth}
                        onChange={handleChange}
                    />
                </div>
            </div>

            {/* Status Select */}
            <div>
                <label className="block mb-1.5 text-sm font-semibold text-slate-700">Status</label>
                <div className="relative group">
                    <CheckCircle className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500 pointer-events-none" />
                    <select
                        className="w-full pl-10 pr-10 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 appearance-none cursor-pointer"
                        name="status"
                        value={formData.status}
                        onChange={handleChange}
                    >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                    </select>
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none border-l-4 border-r-4 border-t-4 border-transparent border-t-slate-400 group-hover:border-t-blue-500 group-focus-within:border-t-blue-500" />
                </div>
            </div>

            {/* Address Textarea */}
            <div className="md:col-span-2">
                <label className="block mb-1.5 text-sm font-semibold text-slate-700">Address</label>
                <div className="relative group">
                    <MapPin className="absolute left-3 top-3.5 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500" />
                    <textarea
                        className="w-full pl-10 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 resize-none placeholder-slate-400"
                        name="address"
                        rows={3}
                        value={formData.address}
                        onChange={handleChange}
                        placeholder="Enter complete address..."
                    />
                </div>
            </div>

            {/* Bio Textarea */}
            <div className="md:col-span-2">
                <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="student-bio" className="text-sm font-semibold text-slate-700">Bio</label>
                    <span className="text-xs text-slate-400">{formData.bio.length}/500</span>
                </div>
                <div className="relative group">
                    <FileText className="absolute left-3 top-3.5 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500" />
                    <textarea
                        id="student-bio"
                        className="w-full pl-10 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 resize-none placeholder-slate-400"
                        name="bio"
                        rows={3}
                        maxLength={500}
                        value={formData.bio}
                        onChange={handleChange}
                        placeholder="A short introduction about the student..."
                    />
                </div>
            </div>

            {/* Link Input */}
            <div className="md:col-span-2">
                <label htmlFor="student-link" className="block mb-1.5 text-sm font-semibold text-slate-700">Link</label>
                <div className="relative group">
                    <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 transition-colors group-hover:text-blue-500 group-focus-within:text-blue-500" />
                    <input
                        id="student-link"
                        type="url"
                        className="w-full pl-10 pr-3 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 text-sm text-black outline-none transition duration-200 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 placeholder-slate-400"
                        name="link"
                        maxLength={200}
                        value={formData.link}
                        onChange={handleChange}
                        placeholder="https://example.com/profile"
                    />
                </div>
            </div>
        </div>

        {/* Profile Picture */}
        <div>
            <label className="block mb-3 text-sm font-semibold text-slate-700 flex items-center gap-2">
                <ImageIcon size={16} /> Profile Picture (Avatar)
            </label>

            <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center">
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full border-2 border-slate-300 bg-slate-200 flex items-center justify-center">
                    {formData.image ? (
                        <Image
                            src={formData.image}
                            alt="Avatar preview"
                            width={96}
                            height={96}
                            className="h-full w-full object-cover"
                            unoptimized
                        />
                    ) : (
                        <ImageIcon className="h-8 w-8 text-slate-400" />
                    )}
                </div>

                <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <label
                            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 ${
                                uploading ? "pointer-events-none opacity-60" : ""
                            }`}
                        >
                            <Upload className="h-4 w-4" />
                            {uploading ? "Uploading..." : formData.image ? "Change picture" : "Choose from computer"}
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleAvatarUpload}
                                disabled={uploading}
                                className="sr-only"
                            />
                        </label>

                        {formData.image && !uploading && (
                            <button
                                type="button"
                                onClick={() => setFormData((prev) => ({ ...prev, image: "" }))}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-rose-300 hover:text-rose-600"
                            >
                                <X className="h-4 w-4" /> Remove
                            </button>
                        )}
                    </div>
                    <p className="text-xs text-slate-500">JPG, PNG, GIF or WebP, up to 10 MB.</p>
                </div>
            </div>
        </div>

        {/* Form Action Button */}
        <div className="flex justify-end pt-2">
            <button
                type="submit"
                disabled={loading || uploading}
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/10 transition-all duration-200 hover:bg-blue-700 hover:shadow-lg hover:shadow-blue-500/20 active:scale-98 disabled:opacity-50 disabled:pointer-events-none"
            >
                {loading ? "Saving..." : isEdit ? "Update Student" : "Add Student"}
            </button>
        </div>
    </form>
);  
}

function getInitialValues(initialData) {
    if (!initialData) {
        return defaultValues;
    }

    return {
        name: initialData.name || "",
        email: initialData.email || "",
        password: "",
        phone: initialData.phone || "",
        gender: initialData.gender || "Male",
        dateOfBirth: initialData.dateOfBirth
            ? new Date(initialData.dateOfBirth).toISOString().split("T")[0]
            : "",
        address: initialData.address || "",
        bio: initialData.bio || "",
        link: initialData.link || "",
        status: initialData.status || "Active",
        image: initialData.image || "",
    };
}
