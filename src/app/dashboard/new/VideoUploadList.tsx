"use client";

import { useState } from "react";
import { DndContext, DragOverlay, MouseSensor, TouchSensor, KeyboardSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, useSortable, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { VideoSelection } from "@/lib/video-uploads";

export type UploadVideo = VideoSelection & { file: File; status: "pending" | "uploading" | "uploaded"; progress: number };

export function formatVideoSize(bytes: number) {
  return bytes >= 1_000_000_000 ? `${(bytes / 1_000_000_000).toFixed(2)} GB` : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function VideoTile({ video, position, reordering, onRemove }: {
  video: UploadVideo; position: number; reordering: boolean; onRemove?: () => void;
}) {
  return <div className="overflow-hidden rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)]">
    {reordering && <div className="flex items-center gap-2 border-b border-[var(--color-rule-soft)] px-4 py-2 text-[11px] font-medium text-[var(--color-accent)]" aria-hidden><span className="text-base">⠿</span> Drag to reorder</div>}
    <div className="flex items-center gap-3 p-4">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--color-rule-soft)] text-[13px] font-medium tabular-nums" aria-hidden>{position + 1}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-medium" title={video.name}>{video.name}</p>
        <p className="mt-1 text-[12px] text-[var(--color-ink-soft)]">{formatVideoSize(video.sizeBytes)} · {video.status === "uploaded" ? "Uploaded" : video.status === "uploading" ? `Uploading ${video.progress.toFixed(0)}%` : "Ready to upload"}</p>
      </div>
      {onRemove && !reordering && <button type="button" onClick={onRemove} aria-label={`Remove ${video.name}`} className="shrink-0 rounded-md px-2 py-2 text-[12px] text-[var(--color-ink-soft)] hover:bg-[var(--color-rule-soft)] hover:text-[var(--color-ink)]">Remove</button>}
    </div>
    {video.status === "uploading" && <div role="progressbar" aria-label={`Uploading ${video.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(video.progress)} className="h-1 bg-[var(--color-rule-soft)]">
      <div className="h-full bg-[var(--color-accent)] transition-[width]" style={{ width: `${video.progress}%` }} />
    </div>}
  </div>;
}

function SortableVideo({ video, position, enabled, marker, onRemove }: {
  video: UploadVideo; position: number; enabled: boolean; marker: "before" | "after" | null; onRemove?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: video.id, disabled: !enabled });
  return <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
    {...(enabled ? attributes : {})} {...(enabled ? listeners : {})}
    aria-label={enabled ? `Move video ${position + 1}: ${video.name}` : undefined}
    aria-describedby={enabled ? "video-reorder-instructions" : undefined}
    className={`relative rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] ${enabled ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""} ${isDragging ? "opacity-25" : ""}`}>
    {marker && <div aria-hidden className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded bg-[var(--color-accent)] ${marker === "before" ? "-top-1.5" : "-bottom-1.5"}`} />}
    <VideoTile video={video} position={position} reordering={enabled} onRemove={onRemove} />
  </div>;
}

export function VideoUploadList({ videos, onChange, reordering, onReorderingChange, disabled, removable }: {
  videos: UploadVideo[]; onChange: (videos: UploadVideo[]) => void; reordering: boolean;
  onReorderingChange: (value: boolean) => void; disabled: boolean; removable: boolean;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = videos.map(video => video.id);
  const active = videos.find(video => video.id === activeId);
  function endDrag({ active, over }: DragEndEvent) {
    setActiveId(null); setOverId(null);
    if (disabled || !reordering || !over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from >= 0 && to >= 0) onChange(arrayMove(videos, from, to));
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="text-[12.5px] text-[var(--color-ink-soft)]">{videos.length} / 10 videos · {formatVideoSize(videos.reduce((sum, video) => sum + video.sizeBytes, 0))} / 3 GB</span>
      <button type="button" disabled={disabled || videos.length < 2} aria-pressed={reordering} onClick={() => onReorderingChange(!reordering)}
        className={`rounded-lg border bg-[var(--color-paper)] px-3 py-1.5 text-[12.5px] font-medium transition disabled:opacity-60 ${reordering ? "border-[var(--color-accent)] text-[var(--color-accent)]" : "border-[var(--color-rule)] text-[var(--color-ink-soft)] hover:border-[var(--color-ink-faint)]"}`}>
        {reordering ? "Done reordering" : "Reorder Videos"}
      </button>
    </div>
    {reordering && <p id="video-reorder-instructions" className="text-[12.5px] text-[var(--color-ink-soft)]">Drag a tile to a new position. With a keyboard, press Space, use the arrow keys, then Space to drop. Escape cancels.</p>}
    <DndContext id="report-videos" sensors={sensors} collisionDetection={closestCenter}
      onDragStart={({ active }) => setActiveId(String(active.id))} onDragOver={({ over }) => setOverId(over ? String(over.id) : null)}
      onDragEnd={endDrag} onDragCancel={() => { setActiveId(null); setOverId(null); }}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="space-y-3" aria-label="Video order">
          {videos.map((video, index) => <SortableVideo key={video.id} video={video} position={index} enabled={reordering && !disabled}
            marker={activeId && overId === video.id && activeId !== video.id ? (ids.indexOf(activeId) < index ? "after" : "before") : null}
            onRemove={removable && !disabled ? () => onChange(videos.filter(v => v.id !== video.id)) : undefined} />)}
        </div>
      </SortableContext>
      <DragOverlay>{active && <div className="cursor-grabbing rounded-xl border border-[var(--color-accent)] shadow-xl"><VideoTile video={active} position={ids.indexOf(active.id)} reordering /></div>}</DragOverlay>
    </DndContext>
  </div>;
}
