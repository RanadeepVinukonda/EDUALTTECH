import { clsx, type ClassValue } from "clsx";

export type { ClassValue };

export function cn(...values: ClassValue[]): string {
  return clsx(values);
}
