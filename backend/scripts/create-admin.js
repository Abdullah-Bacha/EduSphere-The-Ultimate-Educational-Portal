// Creates an admin user using the User model (so the schema is enforced).
// Usage (from the backend folder):
//   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD="a-strong-password" ADMIN_NAME="Your Name" node scripts/create-admin.js
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../src/models/User.js";
import { connectDB } from "../src/config/db.js";

const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";
const name = (process.env.ADMIN_NAME || "Administrator").trim();

if (!email || password.length < 8) {
    console.error("Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 characters).");
    process.exit(1);
}

await connectDB();

const exists = await User.findOne({ email });
if (exists) {
    console.error(`A user with ${email} already exists (role: ${exists.role}).`);
    await mongoose.disconnect();
    process.exit(1);
}

await User.create({
    name,
    email,
    password: await bcrypt.hash(password, 10),
    role: "admin",
    status: "Active",
});

console.log(`Admin created: ${email}`);
await mongoose.disconnect();
