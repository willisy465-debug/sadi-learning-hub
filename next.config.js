/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  // Bundle the SQLite seed DB into serverless functions (copied to /tmp at runtime)
  experimental: {
    serverComponentsExternalPackages: ['unpdf', 'pdf-parse', 'mammoth'],
    outputFileTracingIncludes: {
      '/*': ['./prisma/dev.db'],
      '/api/**/*': ['./prisma/dev.db'],
      '/admin/**/*': ['./prisma/dev.db'],
      '/learner/**/*': ['./prisma/dev.db'],
      '/courses/**/*': ['./prisma/dev.db'],
      '/api/admin/certificate-template': ['./node_modules/@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff'],
      '/api/learner/certificates/**/*': ['./node_modules/@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff'],
    },
  },
};

module.exports = nextConfig;
