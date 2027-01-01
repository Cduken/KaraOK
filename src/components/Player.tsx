import { useEffect, useRef, useState } from "react";
import { db } from "@/lib/room";
let api: Promise<any> | undefined;
const loadApi = () =>
  (api ??= new Promise((resolve) => {
    const w = window as any;
    w.onYouTubeIframeAPIReady = () => resolve(w.YT);
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.append(s);
  }));

type Props = {
  videoId: string;
  syncId: string;
  code: string;
  host: boolean;
  playing: boolean;
  canControl: boolean;
  onEnded: () => void;
};

export default function Player({
  videoId,
  syncId,
  code,
  host,
  playing,
  canControl,
  onEnded,
}: Props) {
  const box = useRef<HTMLDivElement>(null),
    player = useRef<any>(null),
    ended = useRef(onEnded);
  const want = useRef(playing),
    channel = useRef<any>(null);
  const allowed = useRef(canControl);
  allowed.current = canControl;
  const [ready, setReady] = useState(false);
  ended.current = onEnded;

  const apply = (play: boolean) => {
    want.current = play;
    if (play) player.current?.playVideo();
    else player.current?.pauseVideo();
  };

  // Play or pause pressed inside this device's YouTube player: tell everyone.
  const changed = (play: boolean) => {
    if (!allowed.current || play === want.current || document.hidden) return;
    want.current = play;
    channel.current?.send({
      type: "broadcast",
      event: "state",
      payload: { play },
    });
    db.rpc("set_playing", { p_code: code, p_playing: play }).then(
      ({ error }) => error && console.error(error),
    );
  };

  useEffect(() => {
    let dead = false;
    loadApi().then((YT) => {
      if (dead || !box.current) return;
      const el = box.current.appendChild(document.createElement("div"));
      player.current = new YT.Player(el, {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: { playsinline: 1 },
        events: {
          onReady: () => setReady(true),
          onStateChange: (e: any) => {
            if (e.data === 0) ended.current();
            if (e.data === 1 || e.data === 2) changed(e.data === 1);
          },
        },
      });
    });
    return () => {
      dead = true;
      player.current?.destroy();
      player.current = null;
    };
  }, [videoId]);

  useEffect(() => {
    if (ready) apply(playing);
  }, [ready, playing]);

  useEffect(() => {
    if (!ready) return;
    const ch = db.channel(`sync:${syncId}`);
    const send = (event: string, payload: object) =>
      ch.send({ type: "broadcast", event, payload });
    const me = Math.random().toString(36).slice(2);
    // offset = host clock minus this clock. lead = extra seconds to cover seek buffering.
    let offset = 0,
      best = Infinity,
      lead = 0,
      lastSeek = 0,
      measure = false,
      timer: number | undefined;
    ch.on("broadcast", { event: "state" }, ({ payload }) =>
      apply(payload.play),
    );
    if (host) {
      ch.on("broadcast", { event: "ping" }, ({ payload }) =>
        send("pong", { ...payload, host: Date.now() }),
      );
    } else {
      ch.on("broadcast", { event: "pong" }, ({ payload }) => {
        const now = Date.now(),
          trip = now - payload.sent;
        if (payload.from === me && trip < best) {
          best = trip;
          offset = payload.host - (payload.sent + now) / 2;
        }
      });
      ch.on("broadcast", { event: "time" }, ({ payload }) => {
        const p = player.current;
        if (!p || best === Infinity) return;
        const state = p.getPlayerState();
        if (payload.playing !== want.current) return;
        const target =
          payload.time +
          (payload.playing ? (Date.now() + offset - payload.at) / 1000 : 0);
        const drift = target - p.getCurrentTime();
        if (payload.playing && state === 1) {
          if (Date.now() - lastSeek < 2500) return;
          if (measure) {
            lead = Math.max(-1, Math.min(1.5, lead + drift));
            measure = false;
          }
          if (Math.abs(drift) > 0.3) {
            p.seekTo(target + lead, true);
            lastSeek = Date.now();
            measure = true;
          }
        } else if (!payload.playing && state === 2 && Math.abs(drift) > 0.3)
          p.seekTo(target, true);
      });
    }
    ch.subscribe((status) => {
      if (status !== "SUBSCRIBED") return;
      channel.current = ch;
      clearInterval(timer);
      timer = window.setInterval(() => {
        const p = player.current;
        if (!host) return void send("ping", { from: me, sent: Date.now() });
        const state = p?.getPlayerState();
        if (state === 1 || state === 2)
          send("time", {
            time: p.getCurrentTime(),
            at: Date.now(),
            playing: state === 1,
          });
      }, 1000);
    });
    return () => {
      clearInterval(timer);
      channel.current = null;
      db.removeChannel(ch);
    };
  }, [ready, host, syncId]);

  return (
    <div ref={box} className="aspect-video w-full overflow-hidden bg-black" />
  );
}
