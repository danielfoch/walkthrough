import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CameraView, useCameraPermissions, useMicrophonePermissions } from "expo-camera";
import { useKeepAwake } from "expo-keep-awake";
import * as FileSystem from "expo-file-system/legacy";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ROUTE, itemsForStop, stopByKey, type ChecklistItem } from "../../../../lib/checklist";
import { ensureStop, loadInspection, saveInspection, type Inspection } from "../../../../lib/store";
import { colors, radius, severityColor, space } from "../../../../lib/theme";

/**
 * The stop screen: camera on, one prompt at a time. The inspector reads the
 * "say" line (or their own version of it), looks where the "check" line
 * says, taps Next. Recording runs continuously through the stop; every
 * prompt is a talking point, not a separate take. One tap ends the stop.
 */
export default function StopScreen() {
  const { reportId, key, instance: instanceParam } = useLocalSearchParams<{ reportId: string; key: string; instance?: string }>();
  const instance = Math.max(1, Number(instanceParam ?? 1) || 1);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  useKeepAwake();

  const stop = stopByKey(key);
  const items = useMemo(() => (stop ? itemsForStop(stop) : []), [stop]);
  const stopIndex = stop ? ROUTE.indexOf(stop) : -1;

  const [camPerm, requestCam] = useCameraPermissions();
  const [micPerm, requestMic] = useMicrophonePermissions();
  const cam = useRef<CameraView>(null);

  const [insp, setInsp] = useState<Inspection | null>(null);
  const [idx, setIdx] = useState(-1); // -1 = the opening card
  const [said, setSaid] = useState<Set<string>>(new Set());
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [clipsHere, setClipsHere] = useState(0);
  const [showCheck, setShowCheck] = useState(true);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadInspection().then((i) => {
      setInsp(i);
      if (i) { const s = ensureStop(i, key, instance); setSaid(new Set(s.said)); setClipsHere(s.clips.length); }
    });
  }, [key, instance]);

  useEffect(() => {
    if (!camPerm?.granted) requestCam();
    if (!micPerm?.granted) requestMic();
  }, [camPerm?.granted, micPerm?.granted, requestCam, requestMic]);

  async function persist(mutate: (i: Inspection) => void) {
    const i = insp ?? (await loadInspection());
    if (!i) return;
    mutate(i);
    await saveInspection(i);
    setInsp({ ...i });
  }

  async function startRecording() {
    if (!cam.current || recording) return;
    setRecording(true);
    startedAt.current = Date.now();
    setElapsed(0);
    timer.current = setInterval(() => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)), 500);
    try {
      // Resolves when stopRecording() is called (or maxDuration hits).
      const result = await cam.current.recordAsync({ maxDuration: 20 * 60 });
      const durationSec = Math.round((Date.now() - startedAt.current) / 1000);
      if (result?.uri) {
        let sizeBytes: number | null = null;
        try { const info = await FileSystem.getInfoAsync(result.uri); if (info.exists) sizeBytes = info.size ?? null; } catch {}
        await persist((i) => { const s = ensureStop(i, key, instance); s.clips.push({ uri: result.uri, recordedAt: startedAt.current, durationSec, sizeBytes }); s.skipped = false; setClipsHere(s.clips.length); });
      }
    } catch (e) {
      Alert.alert("Recording failed", e instanceof Error ? e.message : String(e));
    } finally {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setRecording(false);
    }
  }

  function stopRecording() {
    cam.current?.stopRecording();
  }

  async function toggleSaid(item: ChecklistItem) {
    const next = new Set(said);
    if (next.has(item.id)) next.delete(item.id); else next.add(item.id);
    setSaid(next);
    await persist((i) => { ensureStop(i, key, instance).said = [...next]; });
  }

  function advance(delta: number) {
    setIdx((n) => Math.max(-1, Math.min(items.length - 1, n + delta)));
    setShowCheck(true);
  }

  async function finishStop(skip = false) {
    if (recording) { stopRecording(); await new Promise((r) => setTimeout(r, 400)); }
    await persist((i) => { const s = ensureStop(i, key, instance); if (skip && !s.clips.length) s.skipped = true; });
    const next = stopIndex >= 0 ? ROUTE[stopIndex + 1] : undefined;
    if (next && !skip) router.replace(`/inspect/${reportId}/stop/${next.key}?instance=1`);
    else router.back();
  }

  if (!stop) return <View style={styles.screen}><Text style={styles.body}>Unknown stop.</Text></View>;

  const current = idx >= 0 ? items[idx] : null;
  const label = stop.repeatable && instance > 1 ? `${stop.label} ${instance}` : stop.label;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0"), ss = String(elapsed % 60).padStart(2, "0");
  const permsOk = camPerm?.granted && micPerm?.granted;

  return (
    <View style={styles.screen}>
      {permsOk ? (
        <CameraView ref={cam} style={StyleSheet.absoluteFill} mode="video" facing="back" videoQuality="1080p" />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.noCam]}>
          <Text style={styles.body}>Walkthrough needs the camera and microphone to record the inspection.</Text>
          <Pressable style={styles.smallBtn} onPress={() => { requestCam(); requestMic(); }}><Text style={styles.smallBtnText}>Allow</Text></Pressable>
        </View>
      )}

      {/* top bar */}
      <View style={[styles.top, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => (recording ? Alert.alert("Still recording", "Stop the recording first.") : router.back())} hitSlop={10}>
          <Text style={styles.topBtn}>‹ Route</Text>
        </Pressable>
        <View style={{ alignItems: "center" }}>
          <Text style={styles.topKicker}>STOP {stopIndex + 1} OF {ROUTE.length}</Text>
          <Text style={styles.topTitle}>{label}</Text>
        </View>
        <View style={[styles.rec, recording && styles.recOn]}>
          <View style={[styles.recDot, recording && styles.recDotOn]} />
          <Text style={styles.recText}>{recording ? `${mm}:${ss}` : clipsHere ? `${clipsHere} clip${clipsHere > 1 ? "s" : ""}` : "ready"}</Text>
        </View>
      </View>

      {/* prompt card */}
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.dots}>
          {[-1, ...items.map((_, i) => i)].map((i) => {
            const it = i >= 0 ? items[i] : null;
            const done = it ? said.has(it.id) : true;
            return <View key={i} style={[styles.dot, i === idx && styles.dotNow, done && i !== idx && styles.dotDone]} />;
          })}
        </View>

        <ScrollView style={styles.card} contentContainerStyle={{ gap: 6 }} showsVerticalScrollIndicator={false}>
          {current ? (
            <>
              <View style={styles.cardHead}>
                <Text style={styles.cardArea}>{current.area.toUpperCase()}{current.conditional ? "  ·  IF PRESENT" : ""}</Text>
                {current.severity && <View style={[styles.sev, { backgroundColor: severityColor[current.severity] }]}><Text style={styles.sevText}>{current.severity}</Text></View>}
              </View>
              <Text style={styles.cardTitle}>{current.title}</Text>
              <Text style={styles.say}>“{current.say}”</Text>
              {showCheck && <Text style={styles.check}>{current.check}</Text>}
              {showCheck && current.caution ? <Text style={styles.caution}>⚠ {current.caution}</Text> : null}
              {showCheck && current.defects.length ? (
                <Text style={styles.defects}>Call out: {current.defects.slice(0, 5).join(" · ")}</Text>
              ) : null}
            </>
          ) : (
            <>
              <Text style={styles.cardArea}>{stop.location.toUpperCase()}</Text>
              <Text style={styles.cardTitle}>{label}</Text>
              <Text style={styles.check}>{stop.intro}</Text>
              <Text style={styles.say}>Open with: “{stop.openWith}”</Text>
              <Text style={styles.defects}>{items.length} talking points · about {stop.minutes} minutes. Hit record, say the opener, then Next.</Text>
            </>
          )}
        </ScrollView>

        <View style={styles.controls}>
          <Pressable style={styles.navBtn} onPress={() => advance(-1)} disabled={idx <= -1}><Text style={[styles.navText, idx <= -1 && styles.dim]}>‹ Back</Text></Pressable>

          <Pressable onPress={recording ? stopRecording : startRecording} disabled={!permsOk} style={styles.recBtnWrap}>
            <View style={[styles.recBtn, recording && styles.recBtnStop]} />
          </Pressable>

          {current ? (
            <Pressable style={[styles.navBtn, styles.navPrimary]} onPress={async () => { if (!said.has(current.id)) await toggleSaid(current); if (idx < items.length - 1) advance(1); }}>
              <Text style={styles.navPrimaryText}>{idx < items.length - 1 ? "Said it ›" : "Said it ✓"}</Text>
            </Pressable>
          ) : (
            <Pressable style={[styles.navBtn, styles.navPrimary]} onPress={() => advance(1)}><Text style={styles.navPrimaryText}>Start ›</Text></Pressable>
          )}
        </View>

        <View style={styles.footRow}>
          <Pressable onPress={() => setShowCheck((s) => !s)}><Text style={styles.footLink}>{showCheck ? "Less" : "What to check"}</Text></Pressable>
          {current && !said.has(current.id) && idx < items.length - 1 ? (
            <Pressable onPress={() => advance(1)}><Text style={styles.footLink}>Not applicable, skip</Text></Pressable>
          ) : null}
          <Pressable onPress={() => (clipsHere || recording ? finishStop() : Alert.alert("Nothing recorded here", "Skip this stop, or record it first.", [{ text: "Cancel", style: "cancel" }, { text: "Skip stop", onPress: () => finishStop(true) }]))}>
            <Text style={[styles.footLink, styles.footStrong]}>{stopIndex < ROUTE.length - 1 ? "Done, next stop ›" : "Done ✓"}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000" },
  body: { color: colors.ink, fontSize: 15, textAlign: "center", paddingHorizontal: 32 },
  noCam: { alignItems: "center", justifyContent: "center", gap: 16, backgroundColor: colors.canvas },
  smallBtn: { backgroundColor: colors.accent, paddingHorizontal: 18, paddingVertical: 10, borderRadius: radius.pill },
  smallBtnText: { color: colors.accentInk, fontWeight: "700" },
  top: { position: "absolute", left: 0, right: 0, top: 0, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.lg, paddingBottom: 10, backgroundColor: "rgba(0,0,0,0.35)" },
  topBtn: { color: colors.ink, fontSize: 16, fontWeight: "600" },
  topKicker: { color: "rgba(241,238,232,0.7)", fontSize: 10, letterSpacing: 1.6, fontWeight: "800" },
  topTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  rec: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(0,0,0,0.5)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  recOn: { backgroundColor: "rgba(255,75,58,0.25)" },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.inkFaint },
  recDotOn: { backgroundColor: colors.rec },
  recText: { color: colors.ink, fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(11,13,16,0.92)", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: space.lg, paddingTop: 10, gap: 10 },
  dots: { flexDirection: "row", gap: 4, flexWrap: "wrap" },
  dot: { flex: 1, height: 3, minWidth: 6, borderRadius: 2, backgroundColor: "rgba(241,238,232,0.18)" },
  dotNow: { backgroundColor: colors.accent },
  dotDone: { backgroundColor: colors.good },
  card: { maxHeight: 210 },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardArea: { color: colors.inkFaint, fontSize: 10, letterSpacing: 1.6, fontWeight: "800" },
  sev: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill },
  sevText: { color: colors.accentInk, fontSize: 10, fontWeight: "800", textTransform: "uppercase" },
  cardTitle: { color: colors.ink, fontSize: 21, fontWeight: "700", letterSpacing: -0.3 },
  say: { color: colors.accent, fontSize: 17, lineHeight: 23, fontWeight: "600" },
  check: { color: colors.inkSoft, fontSize: 14, lineHeight: 20 },
  caution: { color: colors.safety, fontSize: 13, lineHeight: 18 },
  defects: { color: colors.inkFaint, fontSize: 12, lineHeight: 17 },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 4 },
  navBtn: { paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.pill, minWidth: 96, alignItems: "center" },
  navText: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  dim: { opacity: 0.3 },
  navPrimary: { backgroundColor: colors.accent },
  navPrimaryText: { color: colors.accentInk, fontSize: 15, fontWeight: "800" },
  recBtnWrap: { width: 72, height: 72, borderRadius: 36, borderWidth: 4, borderColor: colors.ink, alignItems: "center", justifyContent: "center" },
  recBtn: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.rec },
  recBtnStop: { width: 28, height: 28, borderRadius: 6 },
  footRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 4 },
  footLink: { color: colors.inkSoft, fontSize: 13 },
  footStrong: { color: colors.ink, fontWeight: "700" },
});
