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

export default function Player({
  videoId,
  syncId,
  host,
  playing,
  onEnded,
}: {
  videoId: string;
  syncId: string;
  host: boolean;
  playing: boolean;
  onEnded: () => void;
}) {
  const box = useRef<HTMLDivElement>(null),
    player = useRef<any>(null),
    ended = useRef(onEnded);
  const [ready, setReady] = useState(false);
  ended.current = onEnded;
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
            if (e.data === YT.PlayerState.ENDED) ended.current();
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
    if (ready)
      playing ? player.current?.playVideo() : player.current?.pauseVideo();
  }, [ready, playing]);
  // The host broadcasts its position; everyone else jumps to it when they drift.
  useEffect(() => {
    if (!ready) return;
    const channel = db.channel(`sync:${syncId}`);
    let timer: number | undefined;
    if (!host)
      channel.on("broadcast", { event: "time" }, ({ payload }) => {
        const p = player.current;
        if (playing && p && Math.abs(p.getCurrentTime() - payload.time) > 1.5)
          p.seekTo(payload.time, true);
      });
    channel.subscribe((status) => {
      if (status !== "SUBSCRIBED" || !host) return;
      clearInterval(timer);
      timer = window.setInterval(() => {
        const p = player.current;
        if (p?.getPlayerState() === 1)
          channel.send({
            type: "broadcast",
            event: "time",
            payload: { time: p.getCurrentTime() },
          });
      }, 2000);
    });
    return () => {
      clearInterval(timer);
      db.removeChannel(channel);
    };
  }, [ready, host, playing, syncId]);
  return (
    <div ref={box} className="aspect-video w-full overflow-hidden bg-black" />
  );
}
