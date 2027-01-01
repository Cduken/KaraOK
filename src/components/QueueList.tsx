import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import type { Entry } from "@/lib/room";
import { cn } from "@/lib/utils";

type Actions = { canReorder: boolean; canSkip: boolean; canRemove: boolean; onPlay: (id: string) => void; onRemove: (id: string) => void };

function Row({ song, index, canReorder, canSkip, canRemove, onPlay, onRemove }: Actions & { song: Entry; index: number }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: song.id, disabled: !canReorder });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform && { ...transform, x: 0 }), transition }}
      className={cn("flex items-center gap-2 border-b border-paper/15 bg-ink py-3", isDragging && "relative z-10 rounded-md ring-2 ring-sun")}>
      {canReorder && (
        <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={`Drag to move ${song.title}`}
          className="grid h-11 w-8 shrink-0 cursor-grab touch-none place-items-center text-paper/60 active:cursor-grabbing">
          <GripVertical size={20} />
        </button>
      )}
      <span className="font-display w-6 text-3xl font-extrabold text-sun">{index + 1}</span>
      <button type="button" onClick={() => (canSkip ? onPlay(song.id) : toast.info("Ask the host for “Skip and play now” permission."))}
        aria-label={`Play ${song.title} now`} className="group min-h-11 min-w-0 flex-1 text-left">
        <p className={cn("leading-tight font-bold break-words", canSkip && "group-hover:text-sun group-hover:underline")}>
          {canSkip && <Play size={14} className="mr-1 inline fill-current text-sun" />}{song.title}
        </p>
        <p className="text-sm text-paper/65">Reserved by {song.by.name}</p>
      </button>
      {canRemove && <Button variant="secondary" className="px-3" aria-label={`Remove ${song.title}`} onClick={() => onRemove(song.id)}><Trash2 size={16} /></Button>}
    </li>
  );
}

export default function QueueList({ songs, onMove, ...actions }: Actions & { songs: Entry[]; onMove: (from: number, to: number) => void }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const end = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onMove(songs.findIndex((s) => s.id === active.id), songs.findIndex((s) => s.id === over.id));
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={end}>
      <SortableContext items={songs.map((s) => s.id)} strategy={verticalListSortingStrategy}>
        <ol className="lg:max-h-[50dvh] lg:overflow-y-auto">
          {songs.map((song, i) => <Row key={song.id} song={song} index={i} {...actions} />)}
        </ol>
      </SortableContext>
    </DndContext>
  );
}