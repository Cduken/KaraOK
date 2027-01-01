import { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Check,
  Copy,
  Plus,
  ListMusic,
  LogOut,
  Search,
  Users,
  Pause,
  Play,
  SkipForward,
  Trash2,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import MicButton from "@/components/MicButton";
import Player from "@/components/Player";
import { recommend, searchSongs } from "@/lib/youtube";
import { cn } from "@/lib/utils";
import {
  act,
  db,
  subscribe,
  type Member,
  type Room as R,
  type Song,
} from "@/lib/room";

const PERMS = [
  ["play", "Play/pause"],
  ["skip", "Skip and play now"],
  ["reorder", "Reorder"],
  ["remove", "Remove"],
] as const;
type Perm = (typeof PERMS)[number][0];
type RoomState = R & { perms?: Record<string, Partial<Record<Perm, boolean>>> };

const head = "font-display mb-2 text-2xl font-extrabold";

export default function Room({
  code,
  me,
  onLeave,
}: {
  code: string;
  me: Member;
  onLeave: () => void;
}) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [results, setResults] = useState<Song[] | null>(null),
    [searching, setSearching] = useState(false);
  const [q, setQ] = useState(""),
    [tab, setTab] = useState<"songs" | "queue" | "people">("songs");
  const [online, setOnline] = useState(navigator.onLine);
  const fail = (e: Error) => toast.error(e.message);
  const send = (action: string, payload?: object) =>
    act(code, action, payload).then(setRoom, fail);
  useEffect(() => {
    const off = subscribe(code, setRoom);
    const net = () => setOnline(navigator.onLine);
    addEventListener("online", net);
    addEventListener("offline", net);
    return () => {
      off();
      removeEventListener("online", net);
      removeEventListener("offline", net);
    };
  }, [code]);
  const host = room?.hostId === me.id;
  const [pending, setPending] = useState<string[]>([]),
    [justAdded, setJustAdded] = useState("");
  const [recs, setRecs] = useState<Song[]>([]);
  const playingId = room?.current?.code,
    loaded = !!room;
  useEffect(() => {
    if (!loaded) return;
    let stale = false;
    recommend(playingId).then(
      (songs) => {
        if (!stale) setRecs(songs);
      },
      () => {},
    );
    return () => {
      stale = true;
    };
  }, [loaded, playingId]);

  if (!room)
    return (
      <div
        aria-label="Loading room"
        className="mx-auto grid max-w-6xl gap-4 p-4"
      >
        {["h-12", "aspect-video", "h-40"].map((h) => (
          <div
            key={h}
            className={cn("animate-pulse rounded-md bg-paper/10", h)}
          />
        ))}
      </div>
    );

  // Host can do everything. Others start with play/pause only.
  const allowed = (id: string, perm: Perm) =>
    room.perms?.[id]?.[perm] ?? perm === "play";
  const can = (perm: Perm) => host || allowed(me.id, perm);
  const queueAction = (action: string, payload: object) =>
    db
      .rpc("queue_action", {
        p_code: code,
        p_action: action,
        p_payload: payload,
      })
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        else setRoom(data);
      });
  const reserve = (song: Song) => {
    setPending((p) => [...p, song.code]);
    act(code, "reserve", song)
      .then((r) => {
        setRoom(r);
        setJustAdded(song.code);
        toast.success(`Reserved ${song.title}`);
      }, fail)
      .finally(() => setPending((p) => p.filter((c) => c !== song.code)));
  };
  const search = (text = q) => {
    if (!text.trim() || searching) return;
    setSearching(true);
    searchSongs(text)
      .then(setResults, fail)
      .finally(() => setSearching(false));
  };
  const cur = room.current;

  const hostName = room.members.find((m) => m.id === room.hostId)?.name;
  const show = (t: typeof tab) => (tab === t ? "block" : "hidden lg:block");

  return (
    <div className="mx-auto max-w-[1400px] pb-24 lg:px-6 lg:pb-8">
      {!online && (
        <p role="status" className="flex gap-2 bg-chili p-3 text-white">
          <WifiOff />
          You're offline. Reconnecting…
        </p>
      )}
      <header className="sticky top-0 z-20 flex h-17 items-center gap-2 bg-ink px-3 lg:px-0">
        <p className="font-display text-2xl font-extrabold">
          Kara
          <span className="ml-0.5 rounded bg-sun px-1 text-ink">OYeah!</span>
        </p>
        <p className="hidden min-w-0 truncate text-paper/70 sm:block">
          {hostName}'s room, {room.members.length} online
        </p>
        <Button
          variant="secondary"
          className="font-display ml-auto text-xl tracking-wider"
          aria-label={`Copy room code ${code}`}
          onClick={() =>
            navigator.clipboard.writeText(code).then(
              () => toast.success("Room code copied"),
              () => toast.error("Copy failed"),
            )
          }
        >
          {code}
          <Copy size={16} />
        </Button>
        <Button
          variant="secondary"
          aria-label="Leave Room"
          onClick={() => act(code, "leave").then(onLeave, fail)}
        >
          <LogOut size={18} />
          <span className="hidden sm:inline">Leave Room</span>
        </Button>
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] lg:items-start lg:gap-6">
        <div className="contents lg:block lg:min-w-0">
          <section className="z-10 bg-ink [@media(min-height:600px)]:max-lg:sticky [@media(min-height:600px)]:max-lg:top-17">
            {cur ? (
              <Player
                key={cur.id}
                code={code}
                syncId={cur.id}
                host={host}
                canControl={can("play")}
                videoId={cur.code}
                playing={room.playing}
                onEnded={() => {
                  if (host) send("next");
                }}
              />
            ) : (
              <div className="grid aspect-video w-full place-items-center border-y-2 border-paper/15 bg-black/30 p-6 text-center">
                <div>
                  <p className="font-display text-3xl font-extrabold text-sun sm:text-5xl">
                    Waiting for the next song
                  </p>
                  <p className="mt-2 text-paper/70">
                    Reserve one from the songbook.
                  </p>
                </div>
              </div>
            )}
            <div className="flex items-center gap-2 px-3 py-2 lg:px-0">
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">
                  {cur ? cur.title : "Nothing playing"}
                </p>
                {cur && (
                  <p className="truncate text-sm text-sun">
                    {cur.by.name} is singing
                  </p>
                )}
              </div>
              <Button
                disabled={!cur || !can("play")}
                aria-label={room.playing ? "Pause" : "Play"}
                onClick={() =>
                  db
                    .rpc("set_playing", {
                      p_code: code,
                      p_playing: !room.playing,
                    })
                    .then(({ error }) => {
                      if (error) toast.error(error.message);
                    })
                }
              >
                {room.playing ? <Pause size={18} /> : <Play size={18} />}
              </Button>
              {can("skip") && (
                <Button
                  variant="secondary"
                  disabled={!cur}
                  aria-label="Next song"
                  onClick={() => queueAction("next", { current: cur?.id })}
                >
                  <SkipForward size={18} />
                </Button>
              )}
            </div>
          </section>

          <section
            className={cn(
              "m-3 rounded-lg bg-paper p-4 text-ink lg:mx-0",
              show("songs"),
            )}
          >
            <h2 className={head}>Songbook</h2>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                search();
              }}
            >
              <Input
                type="search"
                aria-label="Search songs"
                placeholder="Song title or artist"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  if (!e.target.value.trim()) setResults(null);
                }}
              />
              <MicButton
                onText={(text) => {
                  setQ(text);
                  search(text);
                }}
              />
              <Button
                className="bg-ink text-paper hover:bg-ink/85"
                disabled={searching}
                aria-label="Search"
              >
                <Search size={20} />
              </Button>
            </form>
            {results ? (
              <button
                className="mt-3 min-h-11 font-bold underline"
                onClick={() => {
                  setResults(null);
                  setQ("");
                }}
              >
                Back to recommended
              </button>
            ) : (
              recs.length > 0 && (
                <h3 className="mt-3 font-bold">Recommended for you</h3>
              )
            )}
            <ul className="mt-2 2xl:grid 2xl:grid-cols-2 2xl:gap-x-6">
              {searching && (
                <li role="status" className="py-4">
                  Searching…
                </li>
              )}
              {(results ?? recs).map((s) => {
                const same = [cur, ...room.queue].filter(
                  (e) => e?.code === s.code,
                );
                const mine = same.some((e) => e?.by.id === me.id);
                const label = mine
                  ? "Reserved by you"
                  : same[0]
                    ? `Reserved by ${same[0].by.name}`
                    : "";
                return (
                  <li
                    key={s.code}
                    className={cn(
                      "flex items-start gap-3 rounded-md border-b border-dashed border-ink/25 px-1 py-3 transition-transform hover:translate-x-1",
                      justAdded === s.code &&
                        mine &&
                        "animate-[flash_1.2s_ease-out]",
                    )}
                  >
                    <img
                      src={`https://i.ytimg.com/vi/${s.code}/mqdefault.jpg`}
                      alt=""
                      className="h-11 w-16 shrink-0 rounded object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="leading-tight font-bold break-words">
                        {s.title}
                      </p>
                      <p className="text-sm text-ink/65">{s.artist}</p>
                      {label && (
                        <p className="mt-1 inline-block rounded bg-ink px-2 text-sm font-bold text-sun">
                          {label}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={mine || pending.includes(s.code)}
                      onClick={() => reserve(s)}
                      aria-label={
                        mine
                          ? `${s.title} already reserved`
                          : `Reserve ${s.title}`
                      }
                      title={mine ? "Already reserved" : "Reserve"}
                      className={cn(
                        "grid size-11 shrink-0 place-items-center self-center rounded-full border-2 transition hover:scale-110 active:scale-90 disabled:hover:scale-100",
                        mine
                          ? "animate-[pop_.4s_ease-out] border-emerald-700 bg-emerald-700 text-white"
                          : "border-chili text-chili hover:bg-chili hover:text-white disabled:opacity-40",
                      )}
                    >
                      {mine ? <Check size={20} /> : <Plus size={20} />}
                    </button>
                  </li>
                );
              })}
              {!searching && !(results ?? recs).length && (
                <li className="py-4 text-ink/65">
                  {results
                    ? "No videos found. Try another title or artist."
                    : "Search for a song to reserve it."}
                </li>
              )}
            </ul>
          </section>
        </div>

        <aside className="px-3 pt-3 lg:sticky lg:top-21 lg:px-0 lg:pt-0">
          <section className={show("queue")}>
            <h2 className={head}>Up next</h2>
            <ol className="lg:max-h-[50dvh] lg:overflow-y-auto">
              {room.queue.map((e, i) => (
                <li
                  key={e.id}
                  className="flex items-center gap-3 border-b border-paper/15 py-3"
                >
                  <span className="font-display w-7 text-3xl font-extrabold text-sun">
                    {i + 1}
                  </span>
                  <button
                    disabled={!can("skip")}
                    onClick={() => queueAction("play_now", { id: e.id })}
                    aria-label={`Play ${e.title} now`}
                    className="min-h-11 min-w-0 flex-1 text-left enabled:hover:text-sun disabled:cursor-default"
                  >
                    <p className="line-clamp-2 leading-tight font-bold">
                      {e.title}
                    </p>
                    <p className="truncate text-sm text-paper/65">{e.artist}</p>
                    <p className="text-sm text-paper/65">
                      Reserved by {e.by.name}
                      {can("skip") && ". Tap to play"}
                    </p>
                  </button>
                  {can("reorder") && (
                    <div className="grid gap-1">
                      <Button
                        variant="secondary"
                        className="px-3"
                        disabled={i === 0}
                        aria-label={`Move ${e.title} up`}
                        onClick={() =>
                          queueAction("move", { id: e.id, dir: -1 })
                        }
                      >
                        <ChevronUp size={16} />
                      </Button>
                      <Button
                        variant="secondary"
                        className="px-3"
                        disabled={i === room.queue.length - 1}
                        aria-label={`Move ${e.title} down`}
                        onClick={() =>
                          queueAction("move", { id: e.id, dir: 1 })
                        }
                      >
                        <ChevronDown size={16} />
                      </Button>
                    </div>
                  )}
                  {can("remove") && (
                    <Button
                      variant="secondary"
                      className="px-3"
                      aria-label={`Remove ${e.title}`}
                      onClick={() => queueAction("remove", { id: e.id })}
                    >
                      <Trash2 size={16} />
                    </Button>
                  )}
                </li>
              ))}
            </ol>
            {!room.queue.length && (
              <p className="py-3 text-paper/65">No reserved songs yet.</p>
            )}
          </section>
          <section className={cn("lg:mt-8", show("people"))}>
            <h2 className={head}>In the room ({room.members.length})</h2>
            <ul>
              {room.members.map((m) => (
                <li
                  key={m.id}
                  className={cn(
                    "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md px-2 py-2",
                    cur?.by.id === m.id && "bg-sun text-ink",
                  )}
                >
                  <span
                    aria-label="Online"
                    className="size-2.5 rounded-full bg-emerald-500"
                  />
                  <span className="min-w-0 flex-1 truncate font-bold">
                    {m.name}
                  </span>
                  <span className="text-sm">
                    {[
                      m.id === room.hostId && "Host",
                      cur?.by.id === m.id && "Singing",
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                  {host && m.id !== room.hostId && (
                    <div className="flex w-full flex-wrap gap-2">
                      {PERMS.map(([perm, label]) => {
                        const on = allowed(m.id, perm);
                        return (
                          <button
                            key={perm}
                            aria-pressed={on}
                            onClick={() =>
                              queueAction("grant", {
                                member: m.id,
                                perm,
                                value: !on,
                              })
                            }
                            className={cn(
                              "min-h-11 rounded-md border-2 px-3 text-sm font-bold",
                              on
                                ? "border-sun bg-sun text-ink"
                                : "border-current/30",
                            )}
                          >
                            {on ? "✓ " : ""}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {room.members.length < 2 && (
              <p className="py-2 text-paper/65">
                Waiting for members. Send them code {code}.
              </p>
            )}
          </section>
        </aside>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-3 border-t border-paper/15 bg-ink pb-[env(safe-area-inset-bottom)] lg:hidden">
        {(
          [
            ["songs", "Songs", Search],
            ["queue", `Queue (${room.queue.length})`, ListMusic],
            ["people", "People", Users],
          ] as const
        ).map(([t, label, Icon]) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "grid min-h-16 place-items-center content-center text-sm font-bold",
              tab === t ? "text-sun" : "text-paper/60",
            )}
          >
            <Icon size={22} />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
