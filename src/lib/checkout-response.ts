export async function checkoutUrl(response: Response): Promise<string> {
  const fallback = "Payment could not be started. Please try again.";
  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== "object") throw new Error(fallback);
  const result = data as { url?: unknown; error?: unknown };
  if (!response.ok || typeof result.url !== "string" || !result.url.trim()) {
    throw new Error(typeof result.error === "string" && result.error.trim() ? result.error : fallback);
  }
  return result.url;
}
