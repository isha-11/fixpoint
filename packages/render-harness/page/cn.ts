// shadcn/ui's `cn` helper (`@/lib/utils`), provided by the render harness.
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
