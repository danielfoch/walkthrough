import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import { pair, getBaseUrl, setBaseUrl } from "../lib/api";
import { colors, radius, space } from "../lib/theme";

export default function Pair() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showServer, setShowServer] = useState(false);
  const [server, setServer] = useState("");

  async function go() {
    setBusy(true); setError(null);
    try {
      if (server.trim()) await setBaseUrl(server.trim());
      const name = `${Platform.OS === "ios" ? "iPhone" : "Android"} · ${Constants.deviceName ?? "phone"}`;
      await pair(code.trim().toUpperCase(), name);
      router.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not connect.");
    } finally { setBusy(false); }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.h1}>Enter the code from your dashboard</Text>
      <Text style={styles.sub}>On the web, open Dashboard → Connect the app. It shows a six-character code that works for ten minutes.</Text>

      <TextInput
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        placeholder="ABC123"
        placeholderTextColor={colors.inkFaint}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={8}
        style={styles.input}
      />

      <Pressable style={[styles.primary, (busy || code.trim().length < 6) && styles.disabled]} disabled={busy || code.trim().length < 6} onPress={go}>
        <Text style={styles.primaryText}>{busy ? "Connecting…" : "Connect"}</Text>
      </Pressable>
      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable onPress={async () => { setShowServer((s) => !s); if (!server) setServer(await getBaseUrl()); }} style={{ marginTop: space.xl }}>
        <Text style={styles.link}>{showServer ? "Hide server address" : "Using a different server?"}</Text>
      </Pressable>
      {showServer && (
        <TextInput value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://…" placeholderTextColor={colors.inkFaint} style={[styles.input, styles.inputSmall]} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space.xl, backgroundColor: colors.canvas },
  h1: { color: colors.ink, fontSize: 24, fontWeight: "700", letterSpacing: -0.3 },
  sub: { color: colors.inkSoft, fontSize: 15, lineHeight: 22, marginTop: space.sm, marginBottom: space.xl },
  input: { backgroundColor: colors.surface, color: colors.ink, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, paddingHorizontal: 16, paddingVertical: 16, fontSize: 28, letterSpacing: 6, textAlign: "center", fontVariant: ["tabular-nums"] },
  inputSmall: { fontSize: 15, letterSpacing: 0, textAlign: "left", marginTop: space.sm },
  primary: { backgroundColor: colors.accent, paddingVertical: 16, borderRadius: radius.md, alignItems: "center", marginTop: space.lg },
  primaryText: { color: colors.accentInk, fontWeight: "700", fontSize: 16 },
  disabled: { opacity: 0.5 },
  error: { color: colors.safety, marginTop: space.md, fontSize: 14 },
  link: { color: colors.inkSoft, textDecorationLine: "underline", fontSize: 13 },
});
