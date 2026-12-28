import type { NextConfig } from "next";
const config: NextConfig = {
  ...(process.env.GITHUB_PAGES === "true" && {
    output: "export",
    basePath: "/TurismoEuropa",
    trailingSlash: true,
  }),
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
};
export default config;
