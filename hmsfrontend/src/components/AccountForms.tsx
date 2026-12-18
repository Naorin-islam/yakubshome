"use client";

import { useRef, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import Avatar from "@/components/Avatar";
import { ErrorAlert, SubmitButton, SuccessAlert, inputClass, labelClass, secondaryButton } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { errorMessage } from "@/lib/api";
import { preparePhoto } from "@/lib/photo";
import { profileService, settingsService } from "@/services";

function PictureField() {
  const { user, updateUser } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function run(action: () => ReturnType<typeof profileService.removePicture>) {
    setError("");
    setSaving(true);
    try {
      updateUser(await action());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="flex items-center gap-4">
        <Avatar name={user?.name ?? ""} picture={user?.avatar} className="h-20 w-20 text-2xl" />
        <input
          ref={input}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="Choose a profile picture"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void run(async () => profileService.uploadPicture(await preparePhoto(file, { maxSide: 400, square: true })));
          }}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={saving} onClick={() => input.current?.click()} className={`${secondaryButton} inline-flex items-center gap-2`}>
            <Camera size={16} /> {saving ? "Saving..." : user?.avatar ? "Change picture" : "Upload picture"}
          </button>
          {user?.avatar && (
            <button type="button" disabled={saving} onClick={() => run(profileService.removePicture)} className={`${secondaryButton} inline-flex items-center gap-2`}>
              <Trash2 size={16} /> Remove
            </button>
          )}
        </div>
      </div>
      <ErrorAlert message={error} />
    </div>
  );
}

export function ProfileForm() {
  const { user, updateUser } = useAuth();
  // The owner and admin may change what they log in with.
  const canEditLogin = user?.role !== "TENANT";
  const [form, setForm] = useState({
    name: user?.name ?? "",
    username: user?.username ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    address: user?.address ?? "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      setSaving(true);
      const contact = { name: form.name, phone: form.phone, address: form.address };
      updateUser(await profileService.update(canEditLogin ? form : contact));
      setSuccess("Profile updated.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="dashboard-card space-y-4 p-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Profile</h2>
        <p className="mt-1 text-sm text-gray-500">
          {canEditLogin ? "You log in with this username or email." : "Your contact information."}
        </p>
      </div>
      <PictureField />
      <label className={labelClass}>
        Full Name
        <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
      </label>
      {canEditLogin && (
        <label className={labelClass}>
          Username
          <input required minLength={3} autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className={inputClass} />
        </label>
      )}
      <label className={labelClass}>
        Email
        <input required type="email" value={form.email} disabled={!canEditLogin} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} />
      </label>
      <label className={labelClass}>
        Phone
        <input required={!canEditLogin} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} placeholder="01XXXXXXXXX" />
      </label>
      <label className={labelClass}>
        Address
        <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} placeholder="Permanent address" />
      </label>
      <ErrorAlert message={error} />
      <SuccessAlert message={success} />
      <SubmitButton loading={saving}>Save Profile</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (form.newPassword !== form.confirm) {
      setError("New passwords do not match");
      return;
    }
    try {
      setSaving(true);
      await settingsService.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
      setSuccess("Password changed.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="dashboard-card space-y-4 p-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Change Password</h2>
        <p className="mt-1 text-sm text-gray-500">Use at least 8 characters.</p>
      </div>
      <label className={labelClass}>
        Current Password
        <input type="password" required autoComplete="current-password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} className={inputClass} />
      </label>
      <label className={labelClass}>
        New Password
        <input type="password" required minLength={8} autoComplete="new-password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} className={inputClass} />
      </label>
      <label className={labelClass}>
        Confirm New Password
        <input type="password" required minLength={8} autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} className={inputClass} />
      </label>
      <ErrorAlert message={error} />
      <SuccessAlert message={success} />
      <SubmitButton loading={saving}>Change Password</SubmitButton>
    </form>
  );
}
