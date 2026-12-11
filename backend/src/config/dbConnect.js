import { connectDB } from "./db.js";

export default async function dbConnect() {
	return connectDB();
}