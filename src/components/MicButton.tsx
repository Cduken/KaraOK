import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const w = window as any;
const Recognition = w.SpeechRecognition ?? w.webkitSpeechRecognition;

export default function MicButton({ onText }: { onText: (text: string) => void }) {
  const [listening, setListening] = useState(false);
  const rec = useRef<any>(null);
  useEffect(() => () => rec.current?.abort(), []);
  if (!Recognition) return null;

  const toggle = () => {
    if (listening) return rec.current?.stop();
    const r = (rec.current = new Recognition());
    r.lang = "en-PH";
    r.onresult = (e: any) => onText(e.results[0][0].transcript);
    r.onerror = (e: any) => {
      if (e.error !== "aborted") toast.error(e.error === "not-allowed" ? "Allow microphone access to use voice search." : "Didn't catch that. Try again.");
    };
    r.onend = () => setListening(false);
    r.start();
    setListening(true);
  };

  return (
    <button type="button" onClick={toggle} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Search by voice"}
      className={cn("grid size-12 shrink-0 place-items-center rounded-md border-2", listening ? "animate-pulse border-chili bg-chili text-white" : "border-ink/25")}>
      <Mic size={20} />
    </button>
  );
}