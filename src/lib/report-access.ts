import "server-only";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { env } from "./env";

const ACCESS_TTL = "30d";

function key() {
  return new TextEncoder().encode(env.authSecret);
}

function cookieName(slug: string) {
  return `rpt_${slug}`;
}

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

/** Issues the per-report access cookie after a successful password check. */
export async function grantAccess(slug: string) {
  const token = await new SignJWT({ slug })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TTL)
    .sign(key());

  const jar = await cookies();
  jar.set(cookieName(slug), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/r/${slug}`,
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function hasAccess(slug: string): Promise<boolean> {
  const jar = await cookies();
  const token = jar.get(cookieName(slug))?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, key());
    return payload.slug === slug;
  } catch {
    return false;
  }
}

export async function revokeAccess(slug: string) {
  const jar = await cookies();
  jar.delete(cookieName(slug));
}

/**
 * Client-facing passwords are read aloud over the phone and typed on a couch,
 * so they avoid ambiguous glyphs (0/O, 1/l/I) entirely.
 */
export function generateReportPassword(): string {
  const words = [
    "cedar", "maple", "granite", "harbor", "meadow", "quarry", "willow", "copper",
    "juniper", "beacon", "summit", "prairie", "birch", "cobalt", "hearth", "orchard",
  ];
  const w1 = words[Math.floor(Math.random() * words.length)];
  const w2 = words[Math.floor(Math.random() * words.length)];
  const n = Math.floor(Math.random() * 90) + 10;
  return `${w1}-${w2}-${n}`;
}
