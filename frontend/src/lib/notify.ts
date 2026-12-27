"use client";

import { toast } from "sonner";

export type Tone = "success" | "error" | "info";
export interface Toast {
  id: string | number;
  message: string;
  tone: Tone;
}

export function notify(message: string, tone: Tone = "info", id?: string | number): string | number {
  const opts = id !== undefined ? { id } : undefined;
  if (tone === "success") return toast.success(message, opts);
  if (tone === "error") return toast.error(message, opts);
  return toast.info(message, opts);
}

export const notifySuccess = (m: string, id?: string | number) => toast.success(m, id !== undefined ? { id } : undefined);
export const notifyError = (m: string, id?: string | number) => toast.error(m, id !== undefined ? { id } : undefined);
export const notifyLoading = (m: string) => toast.loading(m);
export const dismissToast = (id?: string | number) => toast.dismiss(id);
