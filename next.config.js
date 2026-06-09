/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: { unoptimized: true },
  // SWC minification (default in Next 13 but explicit for clarity)
  swcMinify: true,
  // Reduce console noise in production
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  // Optimize module resolution
  modularizeImports: {
    'lucide-react': {
      transform: 'lucide-react/dist/esm/icons/{{kebabCase member}}',
    },
  },
};

module.exports = nextConfig;
