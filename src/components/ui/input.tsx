import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
export const Input = ({ className, ...p }: ComponentProps<"input">) => (
  <input className={cn("h-12 w-full min-w-0 rounded-md border-2 border-ink/25 bg-white px-3 text-base text-ink focus:border-ink", className)} {...p} />
);
