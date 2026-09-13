import { z } from "zod";

export const MAX_REPORT_VIDEOS = 10;
export const MAX_REPORT_VIDEO_BYTES = 3_000_000_000;
export const VIDEO_CONTENT_TYPES = ["video/mp4", "video/quicktime", "video/x-m4v", "video/webm", "video/mpeg"] as const;

const videoSelection = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(240),
  contentType: z.enum(VIDEO_CONTENT_TYPES),
  sizeBytes: z.number().int().positive().max(MAX_REPORT_VIDEO_BYTES),
});
export type VideoSelection = z.infer<typeof videoSelection>;

export function videoContentType(file: { name: string; type: string }): string {
  if (VIDEO_CONTENT_TYPES.includes(file.type as VideoSelection["contentType"])) return file.type;
  if (file.type && file.type !== "application/octet-stream") return file.type;
  const extension = file.name.split(".").pop()?.toLowerCase();
  return ({ mp4: "video/mp4", mov: "video/quicktime", m4v: "video/x-m4v", webm: "video/webm", mpg: "video/mpeg", mpeg: "video/mpeg" } as Record<string, string>)[extension ?? ""] ?? file.type;
}

export function validateVideoSelection(raw: unknown):
  | { ok: true; videos: VideoSelection[] }
  | { ok: false; error: string } {
  const parsed = z.array(videoSelection).min(1).max(MAX_REPORT_VIDEOS).safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Choose 1–10 non-empty MP4, MOV, M4V, WebM or MPEG videos, up to 3 GB total." };
  }
  if (new Set(parsed.data.map(video => video.id)).size !== parsed.data.length) {
    return { ok: false, error: "Each video must appear only once." };
  }
  if (parsed.data.reduce((sum, video) => sum + video.sizeBytes, 0) > MAX_REPORT_VIDEO_BYTES) {
    return { ok: false, error: "The videos exceed the 3 GB total limit. Remove a video or choose smaller files." };
  }
  return { ok: true, videos: parsed.data };
}
