import { backend } from "@/lib/backend";

export async function getAllCertificates(search = "") {
    const { certificates } = await backend("/admin/certificates", { query: { search } });
    return certificates;
}

export async function getCertificateStats() {
    const { stats } = await backend("/admin/certificates");
    return stats;
}

export const revokeCertificate = (id) => backend(`/admin/certificates/${id}`, { method: "DELETE" });
