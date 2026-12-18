"use client";

import { useState } from "react";
import { Ban, CircleCheck, KeyRound, Pencil } from "lucide-react";
import Avatar from "@/components/Avatar";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Badge,
  ErrorAlert,
  Loading,
  Modal,
  PageHeader,
  SubmitButton,
  SuccessAlert,
  inputClass,
  labelClass,
  secondaryButton,
} from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { userService } from "@/services";
import type { User } from "@/types";

function EditUserModal({ target, onClose, onSaved }: { target: User; onClose: () => void; onSaved: (user: User) => void }) {
  const [form, setForm] = useState({
    name: target.name,
    username: target.username ?? "",
    email: target.email,
    phone: target.phone ?? "",
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      onSaved(await userService.update(target.id, form));
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal title={`Edit ${target.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className={labelClass}>
          Name *
          <input required minLength={3} value={form.name} onChange={set("name")} className={inputClass} />
        </label>
        <label className={labelClass}>
          Username
          <input value={form.username} onChange={set("username")} className={inputClass} placeholder="Optional, can be used to log in" />
        </label>
        <label className={labelClass}>
          Email *
          <input required type="email" value={form.email} onChange={set("email")} className={inputClass} />
        </label>
        <label className={labelClass}>
          Phone
          <input value={form.phone} onChange={set("phone")} className={inputClass} placeholder="01XXXXXXXXX" />
        </label>
        <ErrorAlert message={error} />
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <SubmitButton loading={saving}>Save Changes</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

function ResetPasswordModal({ target, onClose, onSaved }: { target: User; onClose: () => void; onSaved: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await userService.resetPassword(target.id, password);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal title="Set New Password" description={`For ${target.name}`} onClose={onClose} size="sm">
      <form onSubmit={submit} className="space-y-4">
        <label className={labelClass}>
          New Password
          <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} placeholder="At least 8 characters" />
        </label>
        <ErrorAlert message={error} />
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <SubmitButton loading={saving}>Set Password</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

function UsersContent() {
  const { user, updateUser } = useAuth();
  const { data, loading, error, reload } = useApi(userService.list);
  const [editing, setEditing] = useState<User | null>(null);
  const [resetting, setResetting] = useState<User | null>(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");

  async function toggleBlocked(target: User) {
    if (
      !target.blocked &&
      !window.confirm(`Block ${target.name}? They will be logged out and cannot log in until you unblock them.`)
    ) return;
    setMessage("");
    setActionError("");
    try {
      const saved = await userService.setBlocked(target.id, !target.blocked);
      setMessage(`${saved.name} ${saved.blocked ? "blocked" : "unblocked"}.`);
      await reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader title="Users" description="Edit accounts, set new passwords, and block or unblock the owner." />
      <SuccessAlert message={message} />
      <ErrorAlert message={actionError} />

      <div className="dashboard-card mt-3 overflow-hidden">
        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Username</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Phone</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(data ?? []).map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-semibold text-gray-900">
                      <div className="flex items-center gap-3"><Avatar name={u.name} picture={u.avatar} className="h-9 w-9" /> {u.name}</div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{u.username ?? "-"}</td>
                    <td className="px-6 py-4 text-gray-600">{u.email}</td>
                    <td className="px-6 py-4 text-gray-600">{u.phone ?? "-"}</td>
                    <td className="px-6 py-4">
                      <div className="flex gap-1">
                        <Badge value={u.role} />
                        {u.blocked && <Badge value="BLOCKED" />}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-1">
                        {u.role === "OWNER" && (
                          <button
                            title={u.blocked ? "Unblock owner" : "Block owner"}
                            onClick={() => toggleBlocked(u)}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold ${
                              u.blocked ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-red-50 text-red-600 hover:bg-red-100"
                            }`}
                          >
                            {u.blocked ? <CircleCheck size={15} /> : <Ban size={15} />}
                            {u.blocked ? "Unblock" : "Block"}
                          </button>
                        )}
                        <button title="Edit user" onClick={() => setEditing(u)} className="rounded-lg p-2 text-gray-500 hover:bg-blue-50 hover:text-blue-600"><Pencil size={17} /></button>
                        <button title="Set new password" onClick={() => setResetting(u)} className="rounded-lg p-2 text-gray-500 hover:bg-amber-50 hover:text-amber-600"><KeyRound size={17} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <EditUserModal
          target={editing}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            if (saved.id === user?.id) updateUser(saved);
            setEditing(null);
            setMessage(`${saved.name} updated.`);
            void reload();
          }}
        />
      )}
      {resetting && (
        <ResetPasswordModal
          target={resetting}
          onClose={() => setResetting(null)}
          onSaved={() => {
            setMessage(`New password set for ${resetting.name}.`);
            setResetting(null);
          }}
        />
      )}
    </>
  );
}

export default function UsersPage() {
  return (
    <DashboardLayout role="ADMIN">
      <UsersContent />
    </DashboardLayout>
  );
}
