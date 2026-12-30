import { useEffect, useRef, useState } from "react";
let api: Promise<any> | undefined;
const loadApi = () => (api ??= new Promise((resolve) => {
  const w = window as any;
  w.onYouTubeIframeAPIReady = () => resolve(w.YT);
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  document.head.append(s);
}));

export default function Player({ videoId, playing, onEnded }: { videoId: string; playing: boolean; onEnded: () => void }) {
  const box = useRef<HTMLDivElement>(null), player = useRef<any>(null), ended = useRef(onEnded);
  const [ready, setReady] = useState(false);
  ended.current = onEnded;
  useEffect(() => {
    let dead = false;
    loadApi().then((YT) => {
      if (dead || !box.current) return;
      const el = box.current.appendChild(document.createElement("div"));
      player.current = new YT.Player(el, {
        videoId, width: "100%", height: "100%", playerVars: { playsinline: 1 },
        events: { onReady: () => setReady(true), onStateChange: (e: any) => { if (e.data === YT.PlayerState.ENDED) ended.current(); } },
      });
    });
    return () => { dead = true; player.current?.destroy(); player.current = null; };
  }, [videoId]);
  useEffect(() => {
    if (ready) playing ? player.current?.playVideo() : player.current?.pauseVideo();
  }, [ready, playing]);
  return <div ref={box} className="aspect-video w-full overflow-hidden bg-black" />;
}
