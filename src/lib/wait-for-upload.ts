/** Blob's browser upload can finish before its database callback arrives. */
export async function waitForUpload<T extends { videoUrl: string | null }>(
  readReport: () => Promise<T | undefined>,
): Promise<T | undefined> {
  for (let attempt = 0; ; attempt++) {
    const report = await readReport();
    if (!report || report.videoUrl || attempt === 14) return report;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}
