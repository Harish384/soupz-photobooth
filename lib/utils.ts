import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

// cn() = "class names". It joins Tailwind classes and removes ones that clash,
// e.g. cn("px-2", isBig && "px-6") → "px-6". Every shadcn/ui component uses it.
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
