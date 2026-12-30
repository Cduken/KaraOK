import { useEffect, useState } from "react";
import { Maximize, Minimize } from "lucide-react";

export default function FullscreenButton() {
  const [full, setFull] = useState(!!document.fullscreenElement);

  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  if (!document.fullscreenEnabled) return null;

  return (
    <button
      aria-label={full ? "Exit fullscreen" : "Enter fullscreen"}
      onClick={() =>
        (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})
      }
      className="fixed right-3 bottom-20 z-30 grid size-11 place-items-center rounded-md border-2 border-paper/25 bg-ink text-paper lg:bottom-4"
    >
      {full ? <Minimize size={18} /> : <Maximize size={18} />}
    </button>
  );
}