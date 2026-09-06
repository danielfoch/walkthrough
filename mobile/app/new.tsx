import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { createReport } from "../lib/api";
import { saveInspection } from "../lib/store";
import { colors, radius, space } from "../lib/theme";

export default function NewInspection() {
  const router = useRouter();
  const [f, setF] = useState({ propertyAddress: "", propertyCity: "", propertyRegion: "", propertyPostal: "", clientName: "", clientEmail: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });

  async function start() {
    setBusy(true); setError(null);
    try {
      const { id } = await createReport({ ...f, inspectionDate: new Date().toISOString().slice(0, 10) });
      const address = [f.propertyAddress, f.propertyCity].filter(Boolean).join(", ");
      await saveInspection({ reportId: id, address, startedAt: Date.now(), stops: [] });
      router.replace(`/inspect/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the report.");
    } finally { setBusy(false); }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
        <Text style={styles.sub}>The address goes on the report. Client details are optional now and can be added on the web.</Text>
        <Field label="Property address" value={f.propertyAddress} onChange={set("propertyAddress")} placeholder="42 Maple Street" autoFocus />
        <View style={styles.row}>
          <Field label="City" value={f.propertyCity} onChange={set("propertyCity")} placeholder="Ottawa" style={{ flex: 2 }} />
          <Field label="Prov/State" value={f.propertyRegion} onChange={set("propertyRegion")} placeholder="ON" style={{ flex: 1 }} />
        </View>
        <Field label="Postal / ZIP" value={f.propertyPostal} onChange={set("propertyPostal")} placeholder="K1S 3H4" />
        <Field label="Client name" value={f.clientName} onChange={set("clientName")} placeholder="Jordan Reyes" />
        <Field label="Client email" value={f.clientEmail} onChange={set("clientEmail")} placeholder="jordan@email.com" keyboardType="email-address" />

        <Pressable style={[styles.primary, (busy || !f.propertyAddress.trim()) && styles.disabled]} disabled={busy || !f.propertyAddress.trim()} onPress={start}>
          <Text style={styles.primaryText}>{busy ? "Creating…" : "Start the route"}</Text>
        </Pressable>
        {error && <Text style={styles.error}>{error}</Text>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, value, onChange, placeholder, style, keyboardType, autoFocus }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; style?: object; keyboardType?: "default" | "email-address"; autoFocus?: boolean }) {
  return (
    <View style={[{ marginBottom: space.md }, style]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.inkFaint} autoCapitalize={keyboardType === "email-address" ? "none" : "words"} autoCorrect={false} keyboardType={keyboardType ?? "default"} autoFocus={autoFocus} style={styles.input} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.xl, backgroundColor: colors.canvas, paddingBottom: 60 },
  sub: { color: colors.inkSoft, fontSize: 14, lineHeight: 20, marginBottom: space.lg },
  row: { flexDirection: "row", gap: space.md },
  label: { color: colors.inkSoft, fontSize: 12, fontWeight: "600", marginBottom: 6 },
  input: { backgroundColor: colors.surface, color: colors.ink, borderRadius: radius.md, borderWidth: 1, borderColor: colors.hairline, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  primary: { backgroundColor: colors.accent, paddingVertical: 16, borderRadius: radius.md, alignItems: "center", marginTop: space.lg },
  primaryText: { color: colors.accentInk, fontWeight: "700", fontSize: 16 },
  disabled: { opacity: 0.5 },
  error: { color: colors.safety, marginTop: space.md, fontSize: 14 },
});
