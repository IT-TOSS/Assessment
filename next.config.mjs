/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "www.ivyeducation.co.uk",
      },
    ],
  },
  // Increase API route timeout for large PDF processing
  experimental: {
    // This helps with long-running API routes
  },
};

export default nextConfig;
