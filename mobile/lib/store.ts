import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * The in-progress inspection, persisted on the device so a crash, a call, or
 * a dead battery loses nothing. Clips stay on the phone until uploaded.
 */
export type Clip = {
  /** Local file URI from the camera. */
  uri: string;
  recordedAt: number;
  durationSec: number | null;
  sizeBytes: number | null;
  /** Set once the server has issued a ticket and the file is uploaded. */
  clipId?: string;
  uploaded?: boolean;
  uploadError?: string;
};

export type StopInstance = {
  /** Route stop key. */
  key: string;
  /** For repeatable stops: 1, 2, 3… Used in the label ("Bathroom 2"). */
  instance: number;
  /** Item ids the inspector marked as said. */
  said: string[];
  skipped?: boolean;
  clips: Clip[];
};

export type Inspection = {
  reportId: string;
  address: string;
  startedAt: number;
  stops: StopInstance[];
  finishedAt?: number;
  dashboardUrl?: string;
};

const KEY = "walkthrough.inspection";

export async function loadInspection(): Promise<Inspection | null> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Inspection) : null;
}

export async function saveInspection(i: Inspection | null) {
  if (!i) await AsyncStorage.removeItem(KEY);
  else await AsyncStorage.setItem(KEY, JSON.stringify(i));
}

export function stopId(s: Pick<StopInstance, "key" | "instance">) {
  return `${s.key}#${s.instance}`;
}

export function findStop(i: Inspection, key: string, instance: number) {
  return i.stops.find((s) => s.key === key && s.instance === instance);
}

export function ensureStop(i: Inspection, key: string, instance: number): StopInstance {
  let s = findStop(i, key, instance);
  if (!s) {
    s = { key, instance, said: [], clips: [] };
    i.stops.push(s);
  }
  return s;
}

/** Order clips the way the pipeline should hear them: route order, then instance, then recording time. */
export function orderedClips(i: Inspection, routeOrder: string[]): { stop: StopInstance; clip: Clip; orderIndex: number }[] {
  const out: { stop: StopInstance; clip: Clip; orderIndex: number }[] = [];
  const sorted = [...i.stops].sort((a, b) => routeOrder.indexOf(a.key) - routeOrder.indexOf(b.key) || a.instance - b.instance);
  let n = 0;
  for (const stop of sorted) for (const clip of [...stop.clips].sort((a, b) => a.recordedAt - b.recordedAt)) out.push({ stop, clip, orderIndex: n++ });
  return out;
}
