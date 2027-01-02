import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Switch } from "./ui/switch";
import { db, type Entry } from "@/lib/room";

// Autocorrelation pitch detection. Returns a MIDI note number, or null for silence/noise.
function note(buf: Float32Array, rate: number) {
  const size = 1024;
  let energy = 0;
  for (let i = 0; i < size; i++) energy += buf[i] ** 2;
  if (Math.sqrt(energy / size) < 0.02) return null;
  let prev = 1,
    dipped = false,
    best = 0,
    bestLag = 0;
  for (let lag = 20; lag < 700 && lag < size; lag++) {
    let sum = 0,
      a = 0,
      b = 0;
    for (let i = 0; i < size; i++) {
      sum += buf[i] * buf[i + lag];
      a += buf[i] ** 2;
      b += buf[i + lag] ** 2;
    }
    const c = sum / Math.sqrt(a * b || 1);
    if (c < prev && c < 0.5) dipped = true;
    if (dipped && c > best) {
      best = c;
      bestLag = lag;
    }
    if (best > 0.85 && c < best - 0.1) break;
    prev = c;
  }
  return best > 0.8 ? 69 + 12 * Math.log2(rate / bestLag / 440) : null;
}

type Props = {
  code: string;
  current: Entry | null;
  meId: string;
  host: boolean;
  enabled: boolean;
  playing: boolean;
};
type Result = { name: string; title: string; score: number };

export default function Scoring({
  code,
  current,
  meId,
  host,
  enabled,
  playing,
}: Props) {
  const [mic, setMic] = useState<MediaStream | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const channel = useRef<any>(null),
    live = useRef(playing);
  live.current = playing;
  const mine = enabled && current?.by.id === meId;

  useEffect(() => {
    const ch = db.channel(`score:${code}`, {
      config: { broadcast: { self: true } },
    });
    ch.on("broadcast", { event: "score" }, ({ payload }) =>
      setResult(payload as Result),
    ).subscribe();
    channel.current = ch;
    return () => {
      db.removeChannel(ch);
    };
  }, [code]);
  useEffect(() => () => mic?.getTracks().forEach((t) => t.stop()), [mic]);
  useEffect(() => {
    if (!enabled) setMic(null);
  }, [enabled]);
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => setResult(null), 10_000);
    return () => clearTimeout(t);
  }, [result]);

  // Measure while my song plays; send the score when the song changes.
  useEffect(() => {
    if (!mine || !mic || !current) return;
    const ctx = new AudioContext(),
      analyser = ctx.createAnalyser(),
      buf = new Float32Array(2048);
    analyser.fftSize = 2048;
    ctx.createMediaStreamSource(mic).connect(analyser);
    let total = 0,
      voiced = 0,
      off = 0,
      steady = 0,
      last = -99;
    const timer = setInterval(() => {
      if (!live.current) return;
      analyser.getFloatTimeDomainData(buf);
      total++;
      const n = note(buf, ctx.sampleRate);
      if (n === null) return void (last = -99);
      voiced++;
      off += Math.abs(n - Math.round(n));
      if (Math.abs(n - last) < 0.6) steady++;
      last = n;
    }, 100);
    return () => {
      clearInterval(timer);
      ctx.close();
      if (total < 300) return; // under 30 seconds: no score
      const sung = Math.min(1, voiced / total / 0.5);
      const tune = Math.max(0, Math.min(1, (0.25 - off / (voiced || 1)) / 0.2));
      const score = Math.round(
        100 * sung * (0.4 + 0.35 * (steady / (voiced || 1)) + 0.25 * tune),
      );
      channel.current?.send({
        type: "broadcast",
        event: "score",
        payload: { name: current.by.name, title: current.title, score },
      });
    };
  }, [mine, mic, current?.id]);

  const turnOn = () =>
    navigator.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
      .then(setMic, () =>
        toast.error("Allow microphone access to get a score."),
      );

  return (
    <div className="px-3 lg:px-0">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-1">
        {host && (
          <Switch
            label="Scoring"
            checked={enabled}
            onChange={(on) =>
              db
                .rpc("set_scoring", { p_code: code, p_on: on })
                .then(({ error }) => {
                  if (error) toast.error(error.message);
                })
            }
          />
        )}
        {mine && (
          <Switch
            label="Score my singing (mic)"
            checked={!!mic}
            onChange={(on) => (on ? turnOn() : setMic(null))}
          />
        )}
        {mine && mic && (
          <p className="text-sm text-sun">Use headphones for a fairer score.</p>
        )}
      </div>
      {result && (
        <button
          type="button"
          onClick={() => setResult(null)}
          className="fixed inset-0 z-40 grid place-content-center gap-2 bg-ink/95 p-6 text-center"
        >
          <span className="text-xl font-bold">
            {result.name}, {result.title}
          </span>
          <span className="font-display text-9xl font-extrabold text-sun">
            {result.score}
          </span>
          <span>Fun score. Tap to close.</span>
        </button>
      )}
    </div>
  );
}
