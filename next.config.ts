import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["sharp", "ffmpeg-static"],
  // ffmpeg-static resolves its binary at runtime, so Next's tracer can miss it.
  // Force it into the bundle for every route that touches the frame grabber.
  outputFileTracingIncludes: {
    "/api/jobs/run": ["./node_modules/ffmpeg-static/ffmpeg"],
    "/api/webhooks/**": ["./node_modules/ffmpeg-static/ffmpeg"],
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
};

export default config;
