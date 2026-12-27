"use client";

import { useRef, useState } from "react";
import { apiPost } from "@/lib/api";
import { useAuth } from "./AuthProvider";
import { notifyError, notifySuccess } from "@/lib/notify";
import { initials } from "@/lib/name";
import Button from "@/components/ui/Button";

const MAX_BYTES = 2 * 1024 * 1024;

export default function AvatarUploader({ avatarUrl, firstName, lastName }: { avatarUrl: string | null; firstName: string; lastName: string }) {
  const { user, updateUser, refresh } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notifyError("Choose an image file (PNG or JPG).");
      return;
    }
    if (file.size > MAX_BYTES) {
      notifyError("Image is too large - keep it under 2 MB.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read that file."));
        reader.readAsDataURL(file);
      });
      const data = dataUrl.slice(dataUrl.indexOf(",") + 1);
      const res = await apiPost<{ avatarUrl: string }>("/auth/avatar", { name: file.name, type: file.type, data });
      if (user) {
        updateUser({ ...user, avatarUrl: res.avatarUrl });
      }
      setPreviewUrl(null);
      notifySuccess("Profile photo updated.");
      void refresh();
    } catch (err) {
      setPreviewUrl(null);
      notifyError(err instanceof Error ? err.message : "Could not upload the photo.");
    } finally {
      URL.revokeObjectURL(objectUrl);
      setBusy(false);
    }
  }

  const displayUrl = previewUrl ?? avatarUrl;

  return (
    <div className="flex items-center gap-4">
      {displayUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={displayUrl} alt="" className="h-20 w-20 rounded-full object-cover" />
      ) : (
        <span className="grid h-20 w-20 place-items-center rounded-full bg-brand-50 font-display text-xl font-semibold text-brand-700">
          {initials(firstName, lastName)}
        </span>
      )}
      <div>
        <label className="sr-only" htmlFor="avatar-file">
          Profile photo (PNG or JPG, up to 2 MB)
        </label>
        <input ref={inputRef} id="avatar-file" type="file" accept="image/*" className="sr-only" onChange={onPick} />
        <Button type="button" variant="secondary" size="sm" loading={busy} onClick={() => inputRef.current?.click()}>
          {avatarUrl ? "Change photo" : "Upload photo"}
        </Button>
        <p className="mt-2 text-xs text-slate-500">PNG or JPG, up to 2 MB.</p>
      </div>
    </div>
  );
}
