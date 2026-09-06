import { useCallback, useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as FileSystem from "expo-file-system/legacy";
import { completeClip, finishReport, requestClipUpload } from "../../../lib/api";
import { ROUTE, stopByKey } from "../../../lib/checklist";
import { isDemo, loadInspection, orderedClips, saveInspection, type Inspection } from "../../../lib/store";
import { colors, radius, space } from "../../../lib/theme";

/**
 * Upload every clip straight from the phone to storage (presigned PUTs, no
 * server in the middle), then tell the server the walkthrough is complete.
 * Payment and processing happen on the web, like a web upload.
 */
export default function ReviewScreen() {
  const { reportId } = useLocalSearchParams<{ reportId: string }>();
  const router = useRouter();
  const [insp, setInsp] = useState<Inspection | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(useCallback(() => { let alive = true; loadInspection().then((i) => alive && setInsp(i)); return () => { alive = false; }; }, []));

  const routeOrder = useMemo(() => ROUTE.map((r) => r.key), []);
  const clips = useMemo(() => (insp ? orderedClips(insp, routeOrder) : []), [insp, routeOrder]);
  const pending = clips.filter((c) => !c.clip.uploaded);
  const totalBytes = clips.reduce((n, c) => n + (c.clip.sizeBytes ?? 0), 0);
  const totalSec = clips.reduce((n, c) => n + (c.clip.durationSec ?? 0), 0);

  async function uploadAll() {
    if (!insp) return;
    setBusy(true); setError(null);
    try {
      for (const { stop, clip, orderIndex } of orderedClips(insp, routeOrder)) {
        if (clip.uploaded) continue;
        const stopDef = stopByKey(stop.key);
        const stepLabel = stopDef ? (stopDef.repeatable && stop.instance > 1 ? `${stopDef.label} ${stop.instance}` : stopDef.label) : stop.key;
        const info = await FileSystem.getInfoAsync(clip.uri);
        if (!info.exists) { clip.uploadError = "File is gone from this phone"; continue; }
        const sizeBytes = info.size ?? clip.sizeBytes ?? 0;
        const contentType = clip.uri.toLowerCase().endsWith(".mp4") ? "video/mp4" : "video/quicktime";
        const ticket = await requestClipUpload(reportId, { stepKey: stop.key, stepLabel, orderIndex, contentType, sizeBytes });
        clip.clipId = ticket.clipId;
        const task = FileSystem.createUploadTask(
          ticket.uploadUrl,
          clip.uri,
          { httpMethod: "PUT", uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT, headers: { "content-type": contentType, ...ticket.headers } },
          (p) => setProgress((s) => ({ ...s, [clip.uri]: p.totalBytesExpectedToSend ? p.totalBytesSent / p.totalBytesExpectedToSend : 0 })),
        );
        const res = await task.uploadAsync();
        if (!res || res.status < 200 || res.status >= 300) throw new Error(`Upload failed (${res?.status ?? "no response"}) for ${stepLabel}`);
        await completeClip(reportId, ticket.clipId, clip.durationSec);
        clip.uploaded = true; clip.uploadError = undefined;
        setProgress((s) => ({ ...s, [clip.uri]: 1 }));
        await saveInspection(insp);
        setInsp({ ...insp });
      }
      if (orderedClips(insp, routeOrder).every((c) => c.clip.uploaded)) {
        const r = await finishReport(reportId);
        insp.finishedAt = Date.now(); insp.dashboardUrl = r.dashboardUrl;
        await saveInspection(insp);
        setInsp({ ...insp });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      if (insp) { await saveInspection(insp); setInsp({ ...insp }); }
    } finally { setBusy(false); }
  }

  if (!insp || insp.reportId !== reportId) return <View style={styles.screen}><Text style={styles.sub}>Nothing to upload for this report on this phone.</Text></View>;

  if (isDemo(insp)) {
    return (
      <View style={styles.screen}>
        <Text style={styles.h1}>That's the route.</Text>
        <Text style={styles.sub}>You recorded {clips.length} demo clip{clips.length === 1 ? "" : "s"} across {new Set(clips.map((c) => c.stop.key)).size} stops. On a real inspection this screen uploads them straight to your dashboard, where the report is generated for you to review and publish.</Text>
        <Pressable style={styles.primary} onPress={async () => { await saveInspection(null); router.replace("/pair"); }}><Text style={styles.primaryText}>Connect to your dashboard</Text></Pressable>
        <Pressable style={[styles.primary, styles.secondary]} onPress={async () => { await saveInspection(null); router.replace("/"); }}><Text style={[styles.primaryText, styles.secondaryText]}>Clear the demo</Text></Pressable>
      </View>
    );
  }

  if (insp.finishedAt) {
    return (
      <View style={styles.screen}>
        <Text style={styles.h1}>Uploaded.</Text>
        <Text style={styles.sub}>All {clips.length} clips are in. Finish on the web: pay for the report, let it process, review the findings, and publish to your client.</Text>
        <Pressable style={styles.primary} onPress={() => insp.dashboardUrl && Linking.openURL(insp.dashboardUrl)}><Text style={styles.primaryText}>Open in the dashboard</Text></Pressable>
        <Pressable style={[styles.primary, styles.secondary]} onPress={async () => { await saveInspection(null); router.replace("/"); }}><Text style={[styles.primaryText, styles.secondaryText]}>Clear from this phone</Text></Pressable>
        <Text style={styles.foot}>The clips stay in your camera roll until you delete them there.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.h1}>{clips.length} clip{clips.length === 1 ? "" : "s"} · {Math.round(totalSec / 60)} min · {(totalBytes / 1e9).toFixed(2)} GB</Text>
      <Text style={styles.sub}>Uploads go straight from the phone to storage. Stay on Wi-Fi if you can. You can leave the app; come back to resume.</Text>

      {clips.map(({ stop, clip }) => {
        const def = stopByKey(stop.key);
        const p = clip.uploaded ? 1 : progress[clip.uri] ?? 0;
        return (
          <View key={clip.uri} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{def ? (def.repeatable && stop.instance > 1 ? `${def.label} ${stop.instance}` : def.label) : stop.key}</Text>
              <Text style={styles.rowMeta}>{clip.durationSec ?? "?"}s · {clip.sizeBytes ? `${(clip.sizeBytes / 1e6).toFixed(0)} MB` : "size unknown"}{clip.uploadError ? ` · ${clip.uploadError}` : ""}</Text>
              <View style={styles.bar}><View style={[styles.barFill, { width: `${Math.round(p * 100)}%` }, clip.uploaded && styles.barDone]} /></View>
            </View>
            <Text style={[styles.state, clip.uploaded && styles.stateDone]}>{clip.uploaded ? "✓" : p > 0 ? `${Math.round(p * 100)}%` : ""}</Text>
          </View>
        );
      })}

      {clips.length === 0 ? <Text style={styles.sub}>Record at least one stop first.</Text> : (
        <Pressable style={[styles.primary, busy && styles.disabled]} disabled={busy} onPress={uploadAll}>
          <Text style={styles.primaryText}>{busy ? "Uploading…" : pending.length ? `Upload ${pending.length} clip${pending.length === 1 ? "" : "s"} and finish` : "Finish"}</Text>
        </Pressable>
      )}
      {error && <Text style={styles.error}>{error}</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.xl, paddingBottom: 60, backgroundColor: colors.canvas, gap: space.md },
  h1: { color: colors.ink, fontSize: 22, fontWeight: "700", letterSpacing: -0.3 },
  sub: { color: colors.inkSoft, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: colors.surface, borderRadius: radius.md, padding: space.md, borderWidth: 1, borderColor: colors.hairline },
  rowTitle: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  rowMeta: { color: colors.inkFaint, fontSize: 12, marginTop: 2 },
  bar: { height: 3, backgroundColor: "rgba(241,238,232,0.12)", borderRadius: 2, marginTop: 8, overflow: "hidden" },
  barFill: { height: 3, backgroundColor: colors.accent },
  barDone: { backgroundColor: colors.good },
  state: { color: colors.inkSoft, fontWeight: "700", minWidth: 36, textAlign: "right", fontVariant: ["tabular-nums"] },
  stateDone: { color: colors.good },
  primary: { backgroundColor: colors.accent, paddingVertical: 16, borderRadius: radius.md, alignItems: "center", marginTop: space.md },
  primaryText: { color: colors.accentInk, fontWeight: "700", fontSize: 16 },
  secondary: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hairline },
  secondaryText: { color: colors.ink },
  disabled: { opacity: 0.5 },
  error: { color: colors.safety, fontSize: 14 },
  foot: { color: colors.inkFaint, fontSize: 12, marginTop: space.lg, textAlign: "center" },
});
