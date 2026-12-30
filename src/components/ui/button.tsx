import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
const styles = cva("inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md px-4 font-bold transition-colors disabled:opacity-40", {
  variants: { variant: { default: "bg-sun text-ink hover:bg-[#ffe07a]", secondary: "border-2 border-current/25 hover:border-current" } },
  defaultVariants: { variant: "default" },
});
export function Button({ className, variant, asChild, ...p }: ComponentProps<"button"> & VariantProps<typeof styles> & { asChild?: boolean }) {
  const C = asChild ? Slot : "button";
  return <C className={cn(styles({ variant }), className)} {...p} />;
}
