import { useCallback, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { clearToken, getToken, me, ApiError } from "../lib/api";
import { isDemo, loadInspection, saveInspection, startDemo, type Inspection } from "../lib/store";
import { ROUTE } from "../lib/checklist";
import { colors, radius, space } from "../lib/theme";

export default function Home() {
  const router = useRouter();
  const [paired, setPaired] = useState<boolean | null>(null);
  const [who, setWho] = useState<string | null>(null);
  const [current, setCurrent] = useState<Inspection | null>(null);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const token = await getToken();
        if (!alive) return;
        setPaired(!!token);
        setCurrent(await loadInspection());
        if (token) {
          try {
            const m = await me();
            if (alive) setWho(m.user.companyName || m.user.name || m.user.email || "Connected");
          } catch (e) {
            if (e instanceof ApiError && e.status === 401) { await clearToken(); if (alive) setPaired(false); }
          }
        }
      })();
      return () => { alive = false; };
    }, []),
  );

  const recorded = current ? current.stops.reduce((n, s) => n + s.clips.length, 0) : 0;
  const stops = current ? new Set(current.stops.filter((s) => s.clips.length).map((s) => s.key)).size : 0;

  return (
    <View style={styles.screen}>
      <View style={styles.hero}>
        <Text style={styles.kicker}>WALKTHROUGH</Text>
        <Text style={styles.h1}>Talk through the house.{"\n"}The report writes itself.</Text>
        <Text style={styles.sub}>The app walks you through the inspection, stop by stop, and tells you what to look at and what to say. Record as you go.</Text>
      </View>

      {paired === false && (
        <>
          {current && isDemo(current) && !current.finishedAt ? (
            <Pressable style={styles.card} onPress={() => router.push(`/inspect/${current.reportId}`)}>
              <Text style={styles.cardLabel}>Demo in progress</Text>
              <Text style={styles.cardTitle}>{current.address}</Text>
              <Text style={styles.cardMeta}>{stops} of {ROUTE.length} stops recorded · nothing uploads in the demo</Text>
              <Text style={styles.cardCta}>Continue →</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.primary} onPress={() => router.push("/pair")}>
            <Text style={styles.primaryText}>Connect to your dashboard</Text>
          </Pressable>
          <Pressable style={[styles.primary, styles.secondary]} onPress={async () => { const d = await startDemo(); router.push(`/inspect/${d.reportId}`); }}>
            <Text style={[styles.primaryText, styles.secondaryText]}>Explore the route first</Text>
          </Pressable>
        </>
      )}

      {paired && (
        <>
          {current && !current.finishedAt ? (
            <Pressable style={styles.card} onPress={() => router.push(`/inspect/${current.reportId}`)}>
              <Text style={styles.cardLabel}>In progress</Text>
              <Text style={styles.cardTitle}>{current.address}</Text>
              <Text style={styles.cardMeta}>{stops} of {ROUTE.length} stops recorded · {recorded} clips on this phone</Text>
              <Text style={styles.cardCta}>Continue →</Text>
            </Pressable>
          ) : null}

          <Pressable
            style={[styles.primary, current && !current.finishedAt ? styles.secondary : null]}
            onPress={() => {
              if (current && !current.finishedAt) {
                Alert.alert("Start a new inspection?", "The one in progress stays on this phone until you upload or discard it.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Discard it", style: "destructive", onPress: async () => { await saveInspection(null); router.push("/new"); } },
                  { text: "Keep it, start another", onPress: () => router.push("/new") },
                ]);
              } else router.push("/new");
            }}
          >
            <Text style={[styles.primaryText, current && !current.finishedAt ? styles.secondaryText : null]}>Start an inspection</Text>
          </Pressable>

          <View style={styles.foot}>
            <Text style={styles.footText}>{who ?? "Connected"}</Text>
            <Pressable onPress={() => Alert.alert("Disconnect this phone?", "You can pair again from the dashboard.", [
              { text: "Cancel", style: "cancel" },
              { text: "Disconnect", style: "destructive", onPress: async () => { await clearToken(); setPaired(false); setWho(null); } },
            ])}>
              <Text style={styles.link}>Disconnect</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.xl, backgroundColor: colors.canvas, gap: space.lg },
  hero: { marginTop: space.xl, marginBottom: space.lg },
  kicker: { color: colors.inkFaint, letterSpacing: 2.4, fontSize: 11, fontWeight: "700" },
  h1: { color: colors.ink, fontSize: 30, lineHeight: 34, fontWeight: "700", marginTop: space.md, letterSpacing: -0.5 },
  sub: { color: colors.inkSoft, fontSize: 15, lineHeight: 22, marginTop: space.md },
  primary: { backgroundColor: colors.accent, paddingVertical: 16, borderRadius: radius.md, alignItems: "center" },
  primaryText: { color: colors.accentInk, fontWeight: "700", fontSize: 16 },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hairline },
  secondaryText: { color: colors.ink },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: colors.hairline, gap: 4 },
  cardLabel: { color: colors.accent, fontSize: 11, letterSpacing: 1.6, fontWeight: "700" },
  cardTitle: { color: colors.ink, fontSize: 18, fontWeight: "600" },
  cardMeta: { color: colors.inkSoft, fontSize: 13 },
  cardCta: { color: colors.ink, fontWeight: "600", marginTop: space.sm },
  foot: { marginTop: "auto", flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  footText: { color: colors.inkFaint, fontSize: 13 },
  link: { color: colors.inkSoft, fontSize: 13, textDecorationLine: "underline" },
});
