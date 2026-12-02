/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  async redirects() {
    return [
      { source: "/urban/:d/:t/:n", destination: "/nagar-nikay/:d/:t/:n", permanent: true },
      { source: "/tier/zila-panchayat", destination: "/tier/jila-panchayat", permanent: true },
      { source: "/tier/urban-local-body", destination: "/tier/nagar-nikay", permanent: true },
      { source: "/tier/urban", destination: "/tier/nagar-nikay", permanent: true },
    ];
  },
};
export default nextConfig;
