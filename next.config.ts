import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["sharp", "ffmpeg-static"],
  // ffmpeg-static resolves its binary at runtime, so Next's tracer can miss it.
  // Only the job runner actually executes ffmpeg — every other route that
  // imports the pipeline just enqueues work — so only it carries the 80 MB.
  outputFileTracingIncludes: {
    "/**": ["./drizzle/**"],
    "/api/jobs/run": ["./node_modules/ffmpeg-static/ffmpeg"],
    "/dashboard/system": ["./node_modules/ffmpeg-static/ffmpeg"],
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
};

export default config;
