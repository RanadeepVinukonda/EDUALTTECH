"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "./api";

interface BloomPayload {
  bits: string;
  size: number;
  hashes: number;
  version: number;
}

export type UsernameCheckState =
  | { status: "idle"; message: string }
  | { status: "invalid"; message: string }
  | { status: "checking"; message: string }
  | { status: "available"; message: string; via: "bloom" | "db" | "current" }
  | { status: "taken"; message: string };

const USERNAME_RE = /^[a-zA-Z0-9_.]{3,30}$/;

function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function djb2Mix(input: string): number {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  }
  return (h >>> 0) | 1;
}

function decodeBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

function bloomMightContain(bytes: Uint8Array, username: string, size: number, hashes: number): boolean {
  const norm = username.trim().toLowerCase();
  const h1 = fnv1a(norm);
  const h2 = djb2Mix(norm);
  for (let i = 0; i < hashes; i++) {
    const bit = ((h1 + Math.imul(i, h2)) >>> 0) % size;
    if ((bytes[bit >> 3]! & (1 << (bit & 7))) === 0) {
      return false;
    }
  }
  return true;
}

export function useUsernameAvailability(username: string, currentUsername?: string | null): {
  check: UsernameCheckState;
  markTaken: (message?: string) => void;
} {
  const [bloom, setBloom] = useState<{ bytes: Uint8Array; size: number; hashes: number } | null>(null);
  const [check, setCheck] = useState<UsernameCheckState>({
    status: "idle",
    message: "At least 3 characters · letters, numbers, _ and .",
  });
  const forcedTakenRef = useRef<{ value: string; message: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<BloomPayload>("/auth/username-bloom", { method: "GET", auth: false })
      .then((data) => {
        if (cancelled) return;
        setBloom({
          bytes: decodeBase64(data.bits),
          size: data.size,
          hashes: data.hashes,
        });
      })
      .catch(() => {
        // Fallback smoothly to live DB check on keystroke if bloom preload fails
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed) {
      setCheck({ status: "idle", message: "At least 3 characters · letters, numbers, _ and ." });
      return;
    }
    if (trimmed.length < 3) {
      setCheck({ status: "invalid", message: "Use at least 3 characters." });
      return;
    }
    if (!USERNAME_RE.test(trimmed)) {
      setCheck({ status: "invalid", message: "Letters, numbers, underscores and dots only." });
      return;
    }
    if (currentUsername && trimmed.toLowerCase() === currentUsername.toLowerCase()) {
      setCheck({ status: "available", message: "Current username", via: "current" });
      return;
    }
    if (forcedTakenRef.current && forcedTakenRef.current.value.toLowerCase() === trimmed.toLowerCase()) {
      setCheck({ status: "taken", message: forcedTakenRef.current.message });
      return;
    }
    forcedTakenRef.current = null;

    if (bloom && !bloomMightContain(bloom.bytes, trimmed, bloom.size, bloom.hashes)) {
      setCheck({ status: "available", message: "Available", via: "bloom" });
      return;
    }

    let aborted = false;
    const ctrl = new AbortController();
    setCheck({ status: "checking", message: "Checking availability…" });

    const timer = setTimeout(() => {
      api<{ available: boolean; checkedBy: "bloom" | "db" }>("/auth/username-available", {
        method: "GET",
        query: { username: trimmed },
        signal: ctrl.signal,
      })
        .then((res) => {
          if (aborted) return;
          if (res.available) {
            setCheck({ status: "available", message: "Available", via: res.checkedBy });
          } else {
            setCheck({ status: "taken", message: "Username is already taken. Try another." });
          }
        })
        .catch(() => {
          if (!aborted) {
            setCheck({ status: "idle", message: "At least 3 characters · letters, numbers, _ and ." });
          }
        });
    }, 200);

    return () => {
      aborted = true;
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [username, currentUsername, bloom]);

  const markTaken = (message = "Username is already taken. Try another.") => {
    forcedTakenRef.current = { value: username.trim(), message };
    setCheck({ status: "taken", message });
  };

  return { check, markTaken };
}
