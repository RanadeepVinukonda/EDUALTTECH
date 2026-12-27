"use client";

import { useState } from "react";
import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api";
import type { OrganizationRow } from "@/lib/app-types";
import { formatDate } from "@/lib/format";
import { notifySuccess, notifyError } from "@/lib/notify";
import Button from "@/components/ui/Button";
import { DeleteButton } from "@/components/ui/IconActionButton";
import Input from "@/components/ui/Input";
import Search from "@mui/icons-material/Search";
import Business from "@mui/icons-material/Business";
import LinkIcon from "@mui/icons-material/Link";
import Checkbox from "@/components/ui/Checkbox";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import PartnerMarqueeTrack from "@/components/landing/PartnerMarqueeTrack";
import { AdminHeader, ConfirmDialog, Panel, Skeleton, StatusPill, useAsync } from "./admin-ui";
import { CmsDialog, Field, MediaPicker, MediaReference, MediaUploadButton, cmsError } from "./cms-ui";

export default function CmsOrganizations() {
  const items = useAsync(() => apiGet<{ items: OrganizationRow[] }>("/cms/admin/organizations"), []);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<OrganizationRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<OrganizationRow | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const query = q.trim().toLowerCase();
  const list = (items.data?.items ?? []).filter(
    (o) => !query || o.name.toLowerCase().includes(query),
  );
  const marqueePreviewLogos = (items.data?.items ?? [])
    .filter((o) => o.isPublished && Boolean(o.logoUrl))
    .map((o) => ({ src: o.logoUrl as string, name: o.name }));

  async function confirmDelete() {
    if (!deleting) return;
    const target = deleting;
    const prev = items.data;
    setDeleting(null);
    items.mutate((cur) => (cur ? { items: cur.items.filter((o) => o.id !== target.id) } : cur));
    setDeleteBusy(true);
    try {
      await apiDelete(`/cms/admin/organizations/${target.id}`);
      notifySuccess("School removed");
      items.reload();
    } catch (e) {
      if (prev) items.mutate(prev);
      notifyError(cmsError(e, "Could not delete the school"));
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Partner Schools"
        description="Published school logos appear live on the Home page scrolling marquee and Partner Schools directory."
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            New school
          </Button>
        }
      />

      {/* Live Home Page Marquee Preview */}
      <Panel
        title="Home Page Logo Strip Preview"
        description="Exact preview of how published school logos appear scrolling on the public Home page."
      >
        {marqueePreviewLogos.length > 0 ? (
          <div className="rounded-xl border border-rule bg-paper px-4 py-3">
            <PartnerMarqueeTrack partners={marqueePreviewLogos} />
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            No published school logos uploaded yet. Add school logos below to preview the live marquee.
          </p>
        )}
      </Panel>

      <Panel
        title="Schools"
        description="Search partner schools by name. All partner organizations are schools."
        actions={
          <div className="w-56">
            <Input
              type="search"
              value={q}
              icon={<Search fontSize="small" />}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search schools…"
              aria-label="Search partner schools"
            />
          </div>
        }
      >
        {items.error ? (
          <ErrorState message={items.error} onRetry={items.reload} />
        ) : items.loading && !items.data ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-xl" />
            ))}
          </div>
        ) : list.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr>
                  <th scope="col" className="px-2 py-2 font-semibold">School</th>
                  <th scope="col" className="px-2 py-2 font-semibold">Website</th>
                  <th scope="col" className="px-2 py-2 font-semibold">Status</th>
                  <th scope="col" className="px-2 py-2 font-semibold">Updated</th>
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((o) => (
                  <tr key={o.id} className="align-top">
                    <td className="px-2 py-3">
                      <div className="flex items-center gap-2">
                        {o.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={o.logoUrl} alt="" width={32} height={32} loading="lazy" className="h-8 w-8 rounded object-contain" />
                        ) : (
                          <span aria-hidden className="grid h-8 w-8 place-items-center rounded bg-slate-100 text-xs font-semibold text-slate-500">
                            {o.name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                        <span className="font-semibold text-ink-900">{o.name}</span>
                      </div>
                    </td>
                    <td className="px-2 py-3 text-slate-600">
                      {o.websiteUrl ? (
                        <a href={o.websiteUrl} target="_blank" rel="noopener noreferrer" className="break-all text-brand-700 hover:underline">
                          {host(o.websiteUrl)}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-2 py-3">
                      <StatusPill tone={o.isPublished ? "success" : "warn"}>{o.isPublished ? "published" : "draft"}</StatusPill>
                    </td>
                    <td className="px-2 py-3 text-slate-600">{formatDate(o.updatedAt)}</td>
                    <td className="px-2 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setEditing(o)}>Edit</Button>
                        <DeleteButton onClick={() => setDeleting(o)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title={query ? "No schools match" : "No partner schools yet"}
            description="Add partner schools to list them on the Home page logo strip and Partner Schools directory."
            action={<Button size="sm" onClick={() => setCreating(true)}>New school</Button>}
          />
        )}
      </Panel>

      <p className="text-sm text-slate-500">
        Schools are sorted by name server-side. Deleting a school detaches any linked work items.
      </p>

      {(creating || editing) && (
        <OrgEditor
          item={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            items.reload();
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Delete partner school"
        confirmLabel="Delete"
        tone="danger"
        busy={deleteBusy}
        onClose={() => !deleteBusy && setDeleting(null)}
        onConfirm={confirmDelete}
      >
        <p>
          Delete <strong>{deleting?.name}</strong>? This cannot be undone.
        </p>
      </ConfirmDialog>
    </div>
  );
}

function OrgEditor({ item, onClose, onSaved }: { item: OrganizationRow | null; onClose: () => void; onSaved: () => void }) {
  const isEdit = item !== null;
  const [name, setName] = useState(item?.name ?? "");
  const [logoUrl, setLogoUrl] = useState(item?.logoUrl ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(item?.websiteUrl ?? "");
  const [isPublished, setIsPublished] = useState(item?.isPublished ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);

  const nameInvalid = name.trim().length < 2 || name.trim().length > 160;
  const logoInvalid = logoUrl.trim().length > 0 && !isUrl(logoUrl.trim());
  const siteInvalid = websiteUrl.trim().length > 0 && !isUrl(websiteUrl.trim());
  const formValid = !nameInvalid && !logoInvalid && !siteInvalid;

  const dirty =
    name !== (item?.name ?? "") ||
    logoUrl !== (item?.logoUrl ?? "") ||
    websiteUrl !== (item?.websiteUrl ?? "") ||
    isPublished !== (item?.isPublished ?? true);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || !formValid) return;
    setSaving(true);
    setError(null);
    const payload = {
      name: name.trim(),
      type: "SCHOOL" as const,
      summary: null,
      description: null,
      logoUrl: logoUrl.trim() || null,
      websiteUrl: websiteUrl.trim() || null,
      contactEmail: null,
      isPublished,
    };
    try {
      if (isEdit) await apiPatch(`/cms/admin/organizations/${item!.id}`, payload);
      else await apiPost("/cms/admin/organizations", payload);
      notifySuccess(isEdit ? "School saved" : "School created");
      onSaved();
    } catch (err) {
      setError(cmsError(err, "Could not save the school."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <CmsDialog
      open
      title={isEdit ? "Edit partner school" : "New partner school"}
      description={isEdit ? `Slug: ${item!.slug}` : "A URL slug is generated from the school name on save."}
      busy={saving}
      onClose={onClose}
      footer={
        <>
          <Button size="sm" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
          <Button size="sm" type="submit" form="org-form" loading={saving} disabled={!formValid || (isEdit && !dirty)}>
            {isEdit ? "Save changes" : "Create"}
          </Button>
        </>
      }
    >
      <form id="org-form" onSubmit={submit} noValidate className="space-y-4">
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <Field label="School name" htmlFor="o-name" required>
          <Input id="o-name" value={name} icon={<Business fontSize="small" />} onChange={(e) => setName(e.target.value)} maxLength={160} error={name.length > 0 && nameInvalid} />
        </Field>
        <Field label="Logo" hint="Pick from the Media Library or upload a crisp transparent PNG/SVG logo.">
          <MediaReference url={logoUrl} alt={name} onPick={() => setPicker(true)} onClear={() => setLogoUrl("")} />
          <div className="mt-2">
            <MediaUploadButton kind="logo" label="Upload / replace logo" onUploaded={(asset) => setLogoUrl(asset.url)} />
          </div>
          {logoUrl && (
            <div className="mt-3 rounded-xl border border-rule bg-paper p-3">
              <p className="mb-2 text-xs font-semibold text-ink-2">
                Home marquee strip appearance preview:
              </p>
              <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-rule bg-[#ffffff] px-6">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoUrl}
                  alt={name || "Partner preview"}
                  className="h-16 w-auto max-w-[200px] object-contain"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                If edges look blurry here, upload a higher-resolution PNG/WebP above before saving.
              </p>
            </div>
          )}
        </Field>
        <Field label="Website URL (optional)" htmlFor="o-site" hint="Optional — shown on the Partner Schools page.">
          <Input id="o-site" type="url" value={websiteUrl} icon={<LinkIcon fontSize="small" />} onChange={(e) => setWebsiteUrl(e.target.value)} error={websiteUrl.length > 0 && siteInvalid} placeholder="https://…" />
        </Field>
        <label className="flex items-center gap-2 text-sm font-semibold text-ink-700">
          <Checkbox checked={isPublished} onChange={setIsPublished} />
          Published (visible on the public site)
        </label>
      </form>

      <MediaPicker
        open={picker}
        selected={[]}
        onClose={() => setPicker(false)}
        onConfirm={(assets) => {
          if (assets[0]) setLogoUrl(assets[0].url);
          setPicker(false);
        }}
      />
    </CmsDialog>
  );
}

function host(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function isUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}
