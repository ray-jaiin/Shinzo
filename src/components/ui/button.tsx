import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Button({ className, type = "button", ...props }: ComponentProps<"button">) {
  return <button type={type} className={cn(
    "action inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-bold",
    className
  )} {...props} />;
}
