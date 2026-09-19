import "server-only";
import { createHash } from "node:crypto";
import { get, put } from "@vercel/blob";
import { ApiError } from "./http";

export function sha256(bytes: Uint8Array | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** Only inert screenshot formats and a downloadable, harness-rendered PDF. */
export function verifyArtifact(manifest: { contentType: string; byteLength: number; sha256: string }, bytes: Uint8Array, contentType: string) {
  if (contentType.split(";")[0].trim().toLowerCase() !== manifest.contentType)
    throw new ApiError(422, "artifact_type_mismatch", "Content-Type does not match the artifact manifest.");
  if (bytes.byteLength !== manifest.byteLength || sha256(bytes) !== manifest.sha256)
    throw new ApiError(422, "artifact_integrity_mismatch", "Artifact length or SHA-256 does not match its manifest.");
  const b = Buffer.from(bytes);
  const valid = manifest.contentType === "image/jpeg" ? b.length >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b[b.length - 2] === 0xff && b[b.length - 1] === 0xd9
    : manifest.contentType === "image/png" ? b.length >= 24 && b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && b.subarray(12, 16).toString() === "IHDR"
    : manifest.contentType === "image/webp" ? b.length >= 16 && b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP"
    : manifest.contentType === "application/pdf" ? b.length >= 12 && b.subarray(0, 5).toString() === "%PDF-" && b.subarray(Math.max(0, b.length - 1024)).includes(Buffer.from("%%EOF"))
    : false;
  if (!valid) throw new ApiError(422, "artifact_signature_mismatch", "File signature does not match an allowed artifact format.");
}

export function privateBlobToken(): string {
  const token = process.env.HARNESS_BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) throw new ApiError(503, "storage_unavailable", "Private artifact storage is not configured.");
  return token;
}

/** Immutable pathname: a failed DB write or lost response can safely retry. */
export async function storeArtifact(pathname: string, manifest: { contentType: string; byteLength: number; sha256: string }, bytes: Uint8Array) {
  const token = privateBlobToken();
  try {
    await put(pathname, Buffer.from(bytes), {
      access: "private", token, contentType: manifest.contentType,
      addRandomSuffix: false, allowOverwrite: false, cacheControlMaxAge: 60,
    });
    return;
  } catch {
    // Blob can have committed before a timeout. Only accept identical content.
    try {
      const existing = await get(pathname, { access: "private", token, useCache: false });
      if (!existing || existing.statusCode !== 200 || existing.blob.size !== manifest.byteLength || existing.blob.contentType !== manifest.contentType)
        throw new Error("Existing artifact differs");
      const reader = existing.stream.getReader();
      const chunks: Uint8Array[] = [];
      let length = 0;
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        length += part.value.byteLength;
        if (length > manifest.byteLength) { await reader.cancel(); throw new Error("Artifact exceeds manifest"); }
        chunks.push(part.value);
      }
      verifyArtifact(manifest, Buffer.concat(chunks), manifest.contentType);
      return;
    } catch {
      throw new ApiError(503, "storage_unavailable", "Artifact storage could not confirm the upload. Retry the same artifact.");
    }
  }
}
