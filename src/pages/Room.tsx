import { useEffect, useState } from "react";
import {
  Copy,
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
  const [room, setRoom] = useState<R | null>(null);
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

  const reserve = (s: Song) =>
    act(code, "reserve", s).then((r) => {
      setRoom(r);
      toast.success(`Reserved ${s.title}`);
    }, fail);
  const search = () => {
    if (!q.trim() || searching) return;
    setSearching(true);
    searchSongs(q)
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
      <header className="flex items-center gap-2 px-3 py-3 lg:px-0">
        <p className="font-display text-2xl font-extrabold">
          Kara<span className="ml-0.5 rounded bg-sun px-1 text-ink">OK</span>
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
          <section className="z-10 bg-ink [@media(min-height:600px)]:max-lg:sticky [@media(min-height:600px)]:max-lg:top-0">
            {cur ? (
              <Player
                key={cur.id}
                code={code}
                syncId={cur.id}
                host={host}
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
                disabled={!cur}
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
              {host && (
                <Button
                  variant="secondary"
                  disabled={!cur}
                  aria-label="Next song"
                  onClick={() => send("next")}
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
            <ul className="mt-2 xl:grid xl:grid-cols-2 xl:gap-x-6">
              {searching && (
                <li role="status" className="py-4">
                  Searching…
                </li>
              )}
              {(results ?? recs).map((s) => (
                <li
                  key={s.code}
                  className="flex items-center gap-3 border-b border-dashed border-ink/25 py-3"
                >
                  <img
                    src={`https://i.ytimg.com/vi/${s.code}/mqdefault.jpg`}
                    alt=""
                    className="h-12 w-20 shrink-0 rounded object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 leading-tight font-bold">
                      {s.title}
                    </p>
                    <p className="truncate text-sm text-ink/65">{s.artist}</p>
                  </div>
                  <Button
                    variant="secondary"
                    className="text-chili"
                    onClick={() => reserve(s)}
                  >
                    Reserve
                  </Button>
                </li>
              ))}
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

        <aside className="px-3 pt-3 lg:sticky lg:top-4 lg:px-0 lg:pt-0">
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
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 leading-tight font-bold">
                      {e.title}
                    </p>
                    <p className="truncate text-sm text-paper/65">{e.artist}</p>
                    <p className="text-sm text-paper/65">
                      Reserved by {e.by.name}
                    </p>
                  </div>
                  {host && (
                    <Button
                      variant="secondary"
                      className="px-3"
                      aria-label={`Remove ${e.title}`}
                      onClick={() => send("remove", { id: e.id })}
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
                    "flex items-center gap-3 rounded-md px-2 py-2",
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
