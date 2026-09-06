/** Same palette as the landing page: cold off-black, bone ink, work-light amber. */
export const colors = {
  canvas: "#0B0D10",
  surface: "#14171B",
  surfaceRaised: "#1B1F25",
  hairline: "rgba(241,238,232,0.12)",
  ink: "#F1EEE8",
  inkSoft: "#ABA89F",
  inkFaint: "#6E6B64",
  accent: "#F2A93B",
  accentInk: "#15110A",
  rec: "#FF4B3A",
  good: "#5FA98D",
  safety: "#FF6B5C",
  major: "#F2A93B",
  minor: "#E9D267",
  maintenance: "#7CB8E8",
  note: "#9AA3AD",
} as const;

export const severityColor: Record<string, string> = {
  safety: colors.safety,
  major: colors.major,
  minor: colors.minor,
  maintenance: colors.maintenance,
  note: colors.note,
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
