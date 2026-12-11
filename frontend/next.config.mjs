/** @type {import('next').NextConfig} */

// The Express backend (../backend) serves every /api/* request.
// Rewriting here keeps browser requests and the auth cookie on the frontend origin.
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:5000";

const nextConfig = {
  reactCompiler: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
