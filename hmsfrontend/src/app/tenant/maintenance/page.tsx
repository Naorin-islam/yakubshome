"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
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
import { formatDate, titleCase } from "@/lib/format";
import { maintenanceService, tenantService } from "@/services";

const CATEGORIES = ["ELECTRICAL", "PLUMBING", "FURNITURE", "APPLIANCE", "CLEANING", "OTHER"];
const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"];

function NewRequestModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ title: "", description: "", category: "ELECTRICAL", priority: "MEDIUM" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setSaving(true);
      await maintenanceService.create(form);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title="Report a Problem" description="Describe what needs fixing in your room." onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className={labelClass}>
          Title *
          <input required minLength={3} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} placeholder="e.g. Ceiling fan not working" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            Category
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
            </select>
          </label>
          <label className={labelClass}>
            Priority
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className={inputClass}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
            </select>
          </label>
        </div>
        <label className={labelClass}>
          Details *
          <textarea required minLength={5} rows={4} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
        </label>
        <ErrorAlert message={error} />
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={secondaryButton}>Cancel</button>
          <SubmitButton loading={saving}>Submit Request</SubmitButton>
        </div>
      </form>
    </Modal>
  );
}

function MaintenanceContent() {
  const { data, loading, error, reload } = useApi(async () => {
    const [requests, tenancy] = await Promise.all([maintenanceService.list(), tenantService.mine()]);
    return { requests, tenancy };
  });
  const [creating, setCreating] = useState(false);
  const [actionError, setActionError] = useState("");

  async function withdraw(id: number) {
    if (!window.confirm("Withdraw this request?")) return;
    setActionError("");
    try {
      await maintenanceService.remove(id);
      await reload();
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  return (
    <>
      <PageHeader
        title="Maintenance"
        description="Report repairs and follow their progress."
        action={
          data?.tenancy ? (
            <button onClick={() => setCreating(true)} className="primary-button inline-flex items-center gap-2">
              <Plus size={18} /> New Request
            </button>
          ) : undefined
        }
      />
      <ErrorAlert message={actionError} />

      <div className="dashboard-card mt-3 overflow-hidden">
        {loading ? (
          <Loading />
        ) : error || !data ? (
          <div className="p-5"><ErrorAlert message={error} /></div>
        ) : !data.tenancy && data.requests.length === 0 ? (
          <EmptyState title="No active room" description="You can submit maintenance requests once you are renting a room." />
        ) : data.requests.length === 0 ? (
          <EmptyState title="No requests" description="Everything working fine? Great!" />
        ) : (
          <ul className="divide-y">
            {data.requests.map((r) => (
              <li key={r.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">{r.title}</p>
                    <p className="mt-1 text-xs text-gray-500">{titleCase(r.category)} · {formatDate(r.createdAt)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Badge value={r.priority} />
                    <Badge value={r.status} />
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">{r.description}</p>
                {r.ownerResponse && (
                  <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
                    <span className="font-semibold">Owner:</span> {r.ownerResponse}
                  </p>
                )}
                {r.status === "OPEN" && (
                  <button onClick={() => withdraw(r.id)} className="mt-3 text-sm font-semibold text-red-600 hover:underline">
                    Withdraw
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {creating && (
        <NewRequestModal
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

export default function TenantMaintenancePage() {
  return (
    <DashboardLayout role="TENANT">
      <MaintenanceContent />
    </DashboardLayout>
  );
}
