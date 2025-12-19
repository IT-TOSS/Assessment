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
};

export default nextConfig;
