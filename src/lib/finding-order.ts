/** Keep section headings without gathering separated findings or changing their order. */
export function findingSections<T extends { id: string; section: string; orderIndex: number }>(findings: T[]) {
  const groups: { key: string; section: string; continued: boolean; offset: number; items: T[] }[] = [];
  const seen = new Set<string>();
  for (const [index, finding] of [...findings].sort((a, b) => a.orderIndex - b.orderIndex).entries()) {
    const previous = groups.at(-1);
    if (previous?.section === finding.section) previous.items.push(finding);
    else {
      groups.push({ key: finding.id, section: finding.section, continued: seen.has(finding.section), offset: index, items: [finding] });
      seen.add(finding.section);
    }
  }
  return groups;
}
