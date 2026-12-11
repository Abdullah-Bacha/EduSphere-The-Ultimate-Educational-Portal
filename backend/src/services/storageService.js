import { v2 as cloudinary } from "cloudinary";

// Cloudinary holds all uploaded files and avatars. The database only stores the returned URL.
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
});

export function isStorageConfigured() {
    return Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
            process.env.CLOUDINARY_API_KEY &&
            process.env.CLOUDINARY_API_SECRET
    );
}

/**
 * Upload a file buffer to Cloudinary.
 * resource_type "auto" lets Cloudinary accept images, PDFs and documents.
 */
export function uploadBuffer(buffer, { folder = "edusphere/uploads" } = {}) {
    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            { folder, resource_type: "auto", unique_filename: true },
            (error, result) => {
                if (error) return reject(error);
                resolve({
                    url: result.secure_url,
                    publicId: result.public_id,
                    resourceType: result.resource_type,
                    bytes: result.bytes,
                });
            }
        );
        stream.end(buffer);
    });
}

export function deleteFile(publicId, resourceType = "image") {
    return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}
