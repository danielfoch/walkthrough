import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ROUTE } from "../../../lib/checklist";
import { loadInspection, type Inspection } from "../../../lib/store";
import { colors, radius, space } from "../../../lib/theme";

/**
 * The route: the fixed order an inspector walks a house so nothing is
 * missed and the narration lands in the order the report reads. Each stop
 * opens the camera with its prompts. Repeatable stops (bathrooms, bedrooms)
 * can be added as many times as the house needs.
 */
export default function RouteScreen() {
  const { reportId } = useLocalSearchParams<{ reportId: string }>();
  const router = useRouter();
  const [insp, setInsp] = useState<Inspection | null>(null);

  useFocusEffect(useCallback(() => { let alive = true; loadInspection().then((i) => alive && setInsp(i)); return () => { alive = false; }; }, []));

  const state = useMemo(() => {
    const done = new Map<string, number>(); // key -> instances with clips
    const clips = new Map<string, number>();
    for (const s of insp?.stops ?? []) {
      if (s.clips.length) { done.set(s.key, (done.get(s.key) ?? 0) + 1); clips.set(s.key, (clips.get(s.key) ?? 0) + s.clips.length); }
      else if (s.skipped) done.set(s.key, done.get(s.key) ?? 0);
    }
    const skipped = new Set((insp?.stops ?? []).filter((s) => s.skipped && !s.clips.length).map((s) => s.key));
    const next = ROUTE.find((r) => !done.has(r.key) && !skipped.has(r.key));
    const totalClips = [...clips.values()].reduce((a, b) => a + b, 0);
    return { done, clips, skipped, next, totalClips };
  }, [insp]);

  if (!insp || insp.reportId !== reportId) {
    return (
      <View style={styles.screen}><Text style={styles.sub}>This inspection isn't on this phone anymore.</Text>
        <Pressable style={styles.primary} onPress={() => router.replace("/")}><Text style={styles.primaryText}>Home</Text></Pressable></View>
    );
  }

  const openStop = (key: string, instance: number) => router.push(`/inspect/${reportId}/stop/${key}?instance=${instance}`);

  return (
    <>
      <Stack.Screen options={{ title: insp.address || "The route", headerRight: () => (
        <Pressable onPress={() => router.push(`/inspect/${reportId}/review`)} hitSlop={8}>
          <Text style={styles.headerLink}>Upload{state.totalClips ? ` (${state.totalClips})` : ""}</Text>
        </Pressable>
      ) }} />
      <ScrollView contentContainerStyle={styles.screen}>
        {state.next ? (
          <Pressable style={styles.nextCard} onPress={() => openStop(state.next!.key, 1)}>
            <Text style={styles.nextLabel}>NEXT UP · STOP {ROUTE.indexOf(state.next) + 1} OF {ROUTE.length}</Text>
            <Text style={styles.nextTitle}>{state.next.label}</Text>
            <Text style={styles.nextMeta}>{state.next.location} · about {state.next.minutes} min</Text>
            <View style={styles.nextCta}><Text style={styles.nextCtaText}>Open camera →</Text></View>
          </Pressable>
        ) : (
          <Pressable style={styles.nextCard} onPress={() => router.push(`/inspect/${reportId}/review`)}>
            <Text style={styles.nextLabel}>EVERY STOP RECORDED</Text>
            <Text style={styles.nextTitle}>Upload and finish</Text>
            <Text style={styles.nextMeta}>{state.totalClips} clips on this phone</Text>
          </Pressable>
        )}

        {ROUTE.map((stop, i) => {
          const n = state.done.get(stop.key) ?? 0;
          const isNext = state.next?.key === stop.key;
          const skipped = state.skipped.has(stop.key);
          return (
            <View key={stop.key} style={[styles.row, isNext && styles.rowNext]}>
              <Pressable style={styles.rowMain} onPress={() => openStop(stop.key, stop.repeatable && n > 0 ? n : 1)}>
                <View style={[styles.num, n > 0 && styles.numDone, skipped && styles.numSkipped]}>
                  <Text style={[styles.numText, n > 0 && styles.numTextDone]}>{n > 0 ? "✓" : i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{stop.label}{stop.repeatable && n > 1 ? ` ×${n}` : ""}</Text>
                  <Text style={styles.rowMeta}>
                    {stop.location} · {stop.items.length} check{stop.items.length === 1 ? "" : "s"} · {stop.minutes} min
                    {stop.optional ? " · if present" : ""}{skipped ? " · skipped" : ""}
                  </Text>
                </View>
                <Text style={styles.chev}>›</Text>
              </Pressable>
              {stop.repeatable && n > 0 && (
                <Pressable style={styles.again} onPress={() => openStop(stop.key, n + 1)}>
                  <Text style={styles.againText}>+ Another {stop.label.toLowerCase().replace(/s$/, "")}</Text>
                </Pressable>
              )}
            </View>
          );
        })}
        <Text style={styles.foot}>Order matters less than coverage. Skip what the house doesn't have, come back to anything you missed, and upload when you're done.</Text>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.lg, paddingBottom: 60, backgroundColor: colors.canvas, gap: space.sm },
  sub: { color: colors.inkSoft, fontSize: 15 },
  primary: { backgroundColor: colors.accent, paddingVertical: 14, borderRadius: radius.md, alignItems: "center", marginTop: space.lg },
  primaryText: { color: colors.accentInk, fontWeight: "700" },
  headerLink: { color: colors.accent, fontWeight: "700", fontSize: 15 },
  nextCard: { backgroundColor: colors.accent, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md },
  nextLabel: { color: colors.accentInk, opacity: 0.7, fontSize: 11, letterSpacing: 1.6, fontWeight: "800" },
  nextTitle: { color: colors.accentInk, fontSize: 26, fontWeight: "800", marginTop: 4, letterSpacing: -0.4 },
  nextMeta: { color: colors.accentInk, opacity: 0.8, fontSize: 14, marginTop: 2 },
  nextCta: { marginTop: space.md, alignSelf: "flex-start", backgroundColor: colors.accentInk, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill },
  nextCtaText: { color: colors.accent, fontWeight: "700" },
  row: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline },
  rowNext: { borderColor: colors.accent },
  rowMain: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md },
  num: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.hairline, alignItems: "center", justifyContent: "center" },
  numDone: { backgroundColor: colors.good, borderColor: colors.good },
  numSkipped: { borderStyle: "dashed" },
  numText: { color: colors.inkSoft, fontWeight: "700", fontSize: 13 },
  numTextDone: { color: colors.canvas },
  rowTitle: { color: colors.ink, fontSize: 16, fontWeight: "600" },
  rowMeta: { color: colors.inkFaint, fontSize: 12, marginTop: 2 },
  chev: { color: colors.inkFaint, fontSize: 22 },
  again: { borderTopWidth: 1, borderTopColor: colors.hairline, paddingVertical: 10, paddingHorizontal: space.md },
  againText: { color: colors.accent, fontWeight: "600", fontSize: 13 },
  foot: { color: colors.inkFaint, fontSize: 12, lineHeight: 18, marginTop: space.lg, textAlign: "center" },
});
