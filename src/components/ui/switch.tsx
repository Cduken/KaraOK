import { cn } from "@/lib/utils";

export function Switch({ label, checked, onChange, className }: { label: string; checked: boolean; onChange: (on: boolean) => void; className?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
      className={cn("flex min-h-11 items-center justify-between gap-3 text-sm font-bold", className)}>
      <span>{label}</span>
      <span aria-hidden className={cn("flex h-6 w-11 shrink-0 items-center rounded-full border-2 p-0.5 transition-colors", checked ? "border-emerald-500 bg-emerald-500" : "border-current/40")}>
        <span className={cn("size-4 rounded-full transition-transform", checked ? "translate-x-5 bg-white" : "bg-current/60")} />
      </span>
    </button>
  );
}