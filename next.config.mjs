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
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },
  // Configure server timeout
  serverRuntimeConfig: {
    // Increase timeout for API routes
    // Note: Next.js dev server has a 5-minute hard limit
    // For production builds, maxDuration (3 hours) will be respected
    // To use 3-hour timeout, run: npm run build && npm start
  },
};

export default nextConfig;
