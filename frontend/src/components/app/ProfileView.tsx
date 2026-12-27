"use client";

import { useEffect, useState } from "react";
import PersonOutlined from "@mui/icons-material/PersonOutlined";
import CalendarMonth from "@mui/icons-material/CalendarMonth";
import MailOutlined from "@mui/icons-material/MailOutlined";
import { apiPatch, ApiError } from "@/lib/api";
import { useAuth } from "./AuthProvider";
import AvatarUploader from "./AvatarUploader";
import ResumeUploader from "./ResumeUploader";
import LearningProfileCard from "./LearningProfileCard";
import { notifyError, notifySuccess } from "@/lib/notify";
import { useUsernameAvailability } from "@/lib/username-bloom";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Spinner from "@/components/ui/Spinner";
import type { Me } from "@/lib/app-types";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="border-y border-rule bg-paper-2/60 px-4 py-3">
      <p className="text-xs font-medium text-muted">{label}</p>
      <div className="mt-1 text-[15px] font-medium text-ink">{value}</div>
    </div>
  );
}

export default function ProfileView({ embedded = false }: { embedded?: boolean } = {}) {
  const { user, loading, updateUser, refresh } = useAuth();
  const [editing, setEditing] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [mobile, setMobile] = useState("");
  const [bio, setBio] = useState("");
  const [experience, setExperience] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [saving, setSaving] = useState(false);
  const { check: usernameCheck, markTaken } = useUsernameAvailability(username, user?.username);

  useEffect(() => {
    if (!user) return;
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setUsername(user.username ?? "");
    setMobile(user.mobile ?? "");
    setBio(user.bio ?? "");
    setExperience(user.experience ?? "");
    setDateOfBirth(user.dateOfBirth ? user.dateOfBirth.slice(0, 10) : "");
  }, [user]);

  if (loading || !user) return <Spinner label="Loading your profile…" />;

  async function save() {
    if (!firstName.trim() || !lastName.trim()) {
      notifyError("First and last name are required.");
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_.]{3,30}$/.test(cleanUsername)) {
      notifyError("Username must be 3–30 characters (letters, numbers, _ and . only).");
      return;
    }
    if (usernameCheck.status === "taken") {
      notifyError("That username is already taken. Try another.");
      return;
    }
    setSaving(true);
    try {
      const res = await apiPatch<{ user: Me }>("/auth/me", {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        username: cleanUsername,
        mobile: mobile.trim() ? mobile.trim() : null,
        bio: bio.trim() ? bio.trim() : null,
        experience: experience.trim() ? experience.trim() : null,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth).toISOString() : null,
      });
      updateUser(res.user);
      notifySuccess("Profile updated.");
      setEditing(false);
      void refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === "USERNAME_TAKEN") {
        markTaken("That username is already taken. Try another.");
        notifyError("That username is already taken. Try another.");
      } else {
        notifyError(err instanceof Error ? err.message : "Could not save your profile.");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={embedded ? "space-y-8" : "mx-auto max-w-5xl space-y-8"}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {embedded ? (
            <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">Profile &amp; Resume</h2>
          ) : (
            <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Profile</h1>
          )}
          <p className="mt-1 text-[15px] text-muted">Update your personal details, bio, and resume across EduAltTech.</p>
        </div>
        {!editing && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit profile
          </Button>
        )}
        {editing && (
          <Button variant="ghost" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        )}
      </header>

      {/* Identity Card */}
      <section className="border-y border-rule bg-paper px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-center gap-6">
          <AvatarUploader avatarUrl={user.avatarUrl} firstName={user.firstName} lastName={user.lastName} />
          <div className="min-w-0">
            <p className="font-display text-2xl font-semibold text-ink">{user.name}</p>
            {user.username && <p className="text-sm font-mono text-brand-700">@{user.username}</p>}
            <p className="text-sm text-muted">{user.email}</p>
            <p className="mt-1 inline-flex items-center text-xs font-medium text-muted">
              {user.role === "ADMIN" ? "Administrator" : "Member"}
            </p>
          </div>
        </div>
      </section>

      {/* Details Card */}
      {editing ? (
        <section className="border-y border-rule bg-paper px-5 py-6 sm:px-8">
          <h2 className="font-display text-lg font-semibold text-ink">Edit details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pf-first" className="mb-1 block text-sm font-semibold text-ink-700">
                First name
              </label>
              <Input id="pf-first" value={firstName} maxLength={80} icon={<PersonOutlined fontSize="small" />} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="pf-last" className="mb-1 block text-sm font-semibold text-ink-700">
                Last name
              </label>
              <Input id="pf-last" value={lastName} maxLength={80} icon={<PersonOutlined fontSize="small" />} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="pf-username" className="mb-1 block text-sm font-semibold text-ink-700">
                Username <span className="text-danger">*</span>
              </label>
              <Input
                id="pf-username"
                required
                value={username}
                maxLength={30}
                error={usernameCheck.status === "taken" || usernameCheck.status === "invalid"}
                placeholder="e.g. rohan_v"
                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ""))}
              />
              {username.trim() && (
                <p
                  className={cn(
                    "mt-1 text-xs font-medium",
                    usernameCheck.status === "taken" || usernameCheck.status === "invalid"
                      ? "text-danger"
                      : usernameCheck.status === "available"
                        ? "text-brand-700"
                        : "text-muted",
                  )}
                >
                  {usernameCheck.message}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="pf-mobile" className="mb-1 block text-sm font-semibold text-ink-700">
                Mobile number (optional)
              </label>
              <Input
                id="pf-mobile"
                value={mobile}
                maxLength={20}
                placeholder="+91 98765 43210"
                onChange={(e) => setMobile(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="pf-dob" className="mb-1 block text-sm font-semibold text-ink-700">
                Date of birth
              </label>
              <Input id="pf-dob" type="date" value={dateOfBirth} icon={<CalendarMonth fontSize="small" />} onChange={(e) => setDateOfBirth(e.target.value)} />
            </div>
            <div>
              <label htmlFor="pf-email" className="mb-1 block text-sm font-semibold text-ink-700">
                Email
              </label>
              <Input id="pf-email" value={user.email} readOnly disabled icon={<MailOutlined fontSize="small" />} />
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="pf-bio" className="mb-1 block text-sm font-semibold text-ink-700">
              About you
            </label>
            <textarea
              id="pf-bio"
              value={bio}
              maxLength={1000}
              rows={3}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-rule bg-paper px-4 py-3 text-[15px] outline-none focus:border-focus focus:ring-2 focus:ring-focus/20"
              placeholder="A short bio (optional)…"
            />
            <p className="mt-1 text-right text-xs text-slate-400">{bio.length}/1000</p>
          </div>

          <div className="mt-4">
            <label htmlFor="pf-experience" className="mb-1 block text-sm font-semibold text-ink-700">
              Experience and background
            </label>
            <textarea
              id="pf-experience"
              value={experience}
              maxLength={3000}
              rows={4}
              onChange={(e) => setExperience(e.target.value)}
              className="w-full rounded-lg border border-rule bg-paper px-4 py-3 text-[15px] outline-none focus:border-focus focus:ring-2 focus:ring-focus/20"
              placeholder="Your work, engineering, creative arts, or teaching experience…"
            />
            <p className="mt-1 text-right text-xs text-slate-400">{experience.length}/3000</p>
          </div>

          <div className="mt-5 flex gap-3">
            <Button onClick={() => void save()} loading={saving}>
              Save changes
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </section>
      ) : (
        <section className="border-y border-rule bg-paper px-5 py-6 sm:px-8">
          <h2 className="font-display text-lg font-semibold text-ink">Your details</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Username" value={user.username ? `@${user.username}` : "Not set"} />
            <Field label="Email" value={user.email} />
            <Field
              label="Mobile"
              value={user.mobile ? user.mobile.replace(/(\d{2})\d+(\d{2})$/, "$1••••$2") : "Not added"}
            />
            <Field label="Date of birth" value={user.dateOfBirth ? formatDate(user.dateOfBirth, { dateStyle: "medium" }) : "Not set"} />
            <Field label="Joined" value={formatDate(user.createdAt, { dateStyle: "medium" })} />
            <Field
              label="Email status"
              value={
                <span className={cn("inline-flex text-xs font-medium", user.emailVerifiedAt ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
                  {user.emailVerifiedAt ? "Verified" : "Not verified"}
                </span>
              }
            />
          </div>

          {user.bio && (
            <div className="mt-5">
              <p className="text-xs font-medium text-muted">About you</p>
              <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-700">{user.bio}</p>
            </div>
          )}

          {user.experience && (
            <div className="mt-5">
              <p className="text-xs font-medium text-muted">Experience and background</p>
              <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-700">{user.experience}</p>
            </div>
          )}

          {/* Profile Resume */}
          <div className="mt-6 border-t border-rule pt-6">
            <h3 className="text-sm font-semibold text-ink mb-2">Resume / Curriculum Vitae (Required for Mentor Applications)</h3>
            <p className="text-xs text-muted mb-3">
              Upload and keep your resume updated here — Admin reviews your resume when you apply to mentor any course.
            </p>
            <ResumeUploader resumeName={user.resumeName} resumeUpdatedAt={user.resumeUpdatedAt} />
          </div>
        </section>
      )}

      <LearningProfileCard />
    </div>
  );
}