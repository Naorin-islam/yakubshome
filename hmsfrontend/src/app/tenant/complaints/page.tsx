"use client";

import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Badge,
  EmptyState,
  ErrorAlert,
  Loading,
  Modal,
  PageHeader,
  SubmitButton,
  inputClass,
  labelClass,
  secondaryButton,
} from "@/components/ui";
import { useApi } from "@/hooks/useApi";
import { errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { complaintService } from "@/services";

function NewComplaintModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ subject: "", details: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await complaintService.create(form);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal title="New Complaint" description="Goes to the owner and the admin only." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className={labelClass}>
          Subject *
          <input required minLength={3} maxLength={120} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className={inputClass} placeholder="e.g. Loud noise at night" />
        </label>
        <label className={labelClass}>
          Details *
          <textarea required minLength={5} maxLength={2000} rows={5} value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} className={inputClass} />
        </label>
        <ErrorAlert message={error} />
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <SubmitButton loading={saving}>Send Complaint</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

function ComplaintsContent() {
  const { data, loading, error, reload } = useApi(complaintService.list);
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState("");

  async function withdraw(id: number) {
    if (!window.confirm("Withdraw this complaint? It will be deleted.")) return;
    setActionError("");
    try {
      await complaintService.remove(id);
      await reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Complaints"
        description="Tell the owner about a problem and follow the answer."
        action={
          <button onClick={() => setCreating(true)} className="primary-button inline-flex items-center gap-2">
            <Plus size={18} /> New Complaint
          </button>
        }
      />
      <p className="mb-4 flex items-center gap-2 text-sm text-gray-600">
        <Lock size={16} className="shrink-0" /> Private: only you, the owner and the admin can read your complaints.
      </p>
      <ErrorAlert message={actionError} />

      <div className="dashboard-card mt-3 overflow-hidden">
        {loading ? (
          <Loading />
        ) : error ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : (data ?? []).length === 0 ? (
          <EmptyState title="No complaints" description="For repairs in your room, use Maintenance instead." />
        ) : (
          <ul className="divide-y">
            {(data ?? []).map((c) => (
              <li key={c.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">{c.subject}</p>
                    <p className="mt-1 text-xs text-gray-500">{formatDate(c.createdAt)}</p>
                  </div>
                  <Badge value={c.status} />
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-700">{c.details}</p>
                {c.reply && (
                  <p className="mt-3 whitespace-pre-wrap rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
                    <span className="font-semibold">Reply:</span> {c.reply}
                  </p>
                )}
                {c.status === "OPEN" && (
                  <button onClick={() => withdraw(c.id)} className="mt-3 text-sm font-semibold text-red-600 hover:underline">
                    Withdraw
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {creating && (
        <NewComplaintModal
          onClose={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            void reload();
          }}
        />
      )}
    </>
  );
}

export default function TenantComplaintsPage() {
  return (
    <DashboardLayout role="TENANT">
      <ComplaintsContent />
    </DashboardLayout>
  );
}
