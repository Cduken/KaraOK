import * as D from "@radix-ui/react-dialog";
import { useState, type FormEvent } from "react";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { createRoom, joinRoom, type Member } from "@/lib/room";

export type Enter = (code: string, me: Member) => void;
export default function RoomModal({ mode, initialCode = "", onClose, onEnter }: { initialCode?: string; mode: "create" | "join"; onClose: () => void; onEnter: Enter }) {
  const [name, setName] = useState(""), [code, setCode] = useState(initialCode);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [made, setMade] = useState<{ code: string; me: Member }>();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Enter a nickname.");
    if (mode === "join" && code.length !== 6) return setError("The room code has 6 digits.");
    setError(""); setBusy(true);
    const nick = name.trim();
    const run = mode === "create" ? createRoom(nick).then(setMade) : joinRoom(code, nick).then((me) => onEnter(code, me));
    run.catch((err) => setError(err.message)).finally(() => setBusy(false));
  };
  return (
    <D.Root open onOpenChange={(o) => !o && onClose()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 bg-black/70 backdrop-blur-sm" />
        <D.Content aria-describedby={undefined} className="fixed top-1/2 left-1/2 w-[92vw] max-w-sm -translate-1/2 rounded-lg bg-paper p-6 text-ink max-h-[90dvh] overflow-y-auto">
          <D.Title className="font-display mb-4 text-3xl font-extrabold">{made ? "Your room is ready" : mode === "create" ? "Create a room" : "Join a room"}</D.Title>
          {made ? (
            <div className="grid gap-3 text-center">
              <p className="font-display text-5xl tracking-widest">{made.code}</p>
              <Button variant="secondary" onClick={() => navigator.clipboard.writeText(made.code).then(() => toast.success("Room code copied"), () => toast.error("Copy failed. Select the code instead."))}><Copy size={16} />Copy room code</Button>
              <Button onClick={() => onEnter(made.code, made.me)}>Enter room</Button>
            </div>
          ) : (
            <form onSubmit={submit} className="grid gap-3">
              {mode === "join" && <Input aria-label="Room code" inputMode="numeric" placeholder="6-digit room code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} />}
              <Input aria-label="Nickname" maxLength={20} placeholder="Your nickname" value={name} onChange={(e) => setName(e.target.value)} />
              {error && <p role="alert" className="text-sm font-bold text-chili">{error}</p>}
              <Button disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />}{mode === "create" ? "Create room" : "Join room"}</Button>
            </form>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
