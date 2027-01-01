import { useState } from "react";
import { Button } from "@/components/ui/button";
import RoomModal, { type Enter } from "@/components/RoomModal";

const steps = [
  ["Make a room", "Pick a nickname and get a 6-digit code."],
  ["Send the code", "Friends join from their own phone or laptop."],
  ["Reserve a song", "Search it, add it to the queue, wait for your turn."],
];

export default function Landing({
  onEnter,
  invite,
}: {
  onEnter: Enter;
  invite?: string;
}) {
  const [mode, setMode] = useState<"create" | "join" | null>(
    invite ? "join" : null,
  );
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 py-5">
      <p className="font-display text-3xl font-extrabold">
        Kara<span className="ml-0.5 rounded bg-sun px-1 text-ink">OYeah!</span>
      </p>
      <div className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[1.2fr_1fr]">
        <section>
          <h1 className="font-display text-6xl leading-[.9] font-extrabold text-balance sm:text-8xl">
            Your friends. Your songs. One room.
          </h1>
          <p className="mt-5 mb-7 text-xl text-paper/75">
            Sing together, wherever you are.
          </p>
          <div className="grid gap-3 sm:flex">
            <Button
              className="min-h-14 px-8 text-lg"
              onClick={() => setMode("create")}
            >
              Create a Room
            </Button>
            <Button
              variant="secondary"
              className="min-h-14 px-8 text-lg"
              onClick={() => setMode("join")}
            >
              Join a Room
            </Button>
          </div>
        </section>
        <ol className="rounded-lg bg-paper p-6 text-ink lg:rotate-1">
          {steps.map(([title, text], i) => (
            <li
              key={title}
              className="flex gap-4 border-b border-dashed border-ink/30 py-4 last:border-0"
            >
              <span className="font-display text-4xl font-extrabold text-chili">
                {i + 1}
              </span>
              <div>
                <h2 className="font-display text-2xl font-bold">{title}</h2>
                <p>{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <footer className="border-t border-paper/15 pt-4 text-center text-sm text-paper/65">
        Created by{" "}
        <span className="font-bold text-sun">Ernest Cabarrubias</span>
      </footer>
      {mode && (
        <RoomModal
          initialCode={invite}
          mode={mode}
          onClose={() => setMode(null)}
          onEnter={onEnter}
        />
      )}
    </main>
  );
}
