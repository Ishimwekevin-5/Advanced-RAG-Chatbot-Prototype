import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTokens(count: number): string {
  if (count < 1000) return count.toString();
  return (count / 1000).toFixed(1) + "k";
}
