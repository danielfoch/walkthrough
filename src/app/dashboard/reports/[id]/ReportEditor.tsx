"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DndContext, DragOverlay, MouseSensor, TouchSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { FindingPhotos } from "./FindingPhotos";
import { SortableFinding, FindingDragPreview } from "./SortableFinding";
import { useEditingBlock, useReportEditing } from "./ReportEditingState";
import { SECTIONS, SEVERITY_META, COST_BAND_LABEL, formatTimecode } from "@/lib/domain";
import { SEVERITIES, COST_BANDS, type Finding, type MediaItem, type ReportAnalysis } from "@/lib/db/schema";
import { SEVERITY_DOT } from "@/components/report/SeverityChip";
import {
  createFinding,
  deleteFinding,
  updateAnalysis,
  updateFinding,
  reorderFindings,
  type ActionResult,
  type AnalysisInput,
  type FindingInput,
} from "./actions";

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

const field =
  "w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 -mx-2 text-[14px] leading-relaxed outline-none transition hover:border-[var(--color-rule)] focus:border-[var(--color-ink)] focus:bg-white focus:ring-2 focus:ring-[var(--color-ink)]/10";
const label = "block text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase mb-1";
const select =
  "rounded-md border border-[var(--color-rule)] bg-white px-2 py-1 text-[12.5px] font-medium outline-none focus:border-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-ink)]/10";

type SaveState = "idle" | "saving" | "saved" | "error";

/**
 * Save-on-blur. A card serialises its draft whenever focus leaves it; if the
 * draft differs from what was last written, it saves. No save button to
 * forget, no keystroke-level chatter to the server.
 */
function useAutosave<T>(initial: T, write: (value: T) => Promise<ActionResult>) {
  const lastSaved = useRef(JSON.stringify(initial));
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(
    (value: T) => {
      const next = JSON.stringify(value);
      if (next === lastSaved.current) return;
      setState("saving");
      setError(null);
      startTransition(async () => {
        // A server action can reject outright (network drop, server crash)
        // rather than return { ok: false }; without this the card would sit
        // on "Saving…" forever and the inspector would assume it saved.
        let result: ActionResult;
        try {
          result = await write(value);
        } catch {
          result = { ok: false, error: "Couldn't save — check your connection and try again." };
        }
        if (result.ok) {
          lastSaved.current = next;
          setState("saved");
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => setState("idle"), 1800);
        } else {
          setState("error");
          setError(result.error);
        }
      });
    },
    [write],
  );

  return { state, error, flush };
}

function SaveIndicator({ state, error }: { state: SaveState; error: string | null }) {
  if (state === "idle") return null;
  return (
    <span
      role="status"
      className={`text-[11.5px] ${
        state === "error" ? "text-[var(--color-sev-safety)]" : "text-[var(--color-ink-faint)]"
      }`}
    >
      {state === "saving" && "Saving…"}
      {state === "saved" && "Saved"}
      {state === "error" && (error ?? "Couldn't save")}
    </span>
  );
}

/** Grows with its content so an inspector never edits a paragraph through a slot. */
function AutoTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const size = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  };
  return (
    <textarea
      {...props}
      ref={size}
      rows={2}
      onInput={(e) => {
        size(e.currentTarget);
        props.onInput?.(e);
      }}
      className={`${field} resize-none ${props.className ?? ""}`}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Summary editor                                                      */
/* ------------------------------------------------------------------ */

function AnalysisEditor({ reportId, initial }: { reportId: string; initial: ReportAnalysis }) {
  const toDraft = (a: ReportAnalysis): AnalysisInput => ({
    headline: a.headline,
    overview: a.overview,
    conditionSummary: a.conditionSummary,
    topPriorities: a.topPriorities ?? [],
    positives: a.positives ?? [],
    scopeNotes: a.scopeNotes ?? null,
  });
  const [draft, setDraft] = useState<AnalysisInput>(() => toDraft(initial));
  const { state, error, flush } = useAutosave(draft, (v) => updateAnalysis(reportId, v));

  const lines = (arr: string[]) => arr.join("\n");
  const fromLines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

  return (
    <section
      onBlur={() => flush(draft)}
      className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-[15px] font-semibold">Summary</h2>
        <SaveIndicator state={state} error={error} />
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <label className={label}>Headline</label>
          <input
            value={draft.headline}
            onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
            className={`${field} text-[16px] font-semibold`}
          />
        </div>
        <div>
          <label className={label}>Overview</label>
          <AutoTextarea value={draft.overview} onChange={(e) => setDraft({ ...draft, overview: e.target.value })} />
        </div>
        <div>
          <label className={label}>Condition summary</label>
          <AutoTextarea
            value={draft.conditionSummary}
            onChange={(e) => setDraft({ ...draft, conditionSummary: e.target.value })}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label}>What to deal with first — one per line</label>
            <AutoTextarea
              value={lines(draft.topPriorities)}
              onChange={(e) => setDraft({ ...draft, topPriorities: fromLines(e.target.value) })}
            />
          </div>
          <div>
            <label className={label}>In good shape — one per line</label>
            <AutoTextarea
              value={lines(draft.positives)}
              onChange={(e) => setDraft({ ...draft, positives: fromLines(e.target.value) })}
            />
          </div>
        </div>
        <div>
          <label className={label}>What wasn&apos;t inspected</label>
          <AutoTextarea
            value={draft.scopeNotes ?? ""}
            placeholder="Areas you couldn't access, and why."
            onChange={(e) => setDraft({ ...draft, scopeNotes: e.target.value || null })}
          />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Finding editor                                                      */
/* ------------------------------------------------------------------ */

function FindingEditor({ finding, media, reordering }: { finding: Finding; media: MediaItem[]; reordering: boolean }) {
  const router = useRouter();
  const toDraft = (f: Finding): FindingInput => ({
    id: f.id,
    title: f.title,
    severity: f.severity,
    section: f.section,
    location: f.location,
    costBand: f.costBand,
    whatWeFound: f.whatWeFound,
    whatItMeans: f.whatItMeans,
    whatToDo: f.whatToDo,
  });
  const [draft, setDraft] = useState<FindingInput>(() => toDraft(finding));
  const { state, error, flush } = useAutosave(draft, updateFinding);
  const [deleting, setDeleting] = useState(false);

  const set = <K extends keyof FindingInput>(k: K, v: FindingInput[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function remove() {
    if (!confirm(`Delete "${draft.title}"? This can't be undone.`)) return;
    setDeleting(true);
    const r = await deleteFinding(finding.id);
    if (r.ok) router.refresh();
    else {
      setDeleting(false);
      alert(r.error);
    }
  }

  return (
    <article
      id={`edit-${finding.id}`}
      onBlur={() => flush(draft)}
      className={`rounded-xl border bg-[var(--color-paper)] transition ${reordering ? "border-dashed border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]/15" : "border-[var(--color-rule)]"} ${deleting ? "opacity-40" : ""}`}
    >
      {reordering && <div className="flex items-center gap-2 border-b border-[var(--color-rule-soft)] px-5 py-2 text-[11px] font-medium text-[var(--color-accent)]" aria-hidden><span className="text-base">⠿</span> Drag to reorder</div>}
      <div inert={reordering} className={reordering ? "pointer-events-none" : undefined}>
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-rule-soft)] px-4 py-2.5 sm:px-5">
        <span className={`h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[draft.severity]}`} aria-hidden />
        <select
          value={draft.severity}
          onChange={(e) => {
            set("severity", e.target.value as FindingInput["severity"]);
          }}
          className={select}
          aria-label="Severity"
        >
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {SEVERITY_META[s].label}
            </option>
          ))}
        </select>
        <select
          value={draft.section}
          onChange={(e) => set("section", e.target.value)}
          className={select}
          aria-label="Section"
        >
          {SECTIONS.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        <select
          value={draft.costBand ?? ""}
          onChange={(e) => set("costBand", (e.target.value || null) as FindingInput["costBand"])}
          className={select}
          aria-label="Cost estimate"
        >
          <option value="">No cost estimate</option>
          {COST_BANDS.map((c) => (
            <option key={c} value={c}>
              {COST_BAND_LABEL[c]}
            </option>
          ))}
        </select>

        <span className="ml-auto flex items-center gap-3">
          <SaveIndicator state={state} error={error} />
          {finding.timestampSec != null && (
            <span className="font-mono text-[11px] text-[var(--color-ink-faint)] tabular-nums">
              {formatTimecode(finding.timestampSec)}
            </span>
          )}
          <button
            type="button"
            onClick={remove}
            className="text-[12px] text-[var(--color-ink-faint)] transition hover:text-[var(--color-sev-safety)]"
          >
            Delete
          </button>
        </span>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-[112px_minmax(0,1fr)] sm:p-5">
        <FindingPhotos reportId={finding.reportId} findingId={finding.id} media={media} disabled={reordering || deleting} />

        <div className="min-w-0 space-y-3">
          <input
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Finding title"
            className={`${field} text-[15.5px] font-semibold`}
            aria-label="Title"
          />
          <input
            value={draft.location ?? ""}
            onChange={(e) => set("location", e.target.value || null)}
            placeholder="Location in the property (optional)"
            className={`${field} text-[13px]`}
            aria-label="Location"
          />
          <div>
            <label className={label}>What we found</label>
            <AutoTextarea value={draft.whatWeFound} onChange={(e) => set("whatWeFound", e.target.value)} />
          </div>
          <div>
            <label className={label}>What this means for the buyer</label>
            <AutoTextarea value={draft.whatItMeans} onChange={(e) => set("whatItMeans", e.target.value)} />
          </div>
          <div>
            <label className={label}>Recommended next step</label>
            <AutoTextarea value={draft.whatToDo} onChange={(e) => set("whatToDo", e.target.value)} />
          </div>
          {finding.transcriptQuote && (
            <p className="text-[12px] leading-relaxed text-[var(--color-ink-faint)] italic">
              You said: “{finding.transcriptQuote}”
            </p>
          )}
        </div>
      </div>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* The editor                                                          */
/* ------------------------------------------------------------------ */

export function ReportEditor({
  reportId,
  analysis,
  findings,
  media,
}: {
  reportId: string;
  analysis: ReportAnalysis | null;
  findings: Finding[];
  media: MediaItem[];
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [savingOrder, setSavingOrder] = useState(false);
  const savingRef = useRef(false);
  const [order, setOrder] = useState<string[] | null>(null);
  const orderSource = useRef(findings);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderSaved, setOrderSaved] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const { reason } = useReportEditing();
  useEditingBlock("finding-order", reordering ? (savingOrder ? "Wait for the finding order to save." : "Finish reordering before publishing.") : null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const findingMap = new Map(findings.map(f => [f.id, f]));
  const ordered = order
    ? [...order.flatMap(id => findingMap.get(id) ? [findingMap.get(id)!] : []), ...findings.filter(f => !order.includes(f.id))]
    : findings;
  const ids = ordered.map(f => f.id);
  const activeFinding = activeId ? findingMap.get(activeId) : null;
  useEffect(() => {
    // A successful server action refreshes these rows. Release the optimistic
    // order so later changes from another window also appear in this editor.
    if (order && !savingOrder && !orderError && findings !== orderSource.current) setOrder(null);
  }, [findings, order, savingOrder, orderError]);
  const control = "rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--color-ink-soft)] transition hover:border-[var(--color-ink-faint)] hover:text-[var(--color-ink)] disabled:opacity-60";

  const byFinding = new Map<string, MediaItem[]>();
  for (const m of media) {
    if (!m.findingId) continue;
    byFinding.set(m.findingId, [...(byFinding.get(m.findingId) ?? []), m]);
  }

  async function add() {
    setAdding(true);
    try {
      const r = await createFinding(reportId);
      if (!r.ok) return alert(r.error);
      router.refresh();
      setTimeout(() => document.getElementById(`edit-${r.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 350);
    } catch { alert("Couldn't add a finding. Check your connection and try again."); }
    finally { setAdding(false); }
  }

  async function saveOrder(next: string[]) {
    if (savingRef.current) return;
    orderSource.current = findings;
    savingRef.current = true;
    setSavingOrder(true);
    setOrderError(null);
    setOrderSaved(false);
    try {
      const result = await reorderFindings(reportId, next);
      if (!result.ok) setOrderError(result.error);
      else setOrderSaved(true);
    } catch { setOrderError("Couldn't save the order. Check your connection and retry."); }
    finally { savingRef.current = false; setSavingOrder(false); }
  }

  function endDrag({ active, over }: DragEndEvent) {
    setActiveId(null);
    setOverId(null);
    if (!over || active.id === over.id || savingRef.current) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    const next = arrayMove(ids, from, to);
    setOrder(next);
    void saveOrder(next);
  }

  return (
    <div className="mt-8 space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight">Edit the report</h2>
          <p className="mt-0.5 text-[13px] text-[var(--color-ink-soft)]">
            Fix anything the AI got wrong. Changes save when you click away from a field.
          </p>
        </div>
      </div>

      {analysis && <AnalysisEditor reportId={reportId} initial={analysis} />}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <h2 className="text-[15px] font-semibold">
          Findings <span className="ml-1 text-[13px] font-normal text-[var(--color-ink-faint)]">{findings.length}</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setReordering(!reordering); setOrderSaved(false); }}
            disabled={adding || savingOrder || !!orderError || (!reordering && (findings.length < 2 || !!reason))} aria-pressed={reordering}
            className={`${control} ${reordering ? "border-[var(--color-accent)] text-[var(--color-accent)]" : ""}`}>
            {reordering ? "Done reordering" : "Reorder Findings"}
          </button>
          <button type="button" onClick={add} disabled={adding || reordering} className={control}>
            {adding ? "Adding…" : "Add a finding"}
          </button>
        </div>
      </div>

      {reordering && <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[var(--color-ink-soft)]">
        <p id="reorder-instructions">Drag a tile to a new position. With a keyboard, press Space, use the arrow keys, then Space to drop. Escape cancels.</p>
        <span role="status">{savingOrder ? "Saving order…" : orderSaved ? "Order saved" : ""}</span>
      </div>}
      {orderError && <div role="alert" className="rounded-lg border border-[var(--color-rule)] p-3 text-[13px] text-[var(--color-sev-safety)]">
        <p>{orderError}</p>
        <div className="mt-2 flex gap-4">
          <button type="button" disabled={savingOrder} onClick={() => void saveOrder(ids)} className="underline">Retry saving</button>
          <button type="button" disabled={savingOrder} onClick={() => { setOrder(null); setOrderError(null); setReordering(false); router.refresh(); }} className="underline">Restore saved order</button>
        </div>
      </div>}
      <DndContext id={`findings-${reportId}`} sensors={sensors} collisionDetection={closestCenter}
        onDragStart={({ active }) => { setActiveId(String(active.id)); setOrderSaved(false); }}
        onDragOver={({ over }) => setOverId(over ? String(over.id) : null)}
        onDragEnd={endDrag} onDragCancel={() => { setActiveId(null); setOverId(null); }}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
      <div className="space-y-4" aria-label="Findings">
        {ordered.map((f, index) => (
          <SortableFinding key={f.id} finding={f} position={index} enabled={reordering && !savingOrder && !orderError}
            marker={activeId && overId === f.id && activeId !== f.id ? (ids.indexOf(activeId) < index ? "after" : "before") : null}>
            <FindingEditor finding={f} media={byFinding.get(f.id) ?? []} reordering={reordering} />
          </SortableFinding>
        ))}
        {findings.length === 0 && (
          <p className="rounded-xl border border-dashed border-[var(--color-rule)] p-10 text-center text-sm text-[var(--color-ink-faint)]">
            No findings. Add one above, or retry processing if the walkthrough should have produced some.
          </p>
        )}
      </div>
      </SortableContext>
      <DragOverlay>{activeFinding && <FindingDragPreview finding={activeFinding} media={byFinding.get(activeFinding.id) ?? []} />}</DragOverlay>
      </DndContext>
    </div>
  );
}
