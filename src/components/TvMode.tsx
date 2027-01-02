import { useEffect, useState } from "react";
import { Switch } from "./ui/switch";
import { toast } from "sonner";

const isTv = () =>
  /smart-?tv|tizen|web0s|webos.*tv|hbbtv|netcast|bravia|googletv|android ?tv|crkey|\baft[a-z]/i.test(
    navigator.userAgent,
  );

// Move focus to the nearest control in the arrow's direction.
function move(key: string) {
  const items = [
    ...document.querySelectorAll<HTMLElement>(
      "button:not(:disabled), input, a[href]",
    ),
  ].filter(
    (el) => el.offsetParent || getComputedStyle(el).position === "fixed",
  );
  const from = document.activeElement as HTMLElement;
  if (!items.includes(from)) return items[0]?.focus();
  const a = from.getBoundingClientRect();
  const horizontal = key === "ArrowLeft" || key === "ArrowRight",
    sign = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
  let next: HTMLElement | undefined,
    best = Infinity;
  for (const el of items) {
    const b = el.getBoundingClientRect();
    const dx = b.x + b.width / 2 - (a.x + a.width / 2),
      dy = b.y + b.height / 2 - (a.y + a.height / 2);
    const ahead = (horizontal ? dx : dy) * sign,
      side = Math.abs(horizontal ? dy : dx);
    if (el !== from && ahead > 4 && ahead + side * 3 < best) {
      best = ahead + side * 3;
      next = el;
    }
  }
  next?.focus();
  next?.scrollIntoView({ block: "center", behavior: "smooth" });
}

export default function TvMode() {
  const [on, setOn] = useState(() => localStorage.getItem("tv") === "1");
  useEffect(() => {
    localStorage.setItem("tv", on ? "1" : "0");
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || !e.key.startsWith("Arrow")) return;
      if (
        e.target instanceof HTMLInputElement &&
        (e.key === "ArrowLeft" || e.key === "ArrowRight")
      )
        return;
      e.preventDefault();
      move(e.key);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [on]);
  return (
    <>
      {on && (
        <style>{`html{font-size:20px} :focus{outline:5px solid #ffd23f!important;outline-offset:3px}`}</style>
      )}
      <Switch
        label="TV mode"
        checked={on}
        className="fixed bottom-20 left-3 z-30 rounded-md border-2 border-paper/25 bg-ink px-3 text-paper lg:bottom-4"
        onChange={(next) => {
          setOn(next);
          if (next)
            toast.info(
              isTv()
                ? "TV detected. Use your remote's arrows and OK button."
                : "This doesn't look like a TV. Remote mode is on anyway; arrow keys work.",
            );
        }}
      />
    </>
  );
}
